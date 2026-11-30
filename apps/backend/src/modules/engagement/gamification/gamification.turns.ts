import { Prisma, type GameTurnTransactionType, type GameTurnWallet } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { debitPointsForExchange } from "../../loyalty/program/loyalty.points.service.js";
import { idempotencyRepository } from "../../platform/idempotency/idempotency.repository.js";

export function dateInHcm(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function hcmDayBounds(dateKey: string) {
  const start = new Date(`${dateKey}T00:00:00+07:00`);
  return { start, end: new Date(start.getTime() + 86_400_000) };
}

export async function ensureWalletLocked(
  tx: Prisma.TransactionClient,
  membershipId: number,
  campaignId: number,
): Promise<GameTurnWallet> {
  const wallet = await tx.gameTurnWallet.upsert({
    where: { membershipId_campaignId: { membershipId, campaignId } },
    create: { membershipId, campaignId },
    update: {},
  });
  await tx.$queryRaw`SELECT id FROM GameTurnWallet WHERE id = ${wallet.id} FOR UPDATE`;
  return tx.gameTurnWallet.findUniqueOrThrow({ where: { id: wallet.id } });
}

export async function resolveTargetCampaignId(
  tx: Prisma.TransactionClient,
  merchantId: number,
  preferredCampaignId?: number | null,
  now = new Date(),
): Promise<number | null> {
  if (preferredCampaignId) {
    const preferred = await tx.gameCampaign.findFirst({
      where: { id: preferredCampaignId, merchantId, status: "ACTIVE" },
      select: { id: true },
    });
    if (preferred) return preferred.id;
  }
  const fallback = await tx.gameCampaign.findFirst({
    where: {
      merchantId,
      status: "ACTIVE",
      startsAt: { lte: now },
      endsAt: { gte: now },
    },
    orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    select: { id: true },
  });
  return fallback?.id ?? null;
}

interface RecordTurnInput {
  wallet: GameTurnWallet;
  type: GameTurnTransactionType;
  delta: number;
  reason: string;
  eventKey: string;
  challengeGrantId?: number;
  pointTransactionId?: number;
  playLogId?: number;
  memberRewardId?: number;
  consecutiveMisses?: number;
}

export async function recordTurnTransaction(
  tx: Prisma.TransactionClient,
  input: RecordTurnInput,
) {
  const existing = await tx.gameTurnTransaction.findUnique({
    where: { eventKey: input.eventKey },
  });
  if (existing) {
    return { created: false as const, wallet: input.wallet, transaction: existing };
  }

  const balanceAfter = input.wallet.availableTurns + input.delta;
  if (balanceAfter < 0) {
    throw new HttpError(409, "INSUFFICIENT_GAME_TURNS");
  }

  const updatedWallet = await tx.gameTurnWallet.update({
    where: { id: input.wallet.id },
    data: {
      availableTurns: balanceAfter,
      ...(input.delta > 0 ? { lifetimeGranted: { increment: input.delta } } : {}),
      ...(input.type === "PLAY_SPEND" ? { lifetimeUsed: { increment: Math.abs(input.delta) } } : {}),
      ...(input.type === "CHALLENGE_REVOKE" ? { lifetimeRevoked: { increment: Math.abs(input.delta) } } : {}),
      ...(input.consecutiveMisses !== undefined ? { consecutiveMisses: input.consecutiveMisses } : {}),
    },
  });

  const transaction = await tx.gameTurnTransaction.create({
    data: {
      walletId: input.wallet.id,
      type: input.type,
      delta: input.delta,
      balanceAfter,
      reason: input.reason,
      eventKey: input.eventKey,
      ...(input.challengeGrantId !== undefined ? { challengeGrantId: input.challengeGrantId } : {}),
      ...(input.pointTransactionId !== undefined ? { pointTransactionId: input.pointTransactionId } : {}),
      ...(input.playLogId !== undefined ? { playLogId: input.playLogId } : {}),
      ...(input.memberRewardId !== undefined ? { memberRewardId: input.memberRewardId } : {}),
    },
  });

  return { created: true as const, wallet: updatedWallet, transaction };
}

export async function ensureFreeTurns(
  tx: Prisma.TransactionClient,
  input: {
    membershipId: number;
    campaign: { id: number; initialFreeTurns: number; dailyFreeTurns: number };
    now?: Date;
  },
) {
  const now = input.now ?? new Date();
  let wallet = await ensureWalletLocked(tx, input.membershipId, input.campaign.id);

  if (input.campaign.initialFreeTurns > 0) {
    const res = await recordTurnTransaction(tx, {
      wallet,
      type: "INITIAL_FREE",
      delta: input.campaign.initialFreeTurns,
      reason: "Lượt chơi miễn phí lần đầu",
      eventKey: `free-init-${input.campaign.id}-${input.membershipId}`,
    });
    wallet = res.wallet;
  }

  if (input.campaign.dailyFreeTurns > 0) {
    const dateKey = dateInHcm(now);
    const res = await recordTurnTransaction(tx, {
      wallet,
      type: "DAILY_FREE",
      delta: input.campaign.dailyFreeTurns,
      reason: `Lượt chơi miễn phí ngày ${dateKey}`,
      eventKey: `free-daily-${dateKey}-${input.campaign.id}-${input.membershipId}`,
    });
    wallet = res.wallet;
  }

  return wallet;
}

export async function grantTurnsFromChallenge(
  tx: Prisma.TransactionClient,
  input: {
    membershipId: number;
    merchantId: number;
    preferredCampaignId?: number | null;
    turns: number;
    challengeGrantId: number;
    reason: string;
    eventKey: string;
  },
) {
  if (input.turns <= 0) return null;
  const campaignId = await resolveTargetCampaignId(
    tx,
    input.merchantId,
    input.preferredCampaignId,
  );
  if (!campaignId) return null;

  const wallet = await ensureWalletLocked(tx, input.membershipId, campaignId);
  return recordTurnTransaction(tx, {
    wallet,
    type: "CHALLENGE_GRANT",
    delta: input.turns,
    reason: input.reason,
    eventKey: input.eventKey,
    challengeGrantId: input.challengeGrantId,
  });
}

export async function revokeTurnsFromChallenge(
  tx: Prisma.TransactionClient,
  input: {
    challengeGrantId: number;
    turnsGranted: number;
    reason: string;
    eventKey: string;
  },
) {
  if (input.turnsGranted <= 0) return { revoked: 0 };
  const grantTx = await tx.gameTurnTransaction.findFirst({
    where: { challengeGrantId: input.challengeGrantId, type: "CHALLENGE_GRANT" },
    select: { walletId: true },
  });
  if (!grantTx) return { revoked: 0 };

  await tx.$queryRaw`SELECT id FROM GameTurnWallet WHERE id = ${grantTx.walletId} FOR UPDATE`;
  const wallet = await tx.gameTurnWallet.findUniqueOrThrow({ where: { id: grantTx.walletId } });
  const revokeAmount = Math.min(wallet.availableTurns, input.turnsGranted);
  if (revokeAmount <= 0) return { revoked: 0 };

  await recordTurnTransaction(tx, {
    wallet,
    type: "CHALLENGE_REVOKE",
    delta: -revokeAmount,
    reason: input.reason,
    eventKey: input.eventKey,
    challengeGrantId: input.challengeGrantId,
  });

  return { revoked: revokeAmount };
}

export async function exchangePointsForTurns(
  tx: Prisma.TransactionClient,
  input: {
    membershipId: number;
    merchantId: number;
    memberId: number;
    campaign: {
      id: number;
      title: string;
      status: string;
      startsAt: Date;
      endsAt: Date;
      turnPointCost: number | null;
      maxPointExchangePerDay: number | null;
    };
    turnsCount: number;
    idempotencyKey: string;
    requestHash: string;
    now?: Date;
  },
) {
  const now = input.now ?? new Date();
  const existing = await idempotencyRepository.findMatching(
    {
      scope: "GAME_TURN_EXCHANGE",
      merchantId: input.merchantId,
      actorId: input.memberId,
      idempotencyKey: input.idempotencyKey,
      requestHash: input.requestHash,
    },
    tx,
  );
  if (existing?.responsePayload) {
    return existing.responsePayload as {
      availableTurns: number;
      walletBalanceAfter: string;
      turnsAdded: number;
      pointsSpent: string;
    };
  }

  if (
    input.campaign.status !== "ACTIVE" ||
    now < input.campaign.startsAt ||
    now > input.campaign.endsAt
  ) {
    throw new HttpError(409, "GAME_CAMPAIGN_NOT_ACTIVE");
  }
  if (!input.campaign.turnPointCost || input.campaign.turnPointCost <= 0) {
    throw new HttpError(409, "GAME_TURN_EXCHANGE_DISABLED");
  }
  if (input.turnsCount < 1 || !Number.isInteger(input.turnsCount)) {
    throw new HttpError(400, "INVALID_INPUT");
  }

  const wallet = await ensureWalletLocked(tx, input.membershipId, input.campaign.id);
  if (input.campaign.maxPointExchangePerDay !== null) {
    const { start, end } = hcmDayBounds(dateInHcm(now));
    const exchangedToday = await tx.gameTurnTransaction.aggregate({
      where: {
        walletId: wallet.id,
        type: "POINTS_EXCHANGE",
        createdAt: { gte: start, lt: end },
      },
      _sum: { delta: true },
    });
    const usedToday = exchangedToday._sum.delta ?? 0;
    if (usedToday + input.turnsCount > input.campaign.maxPointExchangePerDay) {
      throw new HttpError(409, "GAME_EXCHANGE_DAILY_LIMIT_REACHED");
    }
  }

  const pointsCost = new Prisma.Decimal(input.campaign.turnPointCost).mul(input.turnsCount);
  const { transaction: pointTx, walletBalanceAfter } = await debitPointsForExchange(tx, {
    membershipId: input.membershipId,
    amount: pointsCost,
    source: "GAME_TURN_EXCHANGE",
    reason: `Đổi ${input.turnsCount} lượt chơi ${input.campaign.title}`,
    eventRef: `game-exchange-${input.campaign.id}-${input.membershipId}-${input.idempotencyKey}`,
    actorId: input.memberId,
  });

  const turnRes = await recordTurnTransaction(tx, {
    wallet,
    type: "POINTS_EXCHANGE",
    delta: input.turnsCount,
    reason: `Đổi ${pointsCost.toFixed(0)} điểm lấy ${input.turnsCount} lượt`,
    eventKey: `exchange-${input.campaign.id}-${input.membershipId}-${input.idempotencyKey}`,
    pointTransactionId: pointTx.id,
  });

  const payload = {
    availableTurns: turnRes.wallet.availableTurns,
    walletBalanceAfter: walletBalanceAfter.toFixed(12),
    turnsAdded: input.turnsCount,
    pointsSpent: pointsCost.toFixed(12),
  };

  await idempotencyRepository.create(
    {
      scope: "GAME_TURN_EXCHANGE",
      merchantId: input.merchantId,
      actorId: input.memberId,
      route: `/api/member/gamification/${input.campaign.id}/exchange-turns`,
      idempotencyKey: input.idempotencyKey,
      requestHash: input.requestHash,
      resourceType: "GAME_TURN_TRANSACTION",
      resourceId: turnRes.transaction.id,
      responsePayload: payload,
    },
    tx,
  );

  return payload;
}

export async function refundTurnForCancelledReward(
  tx: Prisma.TransactionClient,
  input: {
    membershipId: number;
    campaignId: number;
    memberRewardId: number;
    reason: string;
  },
) {
  const wallet = await ensureWalletLocked(tx, input.membershipId, input.campaignId);
  return recordTurnTransaction(tx, {
    wallet,
    type: "REWARD_CANCEL_REFUND",
    delta: 1,
    reason: input.reason,
    eventKey: `reward-cancel-${input.memberRewardId}`,
    memberRewardId: input.memberRewardId,
  });
}
