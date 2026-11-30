import { Prisma } from "../../../generated/prisma/client.js";
import type { InventoryMovementType, InventoryOwnerType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { HttpError } from "../../../lib/http-error.js";
import { withTransactionRetry } from "../../../lib/prisma-transaction.js";
import { moveInventory, readInventoryBalance, toInventorySummary } from "./inventory.persistence.js";
import type { InventoryHistoryQuery } from "./inventory.validation.js";

const defaultHistoryLimit = 100;

export type InventoryItemKind = "SALE_PRODUCT" | "REWARD_PRODUCT" | "DISCOUNT_VOUCHER";

function movementKind(kind: InventoryItemKind, direction: "in" | "out", returnToStock: boolean): InventoryMovementType {
  if (direction === "out") return "MANUAL_OUT";
  return returnToStock && kind !== "DISCOUNT_VOUCHER" ? "RETURN_IN" : "MANUAL_IN";
}

function ownerFor(kind: InventoryItemKind, merchantId: number, id: number) {
  return kind === "DISCOUNT_VOUCHER"
    ? { merchantId, ownerType: kind as InventoryOwnerType, voucherDefinitionId: id }
    : { merchantId, ownerType: kind as InventoryOwnerType, productId: id };
}

export const inventoryRepository = {
  async getInventory(merchantId: number, kind: InventoryItemKind, id: number, query?: InventoryHistoryQuery) {
    const owner = ownerFor(kind, merchantId, id);
    const balance = await prisma.inventoryBalance.findFirst({ where: { ...owner } });
    if (!balance) {
      if (kind !== "DISCOUNT_VOUCHER") return null;
      const voucher = await prisma.voucherDefinition.findFirst({ where: { id, merchantId, type: "DISCOUNT" }, select: { id: true } });
      return voucher ? { inventory: null, movements: [], requiresInitialization: true } : null;
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? defaultHistoryLimit;
    const where: Prisma.InventoryMovementWhereInput = {
      balanceId: balance.id,
      ...(query?.direction === "in" ? { quantityDelta: { gt: 0 } } : {}),
      ...(query?.direction === "out" ? { quantityDelta: { lt: 0 } } : {}),
      ...(query?.from || query?.to
        ? { createdAt: { ...(query.from ? { gte: query.from } : {}), ...(query.to ? { lte: query.to } : {}) } }
        : {}),
      ...(query?.q
        ? {
            OR: [
              { reason: { contains: query.q } },
              { actor: { is: { email: { contains: query.q } } } },
            ],
          }
        : {}),
    };

    const [movements, totalItems] = await prisma.$transaction([
      prisma.inventoryMovement.findMany({
        where,
        include: { actor: { select: { email: true } } },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.inventoryMovement.count({ where }),
    ]);

    return {
      inventory: toInventorySummary(balance),
      movements: movements.map((movement) => ({
        id: movement.id,
        movementType: movement.movementType,
        quantityDelta: movement.quantityDelta,
        onHandBefore: movement.onHandBefore,
        onHandAfter: movement.onHandAfter,
        reservedBefore: movement.reservedBefore,
        reservedAfter: movement.reservedAfter,
        orderId: movement.orderId,
        memberVoucherId: movement.memberVoucherId,
        reason: movement.reason,
        actorId: movement.actorId,
        actorEmail: movement.actor?.email ?? null,
        createdAt: movement.createdAt.toISOString(),
      })),
      pagination: {
        page,
        limit,
        totalItems,
        totalPages: totalItems === 0 ? 0 : Math.ceil(totalItems / limit),
      },
    };
  },

  async adjust(input: {
    merchantId: number;
    actorId: number;
    kind: InventoryItemKind;
    id: number;
    direction: "in" | "out";
    quantity: number;
    reason: string;
    requestKey: string;
    returnToStock: boolean;
  }) {
    return withTransactionRetry(() => prisma.$transaction(async (tx) => {
      const existingRequest = await tx.inventoryMovement.findUnique({
        where: { merchantId_requestKey: { merchantId: input.merchantId, requestKey: input.requestKey } },
      });
      const type = movementKind(input.kind, input.direction, input.returnToStock);
      if (existingRequest) {
        const requestedDelta = input.direction === "in" ? input.quantity : -input.quantity;
        const sameOwner = input.kind === "DISCOUNT_VOUCHER"
          ? existingRequest.voucherDefinitionId === input.id
          : existingRequest.productId === input.id;
        if (!sameOwner || existingRequest.movementType !== type || existingRequest.quantityDelta !== requestedDelta || existingRequest.reason !== input.reason) {
          throw new HttpError(409, "IDEMPOTENCY_KEY_CONFLICT");
        }
        const balance = await readInventoryBalance(tx, ownerFor(input.kind, input.merchantId, input.id));
        return { inventory: toInventorySummary(balance), replayed: true };
      }

      const owner = ownerFor(input.kind, input.merchantId, input.id);
      const modelOwner = input.kind === "DISCOUNT_VOUCHER"
        ? await tx.voucherDefinition.findFirst({ where: { id: input.id, merchantId: input.merchantId, type: "DISCOUNT" }, select: { id: true } })
        : await tx.product.findFirst({
            where: { id: input.id, merchantId: input.merchantId, kind: input.kind === "REWARD_PRODUCT" ? "REWARD" : "SALE" },
            select: { id: true },
          });
      if (!modelOwner) throw new HttpError(404, "INVENTORY_ITEM_NOT_FOUND");

      if (input.kind === "DISCOUNT_VOUCHER") {
        const existing = await tx.inventoryBalance.findFirst({ where: owner });
        if (!existing) {
          if (input.direction !== "in") throw new HttpError(409, "INVENTORY_NOT_INITIALIZED");
          const created = await tx.inventoryBalance.create({ data: owner });
          await tx.inventoryMovement.create({ data: {
            balanceId: created.id, ...owner, movementType: "LEGACY_BACKFILL", quantityDelta: 0,
            onHandBefore: 0, onHandAfter: 0, reservedBefore: 0, reservedAfter: 0,
            reason: "Issuance capacity set to zero because legacy quantity was not recorded",
            eventRef: `inventory-backfill-voucher-${input.id}`,
          } });
        }
      }

      await moveInventory(tx, {
        ...owner,
        movementType: type,
        quantity: input.quantity,
        reason: input.reason,
        eventRef: `stock-${input.merchantId}-${input.requestKey}`,
        requestKey: input.requestKey,
        actorId: input.actorId,
      });

      if (input.kind === "REWARD_PRODUCT" && input.direction === "in") {
        await reserveLegacyRewardClaims(tx, {
          merchantId: input.merchantId,
          productId: input.id,
          actorId: input.actorId,
        });
      }
      const balance = await readInventoryBalance(tx, owner);
      return { inventory: toInventorySummary(balance), replayed: false };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }));
  },
};

async function reserveLegacyRewardClaims(tx: Prisma.TransactionClient, input: { merchantId: number; productId: number; actorId: number }) {
  const pending = await tx.memberVoucher.findMany({
    where: {
      membership: { merchantId: input.merchantId },
      rewardProductIdSnapshot: input.productId,
      rewardInventoryReserved: false,
      status: "PENDING_FULFILLMENT",
    },
    orderBy: [{ redeemedAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  for (const claim of pending) {
    const balance = await readInventoryBalance(tx, {
      merchantId: input.merchantId,
      ownerType: "REWARD_PRODUCT",
      productId: input.productId,
    });
    if (balance.onHandQuantity - balance.reservedQuantity < 1) break;
    await moveInventory(tx, {
      merchantId: input.merchantId,
      ownerType: "REWARD_PRODUCT",
      productId: input.productId,
      movementType: "REWARD_LEGACY_RESERVE",
      quantity: 1,
      reason: `Reserved for legacy reward claim #${claim.id}`,
      eventRef: `legacy-reward-reserve-${claim.id}`,
      memberVoucherId: claim.id,
      actorId: input.actorId,
    });
    await tx.memberVoucher.updateMany({
      where: { id: claim.id, rewardInventoryReserved: false, status: "PENDING_FULFILLMENT" },
      data: { rewardInventoryReserved: true },
    });
  }
}
