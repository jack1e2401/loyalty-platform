import { Prisma, type GameCampaignStatus } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { prisma } from "../../../lib/prisma.js";
import { withTransactionRetry } from "../../../lib/prisma-transaction.js";
import { merchantService } from "../../merchants/profile/merchant.service.js";
import { executeDryRunPlay, executeGamePlay } from "./gamification.engine.js";
import { dateInHcm, ensureFreeTurns, exchangePointsForTurns, hcmDayBounds } from "./gamification.turns.js";
import type { CampaignValidatedInput, ValidatedPrizeInput } from "./gamification.validation.js";

const paged = (query: Record<string, unknown>) => ({
  page: Math.max(1, Number(query.page) || 1),
  limit: Math.min(100, Math.max(1, Number(query.limit) || 20)),
});

const rewardSelect = { id: true, title: true, type: true, pointsCost: true } as const;

type PrizeRow = Prisma.GamePrizeGetPayload<{
  include: { loyaltyReward: { select: typeof rewardSelect } };
}>;

type CampaignRow = Prisma.GameCampaignGetPayload<{
  include: {
    _count: { select: { prizes: true; playLogs: true } };
    prizes: { include: { loyaltyReward: { select: typeof rewardSelect } } };
  };
}>;

type CampaignListRow = Prisma.GameCampaignGetPayload<{
  include: {
    _count: { select: { prizes: true; playLogs: true } };
  };
}>;

function prizeDto(p: PrizeRow) {
  return {
    id: p.id,
    campaignId: p.campaignId,
    sortOrder: p.sortOrder,
    label: p.label,
    colorHex: p.colorHex,
    imageUrl: p.imageUrl,
    prizeType: p.prizeType,
    pointsAmount: p.pointsAmount ? p.pointsAmount.toFixed(0) : null,
    loyaltyRewardId: p.loyaltyRewardId,
    loyaltyReward: p.loyaltyReward
      ? {
          id: p.loyaltyReward.id,
          title: p.loyaltyReward.title,
          type: p.loyaltyReward.type,
          pointsCost: p.loyaltyReward.pointsCost.toFixed(0),
        }
      : null,
    weight: p.weight,
    virtualStock: p.virtualStock,
    maxAwards: p.maxAwards,
    awardedCount: p.awardedCount,
  };
}

function campaignDto(c: CampaignListRow & { prizes?: PrizeRow[] }, now = new Date()) {
  const effectiveStatus = ["ACTIVE", "PAUSED"].includes(c.status) && c.endsAt < now ? "ENDED" : c.status;
  return {
    id: c.id,
    merchantId: c.merchantId,
    title: c.title,
    description: c.description,
    rulesHtml: c.rulesHtml,
    gameType: c.gameType,
    status: c.status,
    effectiveStatus,
    probabilityMode: c.probabilityMode,
    initialFreeTurns: c.initialFreeTurns,
    dailyFreeTurns: c.dailyFreeTurns,
    maxPlaysPerDay: c.maxPlaysPerDay,
    turnPointCost: c.turnPointCost,
    maxPointExchangePerDay: c.maxPointExchangePerDay,
    pityThreshold: c.pityThreshold,
    floatingButtonEnabled: c.floatingButtonEnabled,
    floatingButtonPosition: c.floatingButtonPosition,
    floatingButtonLabel: c.floatingButtonLabel,
    themeConfig: c.themeConfig,
    isFeatured: c.isFeatured,
    startsAt: c.startsAt.toISOString(),
    endsAt: c.endsAt.toISOString(),
    activatedAt: c.activatedAt?.toISOString() ?? null,
    lockedFields: Boolean(c.activatedAt),
    prizeCount: c._count.prizes,
    playCount: c._count.playLogs,
    prizes: c.prizes ? [...c.prizes].sort((a, b) => a.sortOrder - b.sortOrder).map(prizeDto) : undefined,
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  };
}

const fullInclude = {
  _count: { select: { prizes: true, playLogs: true } },
  prizes: {
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    include: { loyaltyReward: { select: rewardSelect } },
  },
} satisfies Prisma.GameCampaignInclude;

export const gamificationService = {
  async listMerchant(ownerId: number, query: Record<string, unknown>) {
    const merchant = await merchantService.getOwnStore(ownerId);
    const { page, limit } = paged(query);
    const statusFilter = typeof query.status === "string" && query.status ? query.status : "";
    const gameTypeFilter = typeof query.gameType === "string" && query.gameType ? query.gameType : "";
    const q = typeof query.q === "string" ? query.q.trim() : "";

    const where: Prisma.GameCampaignWhereInput = {
      merchantId: merchant.id,
      ...(statusFilter ? { status: statusFilter as GameCampaignStatus } : {}),
      ...(gameTypeFilter ? { gameType: gameTypeFilter as Prisma.EnumGameTypeFilter } : {}),
      ...(q ? { title: { contains: q } } : {}),
    };

    const [items, totalItems] = await Promise.all([
      prisma.gameCampaign.findMany({
        where,
        include: { _count: { select: { prizes: true, playLogs: true } } },
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.gameCampaign.count({ where }),
    ]);

    return {
      items: items.map((c) => campaignDto(c)),
      pagination: { page, limit, totalItems, totalPages: totalItems ? Math.ceil(totalItems / limit) : 0 },
    };
  },

  async createMerchant(ownerId: number, input: CampaignValidatedInput) {
    const merchant = await merchantService.getOwnStore(ownerId);
    return prisma.$transaction(async (tx) => {
      if (input.isFeatured) {
        await tx.gameCampaign.updateMany({ where: { merchantId: merchant.id }, data: { isFeatured: false } });
      }
      const created = await tx.gameCampaign.create({
        data: {
          merchantId: merchant.id,
          title: input.title!,
          description: input.description ?? null,
          rulesHtml: input.rulesHtml ?? null,
          gameType: input.gameType ?? "LUCKY_WHEEL",
          status: "DRAFT",
          probabilityMode: input.probabilityMode ?? "BY_WEIGHT",
          initialFreeTurns: input.initialFreeTurns ?? 1,
          dailyFreeTurns: input.dailyFreeTurns ?? 1,
          maxPlaysPerDay: input.maxPlaysPerDay ?? null,
          turnPointCost: input.turnPointCost ?? 100,
          maxPointExchangePerDay: input.maxPointExchangePerDay ?? null,
          pityThreshold: input.pityThreshold ?? null,
          floatingButtonEnabled: input.floatingButtonEnabled ?? true,
          floatingButtonPosition: input.floatingButtonPosition ?? "RIGHT",
          floatingButtonLabel: input.floatingButtonLabel ?? null,
          themeConfig: input.themeConfig ?? { primaryColor: "#E11D48" },
          isFeatured: input.isFeatured ?? false,
          startsAt: input.startsAt!,
          endsAt: input.endsAt!,
        },
        include: fullInclude,
      });
      return { campaign: campaignDto(created) };
    });
  },

  async detailMerchant(ownerId: number, campaignId: number) {
    const merchant = await merchantService.getOwnStore(ownerId);
    const campaign: CampaignRow | null = await prisma.gameCampaign.findFirst({
      where: { id: campaignId, merchantId: merchant.id },
      include: fullInclude,
    });
    if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");
    return { campaign: campaignDto(campaign) };
  },

  async updateMerchant(ownerId: number, campaignId: number, patch: CampaignValidatedInput) {
    const merchant = await merchantService.getOwnStore(ownerId);
    return prisma.$transaction(async (tx) => {
      const existing = await tx.gameCampaign.findFirst({
        where: { id: campaignId, merchantId: merchant.id },
      });
      if (!existing) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");

      if (existing.activatedAt) {
        const lockedChanged =
          (patch.gameType !== undefined && patch.gameType !== existing.gameType) ||
          (patch.probabilityMode !== undefined && patch.probabilityMode !== existing.probabilityMode) ||
          (patch.turnPointCost !== undefined && patch.turnPointCost !== existing.turnPointCost) ||
          (patch.initialFreeTurns !== undefined && patch.initialFreeTurns !== existing.initialFreeTurns) ||
          (patch.dailyFreeTurns !== undefined && patch.dailyFreeTurns !== existing.dailyFreeTurns);
        if (lockedChanged) throw new HttpError(409, "CAMPAIGN_LOCKED_FIELDS");
      }

      const nextStartsAt = patch.startsAt ?? existing.startsAt;
      const nextEndsAt = patch.endsAt ?? existing.endsAt;
      if (nextEndsAt <= nextStartsAt) throw new HttpError(400, "INVALID_DATE_RANGE");

      if (patch.isFeatured) {
        await tx.gameCampaign.updateMany({
          where: { merchantId: merchant.id, id: { not: campaignId } },
          data: { isFeatured: false },
        });
      }

      const updated = await tx.gameCampaign.update({
        where: { id: campaignId },
        data: patch,
        include: fullInclude,
      });
      return { campaign: campaignDto(updated) };
    });
  },

  async replacePrizes(ownerId: number, campaignId: number, prizes: ValidatedPrizeInput[]) {
    const merchant = await merchantService.getOwnStore(ownerId);
    const rewardIds = Array.from(
      new Set(prizes.map((p) => p.loyaltyRewardId).filter((id): id is number => id !== null)),
    );

    return prisma.$transaction(async (tx) => {
      const campaign = await tx.gameCampaign.findFirst({
        where: { id: campaignId, merchantId: merchant.id },
        include: { prizes: true, _count: { select: { playLogs: true } } },
      });
      if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");

      if (rewardIds.length) {
        const validRewards = await tx.loyaltyReward.findMany({
          where: { id: { in: rewardIds }, merchantId: merchant.id, isActive: true },
          select: { id: true },
        });
        if (validRewards.length !== rewardIds.length) {
          throw new HttpError(400, "INVALID_LOYALTY_REWARD");
        }
      }

      if (campaign._count.playLogs === 0 && campaign.status === "DRAFT") {
        await tx.gamePrize.deleteMany({ where: { campaignId } });
        await tx.gamePrize.createMany({
          data: prizes.map((p) => ({
            campaignId,
            sortOrder: p.sortOrder,
            label: p.label,
            colorHex: p.colorHex,
            imageUrl: p.imageUrl,
            prizeType: p.prizeType,
            pointsAmount: p.pointsAmount,
            loyaltyRewardId: p.loyaltyRewardId,
            weight: p.weight,
            virtualStock: p.virtualStock,
            maxAwards: p.maxAwards,
          })),
        });
      } else {
        const existingMap = new Map(campaign.prizes.map((p) => [p.id, p]));
        const incomingIds = new Set(prizes.map((p) => p.id).filter((id): id is number => Boolean(id)));
        for (const existing of campaign.prizes) {
          if (!incomingIds.has(existing.id)) {
            const logCount = await tx.gamePlayLog.count({ where: { prizeId: existing.id } });
            if (logCount > 0) throw new HttpError(409, "PRIZE_HAS_PLAY_LOGS");
            await tx.gamePrize.delete({ where: { id: existing.id } });
          }
        }
        for (const item of prizes) {
          if (item.id && existingMap.has(item.id)) {
            const existing = existingMap.get(item.id)!;
            const typeChanged =
              existing.prizeType !== item.prizeType ||
              existing.loyaltyRewardId !== item.loyaltyRewardId ||
              (existing.pointsAmount?.toString() ?? null) !== (item.pointsAmount?.toString() ?? null);
            if (typeChanged) {
              const logCount = await tx.gamePlayLog.count({ where: { prizeId: existing.id } });
              if (logCount > 0) throw new HttpError(409, "PRIZE_LOCKED_BY_LOGS");
            }
            await tx.gamePrize.update({
              where: { id: item.id },
              data: {
                sortOrder: item.sortOrder,
                label: item.label,
                colorHex: item.colorHex,
                imageUrl: item.imageUrl,
                prizeType: item.prizeType,
                pointsAmount: item.pointsAmount,
                loyaltyRewardId: item.loyaltyRewardId,
                weight: item.weight,
                virtualStock: item.virtualStock,
                maxAwards: item.maxAwards,
              },
            });
          } else {
            await tx.gamePrize.create({
              data: {
                campaignId,
                sortOrder: item.sortOrder,
                label: item.label,
                colorHex: item.colorHex,
                imageUrl: item.imageUrl,
                prizeType: item.prizeType,
                pointsAmount: item.pointsAmount,
                loyaltyRewardId: item.loyaltyRewardId,
                weight: item.weight,
                virtualStock: item.virtualStock,
                maxAwards: item.maxAwards,
              },
            });
          }
        }
      }

      const updated = await tx.gameCampaign.findUniqueOrThrow({
        where: { id: campaignId },
        include: fullInclude,
      });
      return { campaign: campaignDto(updated) };
    });
  },

  async setStatus(ownerId: number, campaignId: number, status: GameCampaignStatus) {
    const merchant = await merchantService.getOwnStore(ownerId);
    return prisma.$transaction(async (tx) => {
      const campaign = await tx.gameCampaign.findFirst({
        where: { id: campaignId, merchantId: merchant.id },
        include: { prizes: true },
      });
      if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");
      if (campaign.status === "ENDED") throw new HttpError(409, "GAME_CAMPAIGN_ENDED");

      if (status === "ACTIVE") {
        if (campaign.prizes.length < 2) throw new HttpError(400, "MIN_TWO_PRIZES_REQUIRED");
        if (campaign.probabilityMode === "BY_WEIGHT" && campaign.prizes.every((p) => p.weight <= 0)) {
          throw new HttpError(400, "TOTAL_WEIGHT_MUST_BE_POSITIVE");
        }
        if (campaign.pityThreshold !== null && !campaign.prizes.some((p) => p.prizeType !== "NO_PRIZE")) {
          throw new HttpError(400, "PITY_PRIZE_REQUIRED");
        }
      }

      const updated = await tx.gameCampaign.update({
        where: { id: campaignId },
        data: {
          status,
          ...(status === "ACTIVE" && !campaign.activatedAt ? { activatedAt: new Date() } : {}),
        },
        include: fullInclude,
      });
      return { campaign: campaignDto(updated) };
    });
  },

  async dryRun(ownerId: number, campaignId: number) {
    const merchant = await merchantService.getOwnStore(ownerId);
    return executeDryRunPlay(merchant.id, campaignId);
  },

  async listLogs(ownerId: number, campaignId: number, query: Record<string, unknown>) {
    const merchant = await merchantService.getOwnStore(ownerId);
    const campaign = await prisma.gameCampaign.findFirst({
      where: { id: campaignId, merchantId: merchant.id },
      select: { id: true },
    });
    if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");
    const { page, limit } = paged(query);
    const [items, totalItems] = await Promise.all([
      prisma.gamePlayLog.findMany({
        where: { campaignId },
        include: {
          membership: { include: { member: { select: { id: true, name: true, email: true } } } },
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.gamePlayLog.count({ where: { campaignId } }),
    ]);

    return {
      items: items.map((log) => ({
        id: log.id,
        prizeId: log.prizeId,
        prizeLabel: log.prizeLabelSnapshot,
        prizeType: log.prizeTypeSnapshot,
        pointsAwarded: log.pointsAwarded ? log.pointsAwarded.toFixed(0) : null,
        memberRewardId: log.memberRewardId,
        wasPityTriggered: log.wasPityTriggered,
        memberName: log.membership.member.name,
        memberEmail: log.membership.member.email,
        createdAt: log.createdAt.toISOString(),
      })),
      pagination: { page, limit, totalItems, totalPages: totalItems ? Math.ceil(totalItems / limit) : 0 },
    };
  },

  async listPublic(slug: string) {
    const merchant = await prisma.merchant.findFirst({
      where: { slug, isActive: true },
      select: { id: true, name: true, slug: true },
    });
    if (!merchant) throw new HttpError(404, "STORE_NOT_FOUND");
    const now = new Date();
    const campaigns = await prisma.gameCampaign.findMany({
      where: { merchantId: merchant.id, status: "ACTIVE", startsAt: { lte: now }, endsAt: { gte: now } },
      include: fullInclude,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    });

    return {
      merchant,
      campaigns: campaigns.map((c) => campaignDto(c, now)),
    };
  },

  async getMemberState(memberId: number, slug: string, campaignId: number) {
    const merchant = await prisma.merchant.findFirst({
      where: { slug, isActive: true },
      select: { id: true, name: true, slug: true },
    });
    if (!merchant) throw new HttpError(404, "STORE_NOT_FOUND");

    const now = new Date();
    const campaign = await prisma.gameCampaign.findFirst({
      where: { id: campaignId, merchantId: merchant.id, status: "ACTIVE", startsAt: { lte: now }, endsAt: { gte: now } },
      include: fullInclude,
    });
    if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");

    const membership = await prisma.merchantMembership.upsert({
      where: { memberId_merchantId: { memberId, merchantId: merchant.id } },
      create: { memberId, merchantId: merchant.id },
      update: {},
    });

    const state = await withTransactionRetry(() =>
      prisma.$transaction(async (tx) => {
        const wallet = await ensureFreeTurns(tx, {
          membershipId: membership.id,
          campaign: {
            id: campaign.id,
            initialFreeTurns: campaign.initialFreeTurns,
            dailyFreeTurns: campaign.dailyFreeTurns,
          },
          now,
        });

        const loyaltyWallet = await tx.loyaltyWallet.findUnique({
          where: { membershipId: membership.id },
          select: { exactBalance: true },
        });

        const { start, end } = hcmDayBounds(dateInHcm(now));
        const paidTodayAgg = await tx.gameTurnTransaction.aggregate({
          where: {
            walletId: wallet.id,
            type: "POINTS_EXCHANGE",
            createdAt: { gte: start, lt: end },
          },
          _sum: { delta: true },
        });

        return {
          wallet: {
            availableTurns: wallet.availableTurns,
            lifetimeGranted: wallet.lifetimeGranted,
            lifetimeUsed: wallet.lifetimeUsed,
            consecutiveMisses: wallet.consecutiveMisses,
            paidTurnsBoughtToday: paidTodayAgg._sum.delta ?? 0,
          },
          pointsBalance: loyaltyWallet ? loyaltyWallet.exactBalance.toFixed(0) : "0",
        };
      }),
    );

    return {
      merchant,
      campaign: campaignDto(campaign, now),
      ...state,
    };
  },

  async exchangeTurns(
    memberId: number,
    slug: string,
    campaignId: number,
    turnsCount: number,
    idempotencyKey: string,
    requestHash: string,
  ) {
    const merchant = await prisma.merchant.findFirst({ where: { slug, isActive: true }, select: { id: true } });
    if (!merchant) throw new HttpError(404, "STORE_NOT_FOUND");
    const now = new Date();
    const campaign = await prisma.gameCampaign.findFirst({
      where: { id: campaignId, merchantId: merchant.id, status: "ACTIVE", startsAt: { lte: now }, endsAt: { gte: now } },
    });
    if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");

    const membership = await prisma.merchantMembership.upsert({
      where: { memberId_merchantId: { memberId, merchantId: merchant.id } },
      create: { memberId, merchantId: merchant.id },
      update: {},
    });

    return withTransactionRetry(() =>
      prisma.$transaction((tx) =>
        exchangePointsForTurns(tx, {
          membershipId: membership.id,
          merchantId: merchant.id,
          memberId,
          campaign,
          turnsCount,
          idempotencyKey,
          requestHash,
          now,
        }),
      ),
    );
  },

  async play(
    memberId: number,
    slug: string,
    campaignId: number,
    idempotencyKey: string,
    requestHash: string,
  ) {
    const merchant = await prisma.merchant.findFirst({ where: { slug, isActive: true }, select: { id: true } });
    if (!merchant) throw new HttpError(404, "STORE_NOT_FOUND");
    const campaign = await prisma.gameCampaign.findFirst({
      where: { id: campaignId, merchantId: merchant.id },
      select: { id: true },
    });
    if (!campaign) throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");

    return executeGamePlay({
      memberId,
      campaignId,
      idempotencyKey,
      requestHash,
    });
  },

  async memberHistory(memberId: number, slug: string, campaignId: number, query: Record<string, unknown>) {
    const merchant = await prisma.merchant.findFirst({ where: { slug, isActive: true }, select: { id: true } });
    if (!merchant) throw new HttpError(404, "STORE_NOT_FOUND");
    const membership = await prisma.merchantMembership.findUnique({
      where: { memberId_merchantId: { memberId, merchantId: merchant.id } },
      select: { id: true },
    });
    if (!membership) return { items: [], pagination: { page: 1, limit: 20, totalItems: 0, totalPages: 0 } };

    const { page, limit } = paged(query);
    const [items, totalItems] = await Promise.all([
      prisma.gamePlayLog.findMany({
        where: { membershipId: membership.id, campaignId },
        include: { prize: { select: { id: true, imageUrl: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.gamePlayLog.count({ where: { membershipId: membership.id, campaignId } }),
    ]);

    return {
      items: items.map((log) => ({
        id: log.id,
        prizeId: log.prizeId,
        prizeLabel: log.prizeLabelSnapshot,
        prizeType: log.prizeTypeSnapshot,
        prizeImageUrl: log.prize.imageUrl,
        pointsAwarded: log.pointsAwarded ? log.pointsAwarded.toFixed(0) : null,
        memberRewardId: log.memberRewardId,
        wasPityTriggered: log.wasPityTriggered,
        createdAt: log.createdAt.toISOString(),
      })),
      pagination: { page, limit, totalItems, totalPages: totalItems ? Math.ceil(totalItems / limit) : 0 },
    };
  },
};
