import { Prisma, type PointTransactionSource } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { points, selectQualifiedTier } from "./loyalty.calculation.js";
import { isQualificationContributionInCurrentCycle } from "./loyalty.cycle.js";

export interface CreditRewardPointsInput {
  membershipId: number;
  amount: Prisma.Decimal;
  source: PointTransactionSource;
  reason: string;
  eventRef: string;
  actorId?: number | null;
}

export interface ReverseRewardPointsInput {
  membershipId: number;
  walletId: number;
  amount: Prisma.Decimal;
  source: PointTransactionSource;
  reason: string;
  eventRef: string;
  grantedAt: Date;
  actorId?: number | null;
}

/**
 * Domain service owned by Loyalty context for crediting bonus points from Engagement
 * (Challenges, Gamification) while maintaining atomic wallet updates and tier qualification.
 */
export async function creditRewardPoints(
  tx: Prisma.TransactionClient,
  input: CreditRewardPointsInput,
) {
  const wallet = await tx.loyaltyWallet.upsert({
    where: { membershipId: input.membershipId },
    create: { membershipId: input.membershipId },
    update: {},
  });
  const balanceAfter = wallet.exactBalance.plus(input.amount);
  const walletUpdated = await tx.loyaltyWallet.updateMany({
    where: {
      id: wallet.id,
      exactBalance: wallet.exactBalance,
      netLifetimeEarned: wallet.netLifetimeEarned,
    },
    data: {
      exactBalance: { increment: input.amount },
      netLifetimeEarned: { increment: input.amount },
    },
  });
  if (walletUpdated.count !== 1) {
    throw Object.assign(new Error("Concurrent wallet change"), { code: "P2034" });
  }

  const membership = await tx.merchantMembership.findUniqueOrThrow({
    where: { id: input.membershipId },
    include: { tier: true },
  });
  const [rule, tiers] = await Promise.all([
    tx.loyaltyRule.findUnique({ where: { merchantId: membership.merchantId } }),
    tx.loyaltyTier.findMany({
      where: { merchantId: membership.merchantId, isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);
  const mode = rule?.qualificationMode ?? "POINTS";
  const qualificationProgress =
    mode === "POINTS"
      ? points(membership.qualificationProgress).plus(input.amount)
      : points(membership.qualificationProgress);
  const level = selectQualifiedTier(qualificationProgress, tiers, mode);
  const qualifiedTier = tiers.find((t) => t.level === level) ?? null;
  const promotedToTier =
    qualifiedTier && qualifiedTier.id !== membership.tierId ? qualifiedTier.level : null;

  await tx.merchantMembership.update({
    where: { id: input.membershipId },
    data: {
      tierId: qualifiedTier?.id ?? null,
      qualificationProgress,
    },
  });

  const transaction = await tx.pointTransaction.create({
    data: {
      walletId: wallet.id,
      type: "EARN",
      source: input.source,
      delta: input.amount,
      balanceAfter,
      promotedToTier,
      reason: input.reason,
      eventRef: input.eventRef,
      ...(input.actorId !== undefined ? { actorId: input.actorId } : {}),
    },
  });

  return {
    transaction,
    walletBalanceAfter: balanceAfter,
    promotedToTier,
  };
}

/**
 * Domain service owned by Loyalty context for reversing previously credited bonus points
 * when a qualifying order is refunded within the active tier qualification cycle.
 */
export async function reverseRewardPoints(
  tx: Prisma.TransactionClient,
  input: ReverseRewardPointsInput,
) {
  const membership = await tx.merchantMembership.findUniqueOrThrow({
    where: { id: input.membershipId },
  });
  if (!isQualificationContributionInCurrentCycle(input.grantedAt, membership.lastResetAt)) {
    return { reversed: false as const, transaction: null };
  }

  const [rule, tiers] = await Promise.all([
    tx.loyaltyRule.findUnique({ where: { merchantId: membership.merchantId } }),
    tx.loyaltyTier.findMany({
      where: { merchantId: membership.merchantId, isActive: true },
      orderBy: { sortOrder: "asc" },
    }),
  ]);

  const wallet = await tx.loyaltyWallet.update({
    where: { id: input.walletId },
    data: {
      exactBalance: { decrement: input.amount },
      netLifetimeEarned: { decrement: input.amount },
    },
  });

  const transaction = await tx.pointTransaction.create({
    data: {
      walletId: wallet.id,
      type: "EARN_REVERSAL",
      source: input.source,
      delta: input.amount.negated(),
      balanceAfter: wallet.exactBalance,
      reason: input.reason,
      eventRef: input.eventRef,
      actorId: input.actorId ?? null,
    },
  });

  const mode = rule?.qualificationMode ?? "POINTS";
  const rawProgress =
    mode === "POINTS"
      ? points(membership.qualificationProgress).minus(input.amount)
      : points(membership.qualificationProgress);
  const qualificationProgress = rawProgress.isNegative() ? points("0") : rawProgress;
  const level = selectQualifiedTier(qualificationProgress, tiers, mode);
  const tier = tiers.find((item) => item.level === level);

  await tx.merchantMembership.update({
    where: { id: input.membershipId },
    data: { tierId: tier?.id ?? null, qualificationProgress },
  });

  return { reversed: true as const, transaction };
}

export interface DebitPointsForExchangeInput {
  membershipId: number;
  amount: Prisma.Decimal;
  source: PointTransactionSource;
  reason: string;
  eventRef: string;
  actorId?: number | null;
}

/**
 * Atomically debits spendable points from a member's LoyaltyWallet for game-turn exchanges.
 * Does not affect qualificationProgress or tier status.
 */
export async function debitPointsForExchange(
  tx: Prisma.TransactionClient,
  input: DebitPointsForExchangeInput,
) {
  if (input.amount.lte(0)) {
    throw new HttpError(400, "INVALID_POINTS_AMOUNT");
  }

  const wallet = await tx.loyaltyWallet.upsert({
    where: { membershipId: input.membershipId },
    create: { membershipId: input.membershipId },
    update: {},
  });

  const debited = await tx.loyaltyWallet.updateMany({
    where: {
      id: wallet.id,
      exactBalance: { gte: input.amount },
    },
    data: {
      exactBalance: { decrement: input.amount },
    },
  });

  if (debited.count !== 1) {
    throw new HttpError(409, "INSUFFICIENT_POINTS");
  }

  const updatedWallet = await tx.loyaltyWallet.findUniqueOrThrow({
    where: { id: wallet.id },
  });

  const transaction = await tx.pointTransaction.create({
    data: {
      walletId: wallet.id,
      type: "REDEEM_REWARD",
      source: input.source,
      delta: input.amount.negated(),
      balanceAfter: updatedWallet.exactBalance,
      reason: input.reason,
      eventRef: input.eventRef,
      ...(input.actorId !== undefined ? { actorId: input.actorId } : {}),
    },
  });

  return {
    transaction,
    walletBalanceAfter: updatedWallet.exactBalance,
  };
}
