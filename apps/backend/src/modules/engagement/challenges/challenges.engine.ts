import { Prisma } from "../../../generated/prisma/client.js";
import type { Prisma as PrismaTypes } from "../../../generated/prisma/client.js";
import { exactPoints } from "../../loyalty/program/loyalty.balance.js";
import { reverseRewardPoints } from "../../loyalty/program/loyalty.points.service.js";
import { revokeTurnsFromChallenge } from "../gamification/gamification.turns.js";
import { lockChallenge, parseMilestoneRewards, recordChallengeProgress, reserveChallengeSlots } from "./challenges.rewards.js";

/** Runs inside completePaidOrder's transaction; never opens a nested transaction. */
export async function processPaidOrderChallenges(
  tx: PrismaTypes.TransactionClient,
  order: { id: number; merchantId: number; memberId: number; total: Prisma.Decimal; paidAt: Date | null },
  existingMembershipId?: number,
): Promise<void> {
  const occurredAt = order.paidAt ?? new Date();
  const challenges = await tx.challenge.findMany({
    where: {
      merchantId: order.merchantId,
      status: "ACTIVE",
      startsAt: { lte: occurredAt },
      endsAt: { gte: occurredAt },
      type: { in: ["ORDER_COUNT", "SPEND_TOTAL"] },
    },
    orderBy: { id: "asc" },
  });
  const membershipId =
    existingMembershipId ??
    (
      await tx.merchantMembership.upsert({
        where: { memberId_merchantId: { memberId: order.memberId, merchantId: order.merchantId } },
        create: { memberId: order.memberId, merchantId: order.merchantId },
        update: {},
        select: { id: true },
      })
    ).id;
  const activity = await tx.engagementActivity.create({
    data: {
      membershipId,
      type: "ORDER_PAID",
      eventKey: `order-paid-${order.id}`,
      orderId: order.id,
      amountVnd: order.total,
      occurredAt,
    },
  });
  for (const { id } of challenges) {
    const challenge = await lockChallenge(tx, id);
    if (challenge.status !== "ACTIVE" || occurredAt < challenge.startsAt || occurredAt > challenge.endsAt) continue;
    const delta = challenge.type === "ORDER_COUNT" ? new Prisma.Decimal(1) : order.total;
    await recordChallengeProgress(tx, challenge, activity, delta);
  }
}

export function decimalText(value: Prisma.Decimal): string {
  return exactPoints(value);
}

/** Reverses only challenge progress and milestone/turn rewards that this order previously contributed. */
export async function reverseOrderChallenges(
  tx: PrismaTypes.TransactionClient,
  orderId: number,
  actorId: number,
): Promise<number> {
  const paidActivity = await tx.engagementActivity.findUnique({ where: { eventKey: `order-paid-${orderId}` } });
  if (!paidActivity) return 0;

  const impacts = await tx.challengeProgressEntry.findMany({
    where: { activityId: paidActivity.id, deltaValue: { gt: 0 } },
    orderBy: { id: "asc" },
    include: {
      progress: {
        include: {
          challenge: true,
          grants: {
            where: { status: "GRANTED" },
            orderBy: [{ cycle: "desc" }, { id: "desc" }],
            include: { earnTransaction: { select: { walletId: true } } },
          },
        },
      },
    },
  });

  const activity = await tx.engagementActivity.create({
    data: {
      membershipId: paidActivity.membershipId,
      type: "ORDER_REFUNDED",
      eventKey: `order-refunded-${orderId}`,
      orderId,
      occurredAt: new Date(),
    },
  });

  let reversals = 0;
  for (const impact of impacts) {
    const progress = impact.progress;
    const challenge = progress.challenge;
    const after = progress.currentValue.minus(impact.deltaValue);

    await tx.challengeProgressEntry.create({
      data: { progressId: progress.id, activityId: activity.id, deltaValue: impact.deltaValue.negated() },
    });

    const thresholdByKey = new Map<string, Prisma.Decimal>(
      parseMilestoneRewards(challenge).map((spec) => [spec.milestoneKey, spec.threshold]),
    );
    thresholdByKey.set("FINAL", challenge.targetValue);

    const grantsToReverse = progress.grants.filter((grant) => {
      const threshold = thresholdByKey.get(grant.milestoneKey) ?? challenge.targetValue;
      return after.lessThan(threshold);
    });

    let reversedFinal = false;
    for (const grant of grantsToReverse) {
      let reversalTxId: number | null = null;
      let pointsReversed = false;
      if (grant.pointsGranted.gt(0) && grant.earnTransaction) {
        const reversal = await reverseRewardPoints(tx, {
          membershipId: progress.membershipId,
          walletId: grant.earnTransaction.walletId,
          amount: grant.pointsGranted,
          source: "CHALLENGE_REFUND",
          reason: `Challenge reward reversal for refunded order #${orderId}`,
          eventRef: `challenge-refund-${grant.id}`,
          grantedAt: grant.grantedAt,
          actorId,
        });
        if (reversal.reversed && reversal.transaction) {
          reversalTxId = reversal.transaction.id;
          pointsReversed = true;
          await tx.challenge.update({
            where: { id: challenge.id },
            data: { budgetSpent: { decrement: grant.pointsGranted } },
          });
        }
      }

      let turnsRevoked = 0;
      if (grant.turnsGranted > 0) {
        const res = await revokeTurnsFromChallenge(tx, {
          challengeGrantId: grant.id,
          turnsGranted: grant.turnsGranted,
          reason: `Thu hồi lượt do hoàn đơn #${orderId}`,
          eventKey: `challenge-revoke-${grant.id}`,
        });
        turnsRevoked = res.revoked;
      }

      if (pointsReversed || turnsRevoked > 0 || grant.pointsGranted.lte(0)) {
        await tx.challengeRewardGrant.update({
          where: { id: grant.id },
          data: {
            status: "REVERSED",
            reversalTransactionId: reversalTxId,
            turnsReversed: turnsRevoked,
            reversedAt: new Date(),
          },
        });
      }

      if (grant.milestoneKey === "FINAL") reversedFinal = true;
      reversals += 1;
    }

    if (after.greaterThanOrEqualTo(challenge.targetValue)) {
      await tx.challengeProgress.update({ where: { id: progress.id }, data: { currentValue: after } });
      continue;
    }

    const releaseSlot = progress.rewardSlotClaimed && progress.rewardCycle === 1 && !reversedFinal;
    await tx.challengeProgress.update({
      where: { id: progress.id },
      data: {
        currentValue: after,
        rewardState: "IN_PROGRESS",
        completedAt: null,
        ...(reversedFinal ? { rewardCycle: { increment: 1 } } : {}),
        ...(releaseSlot ? { rewardSlotClaimed: false } : {}),
      },
    });

    if (releaseSlot) {
      const refreshed = await tx.challenge.update({
        where: { id: challenge.id },
        data: { rewardSlotsClaimed: { decrement: 1 } },
      });
      if (refreshed.status === "ACTIVE") await reserveChallengeSlots(tx, refreshed);
    }
  }

  return reversals;
}
