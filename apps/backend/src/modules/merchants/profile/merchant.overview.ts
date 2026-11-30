import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import { orderReadRepository } from "../../commerce/orders/orders.read.repository.js";
import { merchantService } from "./merchant.service.js";

export async function getMerchantOverview(ownerId: number) {
  const merchant = await merchantService.getOwnStore(ownerId);

  const [pendingOrdersCount, pendingRefundsCount, pendingRewardsCount, lowStockRows, recentOrdersPage] =
    await Promise.all([
      prisma.order.count({
        where: { merchantId: merchant.id, status: "PENDING" },
      }),
      prisma.refundRequest.count({
        where: { merchantId: merchant.id, status: "PENDING_MERCHANT" },
      }),
      prisma.memberVoucher.count({
        where: {
          membership: { merchantId: merchant.id },
          snapshotType: "REWARD",
          status: "PENDING_FULFILLMENT",
        },
      }),
      prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`
        SELECT COUNT(*) AS total
        FROM \`Product\` p
        LEFT JOIN \`InventoryBalance\` ib
          ON ib.productId = p.id
          AND ib.ownerType IN ('SALE_PRODUCT', 'REWARD_PRODUCT')
        WHERE p.merchantId = ${merchant.id}
          AND p.status = 'ACTIVE'
          AND (COALESCE(ib.onHandQuantity, 0) - COALESCE(ib.reservedQuantity, 0)) <= p.lowStockThreshold
      `),
      orderReadRepository.listMerchantOrdersPage(merchant.id, 1, 5, "", ""),
    ]);

  return {
    merchant,
    actionQueue: {
      pendingOrdersCount,
      pendingRefundsCount,
      pendingRewardsCount,
      lowStockCount: Number(lowStockRows[0]?.total ?? 0),
    },
    recentOrders: recentOrdersPage.orders,
    orderStatusCounts: recentOrdersPage.statusCounts,
  };
}
