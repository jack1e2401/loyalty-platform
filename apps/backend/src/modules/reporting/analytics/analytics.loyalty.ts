import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import type { AnalyticsRange } from "./analytics.types.js";

export async function getLoyaltyKpisInRange(merchantId: number, range: AnalyticsRange) {
  const [earnedAgg, redeemedAgg, vouchersUsedInRange] = await prisma.$transaction([
    prisma.pointTransaction.aggregate({
      where: {
        wallet: { membership: { merchantId } },
        type: "EARN",
        createdAt: { gte: range.startAt, lt: range.endExclusive },
      },
      _sum: { delta: true },
    }),
    prisma.pointTransaction.aggregate({
      where: {
        wallet: { membership: { merchantId } },
        type: { in: ["REDEEM_DISCOUNT", "REDEEM_REWARD"] },
        createdAt: { gte: range.startAt, lt: range.endExclusive },
      },
      _sum: { delta: true },
    }),
    prisma.memberVoucher.count({
      where: {
        membership: { merchantId },
        status: "USED",
        usedAt: { gte: range.startAt, lt: range.endExclusive },
      },
    }),
  ]);

  const pointsIssued = new Prisma.Decimal(earnedAgg._sum?.delta ?? 0);
  const pointsRedeemed = new Prisma.Decimal(redeemedAgg._sum?.delta ?? 0).abs();

  return {
    pointsIssuedInRange: pointsIssued.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toString(),
    pointsRedeemedInRange: pointsRedeemed.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toString(),
    vouchersUsedInRange,
  };
}
