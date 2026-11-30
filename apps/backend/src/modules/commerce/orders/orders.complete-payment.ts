import type { Prisma } from "../../../generated/prisma/client.js";
import { consumeOrderInventory } from "../inventory/inventory.order.js";
import { processPaidOrderChallenges } from "../../engagement/challenges/challenges.engine.js";
import { creditOrderPoints } from "../../loyalty/program/loyalty.earning.js";
import { consumeOrderVoucher } from "../../loyalty/vouchers/vouchers.order.js";
import { toOrderDto } from "./orders.serialization.js";
import type { OrderDto } from "./orders.types.js";

export async function completePaidOrder(
  tx: Prisma.TransactionClient, orderId: number, memberId: number,
): Promise<OrderDto | "missing" | "already_paid"> {
  const changed = await tx.order.updateMany({
    where: { id: orderId, memberId, status: "PENDING" }, data: { status: "PAID", paymentProvider: "MOCK", paidAt: new Date() },
  });
  if (changed.count === 0) {
    const existing = await tx.order.findFirst({ where: { id: orderId, memberId }, select: { id: true } });
    return existing ? "already_paid" : "missing";
  }
  const order = await tx.order.findUniqueOrThrow({
    where: { id: orderId }, include: { items: true, appliedReward: { include: { membership: true } } },
  });
  await consumeOrderInventory(tx, order);
  await consumeOrderVoucher(tx, { id: order.id, memberId: order.memberId, merchantId: order.merchantId, memberRewardId: order.memberRewardId, appliedReward: order.appliedReward });
  const paidOrder = { ...order, paidAt: order.paidAt! };
  const { paid, promotedToTier, membershipId } = await creditOrderPoints(tx, paidOrder);
  await processPaidOrderChallenges(tx, paidOrder, membershipId);
  return { ...toOrderDto(paid), promotedToTier };
}
