import { Prisma, type GamePrize } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../lib/http-error.js";
import { withTransactionRetry } from "../../../lib/prisma-transaction.js";
import { creditRewardPoints } from "../../loyalty/program/loyalty.points.service.js";
import { issuePrizeReward } from "../../loyalty/vouchers/vouchers.prize.service.js";
import { idempotencyRepository } from "../../platform/idempotency/idempotency.repository.js";
import {
  applyPityFilter,
  computeEligiblePrizes,
  pickWeightedPrize,
  type PrizeCandidate,
} from "./gamification.probability.js";
import {
  dateInHcm,
  ensureFreeTurns,
  ensureWalletLocked,
  hcmDayBounds,
  recordTurnTransaction,
} from "./gamification.turns.js";

export interface PlayGameInput {
  memberId: number;
  campaignId: number;
  idempotencyKey: string;
  requestHash: string;
  now?: Date;
}

export interface PlayGameResult {
  playLogId: number;
  campaignId: number;
  prizeId: number;
  prizeType: string;
  prizeLabel: string;
  pointsAwarded: string | null;
  memberRewardId: number | null;
  wasPityTriggered: boolean;
  availableTurns: number;
  consecutiveMisses: number;
}

async function resolvePrizeCandidates(
  tx: Prisma.TransactionClient,
  prizes: GamePrize[],
): Promise<PrizeCandidate[]> {
  const rewardIds = Array.from(
    new Set(
      prizes
        .map((p) => p.loyaltyRewardId)
        .filter((id): id is number => id !== null),
    ),
  );

  const rewards = rewardIds.length
    ? await tx.loyaltyReward.findMany({
        where: { id: { in: rewardIds }, isActive: true },
        include: {
          inventoryBalance: true,
          rewardProduct: { include: { inventoryBalance: true } },
        },
      })
    : [];

  const rewardMap = new Map(rewards.map((r) => [r.id, r]));

  return prizes.map((prize) => {
    let realStockAvailable: number | null = null;
    if (prize.prizeType === "VOUCHER" || prize.prizeType === "REWARD") {
      const def = prize.loyaltyRewardId ? rewardMap.get(prize.loyaltyRewardId) : undefined;
      if (!def) {
        realStockAvailable = 0;
      } else if (def.type === "DISCOUNT") {
        const bal = def.inventoryBalance;
        realStockAvailable = bal ? Math.max(0, bal.onHandQuantity - bal.reservedQuantity) : 0;
      } else if (def.rewardProductId !== null) {
        const bal = def.rewardProduct?.inventoryBalance;
        realStockAvailable = bal ? Math.max(0, bal.onHandQuantity - bal.reservedQuantity) : 0;
      } else {
        realStockAvailable = null;
      }
    }

    return {
      id: prize.id,
      sortOrder: prize.sortOrder,
      label: prize.label,
      prizeType: prize.prizeType,
      weight: prize.weight,
      virtualStock: prize.virtualStock,
      maxAwards: prize.maxAwards,
      awardedCount: prize.awardedCount,
      realStockAvailable,
    };
  });
}

export async function executeGamePlay(input: PlayGameInput): Promise<PlayGameResult> {
  const now = input.now ?? new Date();

  return withTransactionRetry(() =>
    prisma.$transaction(
      async (tx) => {
        const campaignRows = await tx.$queryRaw<Array<{ id: number }>>`
          SELECT id FROM GameCampaign WHERE id = ${input.campaignId} FOR UPDATE
        `;
        if (!campaignRows.length) {
          throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");
        }

        const campaign = await tx.gameCampaign.findUniqueOrThrow({
          where: { id: input.campaignId },
          include: { prizes: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
        });

        const existingIdem = await idempotencyRepository.findMatching(
          {
            scope: "GAME_PLAY",
            merchantId: campaign.merchantId,
            actorId: input.memberId,
            idempotencyKey: input.idempotencyKey,
            requestHash: input.requestHash,
          },
          tx,
        );
        if (existingIdem?.responsePayload) {
          return existingIdem.responsePayload as unknown as PlayGameResult;
        }

        if (campaign.status !== "ACTIVE" || now < campaign.startsAt || now > campaign.endsAt) {
          throw new HttpError(409, "GAME_CAMPAIGN_NOT_ACTIVE");
        }

        const membership = await tx.merchantMembership.upsert({
          where: {
            memberId_merchantId: { memberId: input.memberId, merchantId: campaign.merchantId },
          },
          create: { memberId: input.memberId, merchantId: campaign.merchantId },
          update: {},
        });

        await ensureFreeTurns(tx, { membershipId: membership.id, campaign, now });
        const wallet = await ensureWalletLocked(tx, membership.id, campaign.id);

        if (campaign.maxPlaysPerDay !== null) {
          const { start, end } = hcmDayBounds(dateInHcm(now));
          const playedToday = await tx.gamePlayLog.count({
            where: {
              membershipId: membership.id,
              campaignId: campaign.id,
              createdAt: { gte: start, lt: end },
            },
          });
          if (playedToday >= campaign.maxPlaysPerDay) {
            throw new HttpError(409, "GAME_DAILY_PLAY_LIMIT_REACHED");
          }
        }

        if (wallet.availableTurns < 1) {
          throw new HttpError(409, "INSUFFICIENT_GAME_TURNS");
        }

        const candidates = await resolvePrizeCandidates(tx, campaign.prizes);
        const eligible = computeEligiblePrizes(candidates, campaign.probabilityMode);
        if (eligible.length === 0) {
          throw new HttpError(409, "GAME_NO_ELIGIBLE_PRIZES");
        }

        const { prizes: pityAdjusted, pityTriggered } = applyPityFilter(
          eligible,
          wallet.consecutiveMisses,
          campaign.pityThreshold,
        );
        const selected = pickWeightedPrize(pityAdjusted, campaign.probabilityMode);
        const prizeEntity = campaign.prizes.find((p) => p.id === selected.id)!;

        const prizeUpdated = await tx.$executeRaw`
          UPDATE GamePrize
          SET awardedCount = awardedCount + 1
          WHERE id = ${selected.id}
            AND (maxAwards IS NULL OR awardedCount < maxAwards)
            AND (virtualStock IS NULL OR awardedCount < virtualStock)
        `;
        if (prizeUpdated !== 1) {
          throw Object.assign(new Error("Concurrent prize stock contention"), { code: "P2034" });
        }

        let pointsAwarded: Prisma.Decimal | null = null;
        let memberRewardId: number | null = null;
        const eventRef = `game-prize-${campaign.id}-${membership.id}-${input.idempotencyKey}`;

        if (prizeEntity.prizeType === "POINTS" && prizeEntity.pointsAmount?.gt(0)) {
          await creditRewardPoints(tx, {
            membershipId: membership.id,
            amount: prizeEntity.pointsAmount,
            source: "GAME_PRIZE_REWARD",
            reason: `Trúng ${prizeEntity.label} (${campaign.title})`,
            eventRef,
            actorId: input.memberId,
          });
          pointsAwarded = prizeEntity.pointsAmount;
        } else if (
          (prizeEntity.prizeType === "VOUCHER" || prizeEntity.prizeType === "REWARD") &&
          prizeEntity.loyaltyRewardId !== null
        ) {
          const reward = await issuePrizeReward(tx, {
            membershipId: membership.id,
            merchantId: campaign.merchantId,
            loyaltyRewardId: prizeEntity.loyaltyRewardId,
            memberId: input.memberId,
            eventRef,
          });
          memberRewardId = reward.id;
        }

        const nextMisses = prizeEntity.prizeType === "NO_PRIZE" ? wallet.consecutiveMisses + 1 : 0;

        const playLog = await tx.gamePlayLog.create({
          data: {
            campaignId: campaign.id,
            membershipId: membership.id,
            prizeId: prizeEntity.id,
            idempotencyKey: input.idempotencyKey,
            prizeTypeSnapshot: prizeEntity.prizeType,
            prizeLabelSnapshot: prizeEntity.label,
            pointsAwarded,
            memberRewardId,
            wasPityTriggered: pityTriggered,
          },
        });

        const turnResult = await recordTurnTransaction(tx, {
          wallet,
          type: "PLAY_SPEND",
          delta: -1,
          reason: `Chơi ${campaign.title}: ${prizeEntity.label}`,
          eventKey: `play-${playLog.id}`,
          playLogId: playLog.id,
          consecutiveMisses: nextMisses,
        });

        const result: PlayGameResult = {
          playLogId: playLog.id,
          campaignId: campaign.id,
          prizeId: prizeEntity.id,
          prizeType: prizeEntity.prizeType,
          prizeLabel: prizeEntity.label,
          pointsAwarded: pointsAwarded ? pointsAwarded.toFixed(12) : null,
          memberRewardId,
          wasPityTriggered: pityTriggered,
          availableTurns: turnResult.wallet.availableTurns,
          consecutiveMisses: nextMisses,
        };

        await idempotencyRepository.create(
          {
            scope: "GAME_PLAY",
            merchantId: campaign.merchantId,
            actorId: input.memberId,
            route: `/api/member/gamification/${campaign.id}/play`,
            idempotencyKey: input.idempotencyKey,
            requestHash: input.requestHash,
            resourceType: "GAME_PLAY_LOG",
            resourceId: playLog.id,
            responsePayload: result as unknown as Prisma.InputJsonValue,
          },
          tx,
        );

        return result;
      },
      { isolationLevel: "Serializable" },
    ),
  );
}

export async function executeDryRunPlay(merchantId: number, campaignId: number) {
  const campaign = await prisma.gameCampaign.findFirst({
    where: { id: campaignId, merchantId },
    include: { prizes: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
  });
  if (!campaign) {
    throw new HttpError(404, "GAME_CAMPAIGN_NOT_FOUND");
  }

  const candidates = await resolvePrizeCandidates(prisma, campaign.prizes);
  const eligible = computeEligiblePrizes(candidates, campaign.probabilityMode);
  if (eligible.length === 0) {
    throw new HttpError(409, "GAME_NO_ELIGIBLE_PRIZES");
  }

  const selected = pickWeightedPrize(eligible, campaign.probabilityMode);
  return {
    dryRun: true as const,
    campaignId: campaign.id,
    prizeId: selected.id,
    prizeType: selected.prizeType,
    prizeLabel: selected.label,
  };
}
