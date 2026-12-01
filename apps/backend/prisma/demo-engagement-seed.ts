import type { PrismaClient } from "../src/generated/prisma/client.js";

function offsetDays(days: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d;
}

export async function seedDemoEngagementAndGamification(prisma: PrismaClient, merchantId: number) {
  const now = new Date();

  const rewards = await prisma.loyaltyReward.findMany({
    where: { merchantId, isActive: true },
    select: { id: true, title: true, type: true },
  });
  const rewardIdByTitle = (prefix: string, fallbackType: "DISCOUNT" | "REWARD"): number | null => {
    const exact = rewards.find((r) => r.title.toLowerCase().includes(prefix.toLowerCase()));
    if (exact) return exact.id;
    return rewards.find((r) => r.type === fallbackType)?.id ?? null;
  };

  const eventSeeds = [
    {
      title: "Lễ hội Cà Phê Mùa Hè Hikari 2026",
      slug: "le-hoi-ca-phe-mua-he-hikari-2026",
      description:
        "Thưởng thức thực đơn Cold Brew cam mật ong mới, tích điểm x2 và tham gia Vòng quay Mùa Hè để nhận quà tặng chính hãng Hikari.",
      bannerUrl: "https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1400&q=80",
      startAt: offsetDays(-1),
      endAt: offsetDays(14),
      locationName: "Hikari Coffee Flagship · Quận 1",
      locationAddress: "128 Nguyễn Huệ, Bến Nghé, Quận 1, TP.HCM",
    },
    {
      title: "Workshop Pour-Over & Thưởng Thức Cold Brew",
      slug: "workshop-pour-over-cold-brew",
      description:
        "Buổi chia sẻ kỹ thuật pha chế thủ công cùng Barista trưởng Hikari. Khách tham dự được tặng thêm lượt mở Hộp Quà Bí Ẩn.",
      bannerUrl: "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=1400&q=80",
      startAt: offsetDays(3),
      endAt: offsetDays(10),
      locationName: "Hikari Roastery Lab · Thảo Điền",
      locationAddress: "45 Xuân Thủy, Thảo Điền, TP. Thủ Đức",
    },
  ];

  for (const ev of eventSeeds) {
    await prisma.merchantEvent.upsert({
      where: { merchantId_slug: { merchantId, slug: ev.slug } },
      create: { merchantId, ...ev, status: "PUBLISHED", publishedAt: now },
      update: { title: ev.title, description: ev.description, status: "PUBLISHED" },
    });
  }

  async function ensureCampaign(
    title: string,
    data: {
      description: string;
      rulesHtml: string;
      gameType: "LUCKY_WHEEL" | "SCRATCH_CARD" | "GIFT_BOX";
      initialFreeTurns: number;
      dailyFreeTurns: number;
      maxPlaysPerDay: number;
      turnPointCost: number;
      maxPointExchangePerDay: number;
      pityThreshold: number;
      floatingButtonEnabled: boolean;
      floatingButtonLabel: string;
      primaryColor: string;
      isFeatured: boolean;
    },
    prizes: Array<{
      label: string;
      colorHex: string;
      prizeType: "POINTS" | "VOUCHER" | "REWARD" | "NO_PRIZE";
      pointsAmount?: string | null;
      loyaltyRewardId?: number | null;
      weight: number;
      virtualStock?: number | null;
      maxAwards?: number | null;
    }>,
  ): Promise<number> {
    const existing = await prisma.gameCampaign.findFirst({
      where: { merchantId, title },
      select: { id: true },
    });
    if (existing) return existing.id;

    const created = await prisma.gameCampaign.create({
      data: {
        merchantId,
        title,
        description: data.description,
        rulesHtml: data.rulesHtml,
        gameType: data.gameType,
        status: "ACTIVE",
        probabilityMode: "BY_WEIGHT",
        initialFreeTurns: data.initialFreeTurns,
        dailyFreeTurns: data.dailyFreeTurns,
        maxPlaysPerDay: data.maxPlaysPerDay,
        turnPointCost: data.turnPointCost,
        maxPointExchangePerDay: data.maxPointExchangePerDay,
        pityThreshold: data.pityThreshold,
        floatingButtonEnabled: data.floatingButtonEnabled,
        floatingButtonPosition: "RIGHT",
        floatingButtonLabel: data.floatingButtonLabel,
        themeConfig: { primaryColor: data.primaryColor },
        isFeatured: data.isFeatured,
        startsAt: offsetDays(-1),
        endsAt: offsetDays(30),
        activatedAt: now,
        prizes: {
          create: prizes.map((p, idx) => ({
            sortOrder: idx,
            label: p.label,
            colorHex: p.colorHex,
            prizeType: p.prizeType,
            pointsAmount: p.pointsAmount ?? null,
            loyaltyRewardId: p.loyaltyRewardId ?? null,
            weight: p.weight,
            virtualStock: p.virtualStock ?? null,
            maxAwards: p.maxAwards ?? null,
          })),
        },
      },
      select: { id: true },
    });
    return created.id;
  }

  const v20k = rewardIdByTitle("20.000", "DISCOUNT");
  const v10k = rewardIdByTitle("10.000", "DISCOUNT");
  const v35k = rewardIdByTitle("35.000", "DISCOUNT");
  const v50k = rewardIdByTitle("50.000", "DISCOUNT");
  const rPhin = rewardIdByTitle("Phin", "REWARD");
  const rTote = rewardIdByTitle("Canvas", "REWARD");
  const rColdBrew = rewardIdByTitle("Cold Brew", "REWARD");
  const rTumbler = rewardIdByTitle("Bình giữ nhiệt", "REWARD");

  const wheelId = await ensureCampaign(
    "Vòng quay Mùa Hè Hikari",
    {
      description: "Quay mỗi ngày nhận điểm thưởng, voucher giảm giá và quà tặng phiên bản giới hạn.",
      rulesHtml: "<p>Mỗi thành viên nhận <strong>2 lượt quay miễn phí mỗi ngày</strong>. Hoàn thành nhiệm vụ điểm danh hoặc dùng 50 điểm để đổi thêm lượt.</p>",
      gameType: "LUCKY_WHEEL",
      initialFreeTurns: 2,
      dailyFreeTurns: 2,
      maxPlaysPerDay: 10,
      turnPointCost: 50,
      maxPointExchangePerDay: 5,
      pityThreshold: 4,
      floatingButtonEnabled: true,
      floatingButtonLabel: "Quay thưởng",
      primaryColor: "#E11D48",
      isFeatured: true,
    },
    [
      { label: "+50 Điểm", colorHex: "#E11D48", prizeType: "POINTS", pointsAmount: "50", weight: 22 },
      { label: "Giảm 20.000đ", colorHex: "#F59E0B", prizeType: v20k ? "VOUCHER" : "POINTS", pointsAmount: v20k ? null : "20", loyaltyRewardId: v20k, weight: 12, virtualStock: 50, maxAwards: 50 },
      { label: "Chúc may mắn", colorHex: "#94A3B8", prizeType: "NO_PRIZE", weight: 24 },
      { label: "+100 Điểm", colorHex: "#8B5CF6", prizeType: "POINTS", pointsAmount: "100", weight: 10 },
      { label: "Phin Hikari mini", colorHex: "#10B981", prizeType: rPhin ? "REWARD" : "POINTS", pointsAmount: rPhin ? null : "40", loyaltyRewardId: rPhin, weight: 5, virtualStock: 8, maxAwards: 8 },
      { label: "Giảm 10.000đ", colorHex: "#0EA5E9", prizeType: v10k ? "VOUCHER" : "POINTS", pointsAmount: v10k ? null : "15", loyaltyRewardId: v10k, weight: 15, virtualStock: 80, maxAwards: 80 },
      { label: "+20 Điểm", colorHex: "#F97316", prizeType: "POINTS", pointsAmount: "20", weight: 10 },
      { label: "Túi Canvas Hikari", colorHex: "#EC4899", prizeType: rTote ? "REWARD" : "POINTS", pointsAmount: rTote ? null : "60", loyaltyRewardId: rTote, weight: 2, virtualStock: 10, maxAwards: 10 },
    ],
  );

  const scratchId = await ensureCampaign(
    "Thẻ cào Cà Phê Sáng",
    {
      description: "Cào nhanh tay rinh điểm thưởng và mã giảm giá buổi sáng.",
      rulesHtml: "<p>Tặng 1 lượt cào mỗi ngày. Hoàn thành mốc chi tiêu để nhận thêm lượt cào.</p>",
      gameType: "SCRATCH_CARD",
      initialFreeTurns: 1,
      dailyFreeTurns: 1,
      maxPlaysPerDay: 8,
      turnPointCost: 40,
      maxPointExchangePerDay: 4,
      pityThreshold: 3,
      floatingButtonEnabled: false,
      floatingButtonLabel: "Cào thẻ",
      primaryColor: "#D97706",
      isFeatured: false,
    },
    [
      { label: "+30 Điểm", colorHex: "#F59E0B", prizeType: "POINTS", pointsAmount: "30", weight: 25 },
      { label: "Giảm 10.000đ sáng", colorHex: "#0EA5E9", prizeType: v10k ? "VOUCHER" : "POINTS", pointsAmount: v10k ? null : "10", loyaltyRewardId: v10k, weight: 20, virtualStock: 60 },
      { label: "Chúc may mắn", colorHex: "#94A3B8", prizeType: "NO_PRIZE", weight: 25 },
      { label: "+80 Điểm", colorHex: "#8B5CF6", prizeType: "POINTS", pointsAmount: "80", weight: 12 },
      { label: "Bộ 3 Cold Brew", colorHex: "#10B981", prizeType: rColdBrew ? "REWARD" : "POINTS", pointsAmount: rColdBrew ? null : "50", loyaltyRewardId: rColdBrew, weight: 3, virtualStock: 10 },
      { label: "+15 Điểm", colorHex: "#F97316", prizeType: "POINTS", pointsAmount: "15", weight: 15 },
    ],
  );

  const giftId = await ensureCampaign(
    "Hộp quà Bí Ẩn Cuối Tuần",
    {
      description: "Chọn 1 trong 3 hộp quà bí ẩn để mở voucher đơn lớn và bình giữ nhiệt.",
      rulesHtml: "<p>Mỗi ngày 1 lượt mở hộp miễn phí hoặc nhận thêm từ nhiệm vụ đặt đơn cuối tuần.</p>",
      gameType: "GIFT_BOX",
      initialFreeTurns: 1,
      dailyFreeTurns: 1,
      maxPlaysPerDay: 6,
      turnPointCost: 80,
      maxPointExchangePerDay: 3,
      pityThreshold: 3,
      floatingButtonEnabled: false,
      floatingButtonLabel: "Mở hộp quà",
      primaryColor: "#059669",
      isFeatured: false,
    },
    [
      { label: "+100 Điểm", colorHex: "#10B981", prizeType: "POINTS", pointsAmount: "100", weight: 20 },
      { label: "Giảm 35.000đ", colorHex: "#0EA5E9", prizeType: v35k ? "VOUCHER" : "POINTS", pointsAmount: v35k ? null : "35", loyaltyRewardId: v35k, weight: 15, virtualStock: 30 },
      { label: "Chúc may mắn", colorHex: "#94A3B8", prizeType: "NO_PRIZE", weight: 25 },
      { label: "Giảm 50.000đ", colorHex: "#E11D48", prizeType: v50k ? "VOUCHER" : "POINTS", pointsAmount: v50k ? null : "50", loyaltyRewardId: v50k, weight: 8, virtualStock: 15 },
      { label: "Bình giữ nhiệt 500ml", colorHex: "#8B5CF6", prizeType: rTumbler ? "REWARD" : "POINTS", pointsAmount: rTumbler ? null : "90", loyaltyRewardId: rTumbler, weight: 2, virtualStock: 4 },
      { label: "+40 Điểm", colorHex: "#F59E0B", prizeType: "POINTS", pointsAmount: "40", weight: 30 },
    ],
  );

  const challengeSeeds = [
    {
      title: "Điểm danh 7 ngày liên tiếp — Săn lượt quay Mùa Hè",
      description: "Check-in mỗi ngày tại Hikari để nhận thêm điểm thưởng và lượt quay Vòng quay Mùa Hè.",
      type: "DAILY_CHECKIN" as const,
      targetValue: 7,
      rewardMode: "BOTH" as const,
      rewardPoints: 100,
      rewardTurns: 3,
      gameCampaignId: wheelId,
      requireConsecutive: true,
      budgetTotal: 100000,
      isFeatured: true,
      milestones: [
        { sortOrder: 0, thresholdValue: 1, label: "Ngày 1 khởi động", rewardMode: "BOTH", rewardPoints: "20", rewardTurns: 1 },
        { sortOrder: 1, thresholdValue: 3, label: "Chuỗi 3 ngày liên tiếp", rewardMode: "GAME_TURNS", rewardPoints: "0", rewardTurns: 2 },
        { sortOrder: 2, thresholdValue: 7, label: "Hoàn tất 7 ngày", rewardMode: "BOTH", rewardPoints: "100", rewardTurns: 3 },
      ],
    },
    {
      title: "Chi tiêu 300.000đ — Nhận lượt Thẻ cào Cà Phê Sáng",
      description: "Tích lũy chi tiêu trong tuần lễ cà phê để mở khóa thêm lượt cào thẻ nhận quà.",
      type: "SPEND_TOTAL" as const,
      targetValue: 300000,
      rewardMode: "BOTH" as const,
      rewardPoints: 50,
      rewardTurns: 2,
      gameCampaignId: scratchId,
      requireConsecutive: false,
      budgetTotal: 50000,
      isFeatured: false,
      milestones: [
        { sortOrder: 0, thresholdValue: 150000, label: "Đạt 150.000đ", rewardMode: "GAME_TURNS", rewardPoints: "0", rewardTurns: 1 },
        { sortOrder: 1, thresholdValue: 300000, label: "Đạt 300.000đ", rewardMode: "BOTH", rewardPoints: "50", rewardTurns: 2 },
      ],
    },
    {
      title: "Đặt 2 đơn hàng — Mở Hộp quà Bí Ẩn Cuối Tuần",
      description: "Hoàn thành 2 đơn hàng hợp lệ để nhận ngay 2 lượt mở Hộp quà Bí Ẩn.",
      type: "ORDER_COUNT" as const,
      targetValue: 2,
      rewardMode: "GAME_TURNS" as const,
      rewardPoints: 0,
      rewardTurns: 2,
      gameCampaignId: giftId,
      requireConsecutive: false,
      budgetTotal: 10000,
      isFeatured: false,
      milestones: undefined,
    },
  ];

  for (const ch of challengeSeeds) {
    const existing = await prisma.challenge.findFirst({
      where: { merchantId, title: ch.title },
      select: { id: true },
    });
    if (!existing) {
      await prisma.challenge.create({
        data: {
          merchantId,
          title: ch.title,
          description: ch.description,
          type: ch.type,
          status: "ACTIVE",
          targetValue: ch.targetValue,
          rewardMode: ch.rewardMode,
          rewardPoints: ch.rewardPoints,
          rewardTurns: ch.rewardTurns,
          gameCampaignId: ch.gameCampaignId,
          requireConsecutive: ch.requireConsecutive,
          budgetTotal: ch.budgetTotal,
          startsAt: offsetDays(-1),
          endsAt: offsetDays(30),
          isFeatured: ch.isFeatured,
          milestones: ch.milestones ?? undefined,
          activatedAt: now,
        },
      });
    }
  }
}
