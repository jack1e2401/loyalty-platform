import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, test } from "node:test";
import { Prisma } from "../../../../apps/backend/src/generated/prisma/client.js";
import { prisma } from "../../../../apps/backend/src/lib/prisma.js";
import { executeGamePlay } from "../../../../apps/backend/src/modules/engagement/gamification/gamification.engine.js";
import {
  exchangePointsForTurns,
  recordTurnTransaction,
  ensureWalletLocked,
} from "../../../../apps/backend/src/modules/engagement/gamification/gamification.turns.js";
import { lockChallenge, recordChallengeProgress } from "../../../../apps/backend/src/modules/engagement/challenges/challenges.rewards.js";
import { processPaidOrderChallenges, reverseOrderChallenges } from "../../../../apps/backend/src/modules/engagement/challenges/challenges.engine.js";
import { vouchersRepository } from "../../../../apps/backend/src/modules/loyalty/vouchers/vouchers.repository.js";

const suffix = randomUUID().slice(0, 8);
let merchantId = 0;
let ownerId = 0;
let memberId = 0;
let membershipId = 0;
let rewardProductId = 0;
let loyaltyRewardId = 0;
let campaignId = 0;
let noPrizeId = 0;
let pointsPrizeId = 0;
let rewardPrizeId = 0;

before(async () => {
  const [owner, member] = await Promise.all([
    prisma.user.create({ data: { email: `gami-owner-${suffix}@test.local`, passwordHash: "x", role: "MERCHANT" } }),
    prisma.user.create({ data: { email: `gami-member-${suffix}@test.local`, passwordHash: "x", role: "MEMBER" } }),
  ]);
  ownerId = owner.id;
  memberId = member.id;

  const merchant = await prisma.merchant.create({
    data: { ownerId, name: `Gami Store ${suffix}`, slug: `gami-${suffix}` },
  });
  merchantId = merchant.id;

  const membership = await prisma.merchantMembership.create({
    data: { merchantId, memberId },
  });
  membershipId = membership.id;

  await prisma.loyaltyWallet.create({
    data: { membershipId, exactBalance: new Prisma.Decimal("500") },
  });

  const product = await prisma.product.create({
    data: { merchantId, kind: "REWARD", name: "Gấu bông IncomSG", price: new Prisma.Decimal("0"), status: "ACTIVE" },
  });
  rewardProductId = product.id;

  await prisma.inventoryBalance.create({
    data: { merchantId, ownerType: "REWARD_PRODUCT", productId: rewardProductId, onHandQuantity: 5 },
  });

  const rewardDef = await prisma.loyaltyReward.create({
    data: {
      merchantId,
      type: "REWARD",
      title: "Gấu bông Limited",
      pointsCost: 200,
      rewardProductId,
      isActive: true,
    },
  });
  loyaltyRewardId = rewardDef.id;

  const now = new Date();
  const campaign = await prisma.gameCampaign.create({
    data: {
      merchantId,
      title: "Vòng quay Test",
      gameType: "LUCKY_WHEEL",
      status: "ACTIVE",
      probabilityMode: "BY_WEIGHT",
      startsAt: new Date(now.getTime() - 3_600_000),
      endsAt: new Date(now.getTime() + 86_400_000),
      isFeatured: true,
      initialFreeTurns: 2,
      dailyFreeTurns: 0,
      turnPointCost: 50,
      maxPointExchangePerDay: 2,
      pityThreshold: 2,
    },
  });
  campaignId = campaign.id;

  const [noPrize, pointsPrize, rewardPrize] = await Promise.all([
    prisma.gamePrize.create({
      data: { campaignId, sortOrder: 0, label: "Chúc may mắn", prizeType: "NO_PRIZE", weight: 100 },
    }),
    prisma.gamePrize.create({
      data: {
        campaignId,
        sortOrder: 1,
        label: "+100 Điểm",
        prizeType: "POINTS",
        pointsAmount: new Prisma.Decimal("100"),
        weight: 0,
      },
    }),
    prisma.gamePrize.create({
      data: {
        campaignId,
        sortOrder: 2,
        label: "Gấu bông Limited",
        prizeType: "REWARD",
        loyaltyRewardId,
        weight: 0,
      },
    }),
  ]);
  noPrizeId = noPrize.id;
  pointsPrizeId = pointsPrize.id;
  rewardPrizeId = rewardPrize.id;
});

after(async () => {
  await prisma.$disconnect();
});

test("gamification engine handles idempotent play, pity trigger, point prize, reward cancel turn refund, and exchange limits", async () => {
  const idem1 = `play-${suffix}-1`;
  const first = await executeGamePlay({
    memberId,
    campaignId,
    idempotencyKey: idem1,
    requestHash: "h1",
  });
  assert.equal(first.prizeId, noPrizeId);
  assert.equal(first.availableTurns, 1); // 2 initial free - 1
  assert.equal(first.consecutiveMisses, 1);

  // Idempotent replay does not spend another turn
  const replay = await executeGamePlay({
    memberId,
    campaignId,
    idempotencyKey: idem1,
    requestHash: "h1",
  });
  assert.equal(replay.playLogId, first.playLogId);
  assert.equal(replay.availableTurns, 1);

  // Second play misses -> consecutiveMisses becomes 2 (equals pityThreshold=2)
  const second = await executeGamePlay({
    memberId,
    campaignId,
    idempotencyKey: `play-${suffix}-2`,
    requestHash: "h2",
  });
  assert.equal(second.prizeId, noPrizeId);
  assert.equal(second.availableTurns, 0);
  assert.equal(second.consecutiveMisses, 2);

  // Exchange 50 points for 1 turn (and verify daily limit = 2)
  const campaign = await prisma.gameCampaign.findUniqueOrThrow({ where: { id: campaignId } });
  const ex1 = await prisma.$transaction((tx) =>
    exchangePointsForTurns(tx, {
      membershipId,
      merchantId,
      memberId,
      campaign,
      turnsCount: 2,
      idempotencyKey: `ex-${suffix}-1`,
      requestHash: "exh1",
    }),
  );
  assert.equal(ex1.availableTurns, 2);
  assert.equal(ex1.walletBalanceAfter, "400.000000000000");

  await assert.rejects(
    () =>
      prisma.$transaction((tx) =>
        exchangePointsForTurns(tx, {
          membershipId,
          merchantId,
          memberId,
          campaign,
          turnsCount: 1,
          idempotencyKey: `ex-${suffix}-2`,
          requestHash: "exh2",
        }),
      ),
    /GAME_EXCHANGE_DAILY_LIMIT_REACHED/,
  );

  // Enable POINTS prize with weight 100 and disable REWARD for deterministic pity test
  await prisma.gamePrize.update({ where: { id: pointsPrizeId }, data: { weight: 100 } });
  const pityPlay = await executeGamePlay({
    memberId,
    campaignId,
    idempotencyKey: `play-${suffix}-3`,
    requestHash: "h3",
  });
  assert.equal(pityPlay.wasPityTriggered, true);
  assert.equal(pityPlay.prizeId, pointsPrizeId);
  assert.equal(pityPlay.consecutiveMisses, 0);

  const walletAfterPoints = await prisma.loyaltyWallet.findUniqueOrThrow({ where: { membershipId } });
  assert.equal(walletAfterPoints.exactBalance.toFixed(0), "500"); // 400 + 100

  // Switch weights to REWARD only and play -> MemberReward with snapshotPointsCost = 0
  await prisma.gamePrize.update({ where: { id: noPrizeId }, data: { weight: 0 } });
  await prisma.gamePrize.update({ where: { id: pointsPrizeId }, data: { weight: 0 } });
  await prisma.gamePrize.update({ where: { id: rewardPrizeId }, data: { weight: 100 } });

  const rewardPlay = await executeGamePlay({
    memberId,
    campaignId,
    idempotencyKey: `play-${suffix}-4`,
    requestHash: "h4",
  });
  assert.equal(rewardPlay.prizeId, rewardPrizeId);
  assert.ok(rewardPlay.memberRewardId);
  assert.equal(rewardPlay.availableTurns, 0);

  const memberReward = await prisma.memberReward.findUniqueOrThrow({
    where: { id: rewardPlay.memberRewardId! },
  });
  assert.equal(memberReward.snapshotPointsCost, 0);
  assert.equal(memberReward.status, "PENDING_FULFILLMENT");

  // Cancel reward -> releases inventory, refunds 0 points, refunds +1 turn
  await vouchersRepository.cancelReward(merchantId, ownerId, memberReward.id, "Hết quà tại quầy");

  const walletAfterCancel = await prisma.loyaltyWallet.findUniqueOrThrow({ where: { membershipId } });
  assert.equal(walletAfterCancel.exactBalance.toFixed(0), "500");

  const turnWalletAfterCancel = await prisma.gameTurnWallet.findUniqueOrThrow({
    where: { membershipId_campaignId: { membershipId, campaignId } },
  });
  assert.equal(turnWalletAfterCancel.availableTurns, 1);
});

test("challenge multi-milestone streak anti-farm and refund turn clamping", async () => {
  const now = new Date();
  // 1. Consecutive streak challenge with M1 (1 day -> 1 turn) and FINAL (3 days -> 2 turns)
  const streakChallenge = await prisma.challenge.create({
    data: {
      merchantId,
      title: `Streak ${suffix}`,
      description: "Điểm danh liên tiếp",
      type: "DAILY_CHECKIN",
      status: "ACTIVE",
      targetValue: new Prisma.Decimal(3),
      rewardMode: "GAME_TURNS",
      rewardPoints: new Prisma.Decimal(0),
      rewardTurns: 2,
      gameCampaignId: campaignId,
      requireConsecutive: true,
      budgetTotal: new Prisma.Decimal(0),
      startsAt: new Date(now.getTime() - 86_400_000),
      endsAt: new Date(now.getTime() + 86_400_000 * 10),
      milestones: [
        { position: 1, thresholdValue: "1", title: "Ngày 1", description: "", rewardTurns: 1 },
        { position: 2, thresholdValue: "3", title: "Ngày 3", description: "", rewardTurns: 2 },
      ],
    },
  });

  const beforeTurns = (
    await prisma.gameTurnWallet.findUniqueOrThrow({
      where: { membershipId_campaignId: { membershipId, campaignId } },
    })
  ).availableTurns;

  await prisma.$transaction(async (tx) => {
    const locked = await lockChallenge(tx, streakChallenge.id);
    const a1 = await tx.engagementActivity.create({
      data: { membershipId, type: "DAILY_CHECKIN", eventKey: `streak-${suffix}-d1`, occurredAt: now },
    });
    await recordChallengeProgress(tx, locked, a1, new Prisma.Decimal(1), { activityDate: "2026-11-20" });
  });

  const afterDay1 = (
    await prisma.gameTurnWallet.findUniqueOrThrow({
      where: { membershipId_campaignId: { membershipId, campaignId } },
    })
  ).availableTurns;
  assert.equal(afterDay1, beforeTurns + 1);

  // Skip 2026-11-21 -> check in on 2026-11-22 -> resets streak to 1 and does NOT re-grant M1!
  await prisma.$transaction(async (tx) => {
    const locked = await lockChallenge(tx, streakChallenge.id);
    const a2 = await tx.engagementActivity.create({
      data: { membershipId, type: "DAILY_CHECKIN", eventKey: `streak-${suffix}-d3`, occurredAt: now },
    });
    const res = await recordChallengeProgress(tx, locked, a2, new Prisma.Decimal(1), { activityDate: "2026-11-22" });
    assert.equal(res.progress.currentValue.toFixed(0), "1");
  });

  const afterBreak = (
    await prisma.gameTurnWallet.findUniqueOrThrow({
      where: { membershipId_campaignId: { membershipId, campaignId } },
    })
  ).availableTurns;
  assert.equal(afterBreak, afterDay1); // anti-farm: no duplicate +1 turn!

  // 2. Order challenge granting 3 turns; spend down to 1 turn; refund order -> clamps revoke to 1 (never negative)
  const orderChallenge = await prisma.challenge.create({
    data: {
      merchantId,
      title: `Order Turns ${suffix}`,
      description: "Mua 1 đơn",
      type: "ORDER_COUNT",
      status: "ACTIVE",
      targetValue: new Prisma.Decimal(1),
      rewardMode: "GAME_TURNS",
      rewardPoints: new Prisma.Decimal(0),
      rewardTurns: 3,
      gameCampaignId: campaignId,
      budgetTotal: new Prisma.Decimal(0),
      startsAt: new Date(now.getTime() - 86_400_000),
      endsAt: new Date(now.getTime() + 86_400_000 * 10),
    },
  });

  const order = await prisma.order.create({
    data: {
      merchantId,
      memberId,
      status: "PAID",
      subtotal: new Prisma.Decimal("50000"),
      discountAmount: new Prisma.Decimal("0"),
      total: new Prisma.Decimal("50000"),
      paidAt: now,
    },
  });

  await prisma.$transaction((tx) =>
    processPaidOrderChallenges(tx, {
      id: order.id,
      merchantId,
      memberId,
      total: order.total,
      paidAt: now,
    }, membershipId),
  );

  const afterOrder = await prisma.gameTurnWallet.findUniqueOrThrow({
    where: { membershipId_campaignId: { membershipId, campaignId } },
  });
  assert.equal(afterOrder.availableTurns, afterBreak + 3);

  // Spend all but 1 turn
  const spendAmount = afterOrder.availableTurns - 1;
  await prisma.$transaction(async (tx) => {
    const lockedWallet = await ensureWalletLocked(tx, membershipId, campaignId);
    await recordTurnTransaction(tx, {
      wallet: lockedWallet,
      type: "PLAY_SPEND",
      delta: -spendAmount,
      reason: "Test spend before refund",
      eventKey: `test-spend-${suffix}`,
    });
  });

  const revokedCount = await prisma.$transaction((tx) =>
    reverseOrderChallenges(tx, order.id, ownerId),
  );
  assert.ok(revokedCount >= 1);

  const afterRefund = await prisma.gameTurnWallet.findUniqueOrThrow({
    where: { membershipId_campaignId: { membershipId, campaignId } },
  });
  assert.equal(afterRefund.availableTurns, 0);
  assert.equal(afterRefund.lifetimeRevoked, 1);

  // Pause both challenges so nothing else interferes
  await prisma.challenge.updateMany({
    where: { id: { in: [streakChallenge.id, orderChallenge.id] } },
    data: { status: "PAUSED" },
  });
});
