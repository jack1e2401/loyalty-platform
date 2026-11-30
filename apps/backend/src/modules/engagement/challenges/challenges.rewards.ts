import { Prisma, type Challenge } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { creditRewardPoints } from "../../loyalty/program/loyalty.points.service.js";
import { dateInHcm, grantTurnsFromChallenge } from "../gamification/gamification.turns.js";

export interface MilestoneRewardSpec {
  milestoneKey: string;
  threshold: Prisma.Decimal;
  rewardPoints: Prisma.Decimal;
  rewardTurns: number;
}

/** Serialize completion, slot allocation and changes to the limit for this challenge. */
export async function lockChallenge(tx: Prisma.TransactionClient, id: number, merchantId?: number) {
  const owner = merchantId === undefined ? Prisma.empty : Prisma.sql`AND merchantId = ${merchantId}`;
  const rows = await tx.$queryRaw<Array<{ id: number }>>`SELECT id FROM Challenge WHERE id = ${id} ${owner} FOR UPDATE`;
  if (!rows.length) throw new HttpError(404, "CHALLENGE_NOT_FOUND");
  return tx.challenge.findUniqueOrThrow({ where: { id } });
}

const completionOrder = [{ completedAt: "asc" }, { id: "asc" }] satisfies Prisma.ChallengeProgressOrderByWithRelationInput[];

export function parseMilestoneRewards(challenge: Pick<Challenge, "milestones" | "rewardPoints" | "rewardTurns" | "rewardMode">): MilestoneRewardSpec[] {
  if (!Array.isArray(challenge.milestones) || !challenge.milestones.length) return [];
  const rawList = challenge.milestones.filter(
    (item): item is Prisma.JsonObject => Boolean(item) && typeof item === "object" && !Array.isArray(item),
  );
  const hasExplicit = rawList.some(
    (m) =>
      (m.rewardPoints !== undefined && Number(m.rewardPoints) > 0) ||
      (typeof m.rewardTurns === "number" && m.rewardTurns > 0),
  );
  if (!hasExplicit) return [];

  return rawList.map((item, idx) => {
    const pos = typeof item.position === "number" ? item.position : idx + 1;
    const isLast = idx === rawList.length - 1;
    const pts = item.rewardPoints !== undefined && item.rewardPoints !== null && item.rewardPoints !== ""
      ? new Prisma.Decimal(String(item.rewardPoints))
      : isLast ? challenge.rewardPoints : new Prisma.Decimal(0);
    const turns = typeof item.rewardTurns === "number"
      ? item.rewardTurns
      : isLast ? challenge.rewardTurns : 0;
    return {
      milestoneKey: isLast ? "FINAL" : `M${pos}`,
      threshold: new Prisma.Decimal(String(item.thresholdValue)),
      rewardPoints: pts,
      rewardTurns: turns,
    };
  });
}

/** Move the earliest still eligible completions into the budget queue. Caller holds the challenge lock. */
export async function reserveChallengeSlots(tx: Prisma.TransactionClient, challenge: Challenge) {
  if (challenge.maxRewardRecipients === null) return;
  const remaining = challenge.maxRewardRecipients - challenge.rewardSlotsClaimed;
  if (remaining <= 0) return;
  const earliest = await tx.challengeProgress.findMany({
    where: { challengeId: challenge.id, rewardState: "LIMIT_REACHED", rewardSlotClaimed: false },
    orderBy: completionOrder,
    take: remaining,
    select: { id: true },
  });
  if (!earliest.length) return;
  await tx.challengeProgress.updateMany({
    where: { id: { in: earliest.map(({ id }) => id) } },
    data: { rewardSlotClaimed: true, rewardState: "WAITING_BUDGET" },
  });
  await tx.challenge.update({
    where: { id: challenge.id },
    data: { rewardSlotsClaimed: { increment: earliest.length } },
  });
}

/** Allocate capacity before paying. A partially funded queue always pays its oldest entries first. */
export async function settleChallengeRewards(tx: Prisma.TransactionClient, challenge: Challenge) {
  if (challenge.status !== "ACTIVE") return 0;
  await reserveChallengeSlots(tx, challenge);

  const specs = parseMilestoneRewards(challenge);
  const finalSpec = specs.find((m) => m.milestoneKey === "FINAL");
  const finalPoints = finalSpec ? finalSpec.rewardPoints : challenge.rewardPoints;
  const finalTurns = finalSpec ? finalSpec.rewardTurns : challenge.rewardTurns;

  let seats = 2_147_483_647;
  if (finalPoints.gt(0)) {
    const available = challenge.budgetTotal.minus(challenge.budgetSpent);
    seats = Prisma.Decimal.min(available.div(finalPoints).floor(), 2_147_483_647).toNumber();
  }
  if (seats < 1) return 0;

  const queue = await tx.challengeProgress.findMany({
    where: {
      challengeId: challenge.id,
      rewardState: "WAITING_BUDGET",
      ...(challenge.maxRewardRecipients === null ? {} : { rewardSlotClaimed: true }),
    },
    orderBy: completionOrder,
    take: seats,
  });

  let granted = 0;
  for (const progress of queue) {
    const ok = await grantMilestoneReward(tx, challenge, progress, "FINAL", finalPoints, finalTurns, true);
    if (!ok) break;
    granted++;
  }
  return granted;
}

export async function recordChallengeProgress(
  tx: Prisma.TransactionClient,
  challenge: Challenge,
  activity: { id: number; membershipId: number },
  deltaValue: Prisma.Decimal,
  options?: { activityDate?: string },
) {
  const progress = await tx.challengeProgress.upsert({
    where: { challengeId_membershipId: { challengeId: challenge.id, membershipId: activity.membershipId } },
    create: { challengeId: challenge.id, membershipId: activity.membershipId },
    update: {},
  });

  await tx.challengeProgressEntry.create({
    data: { progressId: progress.id, activityId: activity.id, deltaValue },
  });

  let currentValue = progress.currentValue.plus(deltaValue);
  if (challenge.type === "DAILY_CHECKIN" && challenge.requireConsecutive && options?.activityDate) {
    const today = options.activityDate;
    const yesterday = dateInHcm(new Date(new Date(`${today}T00:00:00+07:00`).getTime() - 86_400_000));
    if (progress.lastActivityDate === null || progress.lastActivityDate === yesterday) {
      currentValue = progress.currentValue.plus(deltaValue);
    } else if (progress.lastActivityDate === today) {
      currentValue = progress.currentValue;
    } else {
      currentValue = new Prisma.Decimal(1);
    }
  }

  const completes =
    progress.rewardState === "IN_PROGRESS" &&
    currentValue.greaterThanOrEqualTo(challenge.targetValue);

  const updated = await tx.challengeProgress.update({
    where: { id: progress.id },
    data: {
      currentValue,
      ...(options?.activityDate ? { lastActivityDate: options.activityDate } : {}),
      ...(completes
        ? {
            completedAt: new Date(),
            rewardState:
              challenge.maxRewardRecipients === null || progress.rewardSlotClaimed
                ? "WAITING_BUDGET"
                : "LIMIT_REACHED",
          }
        : {}),
    },
  });

  const specs = parseMilestoneRewards(challenge).filter((m) => m.milestoneKey !== "FINAL");
  for (const spec of specs) {
    if (currentValue.lt(spec.threshold)) continue;
    if (spec.rewardPoints.lte(0) && spec.rewardTurns <= 0) continue;
    const alreadyGranted = await tx.challengeRewardGrant.findFirst({
      where: { progressId: progress.id, milestoneKey: spec.milestoneKey, status: "GRANTED" },
      select: { id: true },
    });
    if (alreadyGranted) continue;
    const existsInCycle = await tx.challengeRewardGrant.findUnique({
      where: {
        progressId_milestoneKey_cycle: {
          progressId: progress.id,
          milestoneKey: spec.milestoneKey,
          cycle: updated.rewardCycle,
        },
      },
      select: { id: true },
    });
    if (existsInCycle) continue;

    await grantMilestoneReward(
      tx,
      challenge,
      updated,
      spec.milestoneKey,
      spec.rewardPoints,
      spec.rewardTurns,
      false,
    );
  }

  if (!completes) return { progress: updated, awarded: false };
  await settleChallengeRewards(tx, challenge);
  const settled = await tx.challengeProgress.findUniqueOrThrow({ where: { id: progress.id } });
  return { progress: settled, awarded: settled.rewardState === "REWARDED" };
}

async function grantMilestoneReward(
  tx: Prisma.TransactionClient,
  challenge: Challenge,
  progress: { id: number; membershipId: number; rewardCycle: number },
  milestoneKey: string,
  rewardPoints: Prisma.Decimal,
  rewardTurns: number,
  markProgressRewarded: boolean,
) {
  let earnTransactionId: number | null = null;
  if (rewardPoints.gt(0)) {
    const held = await tx.$executeRaw`UPDATE Challenge SET budgetSpent = budgetSpent + ${rewardPoints}
      WHERE id = ${challenge.id} AND status = 'ACTIVE' AND budgetTotal - budgetSpent >= ${rewardPoints}`;
    if (held !== 1) return false;
    const { transaction } = await creditRewardPoints(tx, {
      membershipId: progress.membershipId,
      amount: rewardPoints,
      source: "CHALLENGE_REWARD",
      reason: `Challenge reward #${challenge.id} (${milestoneKey})`,
      eventRef: `challenge-reward-${progress.id}-${milestoneKey}-${progress.rewardCycle}`,
    });
    earnTransactionId = transaction.id;
  }

  const grant = await tx.challengeRewardGrant.create({
    data: {
      progressId: progress.id,
      milestoneKey,
      cycle: progress.rewardCycle,
      pointsGranted: rewardPoints,
      turnsGranted: rewardTurns,
      earnTransactionId,
    },
  });

  if (rewardTurns > 0) {
    await grantTurnsFromChallenge(tx, {
      membershipId: progress.membershipId,
      merchantId: challenge.merchantId,
      preferredCampaignId: challenge.gameCampaignId,
      turns: rewardTurns,
      challengeGrantId: grant.id,
      reason: `Thưởng ${rewardTurns} lượt từ nhiệm vụ ${challenge.title} (${milestoneKey})`,
      eventKey: `challenge-grant-${grant.id}`,
    });
  }

  if (markProgressRewarded) {
    await tx.challengeProgress.update({
      where: { id: progress.id },
      data: { rewardState: "REWARDED" },
    });
  }

  return true;
}
