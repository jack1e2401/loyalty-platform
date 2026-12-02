import { Prisma } from "../../../generated/prisma/client.js";
import type { OrderStatus } from "../../../generated/prisma/enums.js";
import { HttpError } from "../../../lib/http-error.js";
import { selectQualifiedTier, type TierQualificationMode, type TierThreshold } from "../../loyalty/program/loyalty.calculation.js";
import type {
  CustomerAccountStatusFilter,
  CustomerListQuery,
  CustomerPurchaseStatus,
  CustomerSortBy,
  CustomerStatsDto,
  CustomerTier,
} from "./customers.types.js";

const VALID_PURCHASE_STATUSES: readonly CustomerPurchaseStatus[] = ["all", "buyers", "non_buyers"];
const VALID_SORT_BY: readonly CustomerSortBy[] = ["joinedAt", "availablePoints", "netSpendVnd", "paidOrderCount", "lastPurchaseAt"];

function readPositiveInt(raw: unknown, fallback: number, max: number): number {
  if (raw === undefined || raw === "") return fallback;
  if (typeof raw !== "string" || !/^\d+$/.test(raw)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  return value;
}

export function parseCustomerListQuery(query: Record<string, unknown>): CustomerListQuery {
  const qRaw = query.q;
  let q: string | undefined;
  if (qRaw !== undefined) {
    if (typeof qRaw !== "string" || qRaw.trim().length > 191) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    const trimmed = qRaw.trim();
    if (trimmed.length > 0) q = trimmed;
  }

  const tierRaw = query.tier;
  let tier: CustomerTier | undefined;
  if (tierRaw !== undefined && tierRaw !== "") {
    if (typeof tierRaw !== "string" || (tierRaw !== "UNRANKED" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(tierRaw))) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    tier = tierRaw as CustomerTier;
  }

  const statusRaw = query.purchaseStatus;
  let purchaseStatus: CustomerPurchaseStatus = "all";
  if (statusRaw !== undefined && statusRaw !== "") {
    if (typeof statusRaw !== "string" || !VALID_PURCHASE_STATUSES.includes(statusRaw as CustomerPurchaseStatus)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    purchaseStatus = statusRaw as CustomerPurchaseStatus;
  }

  const sortByRaw = query.sortBy;
  let sortBy: CustomerSortBy | undefined;
  if (sortByRaw !== undefined && sortByRaw !== "") {
    if (typeof sortByRaw !== "string" || !VALID_SORT_BY.includes(sortByRaw as CustomerSortBy)) {
      throw new HttpError(400, "INVALID_INPUT");
    }
    sortBy = sortByRaw as CustomerSortBy;
  }

  const sortOrderRaw = query.sortOrder;
  let sortOrder: "asc" | "desc" | undefined;
  if (sortOrderRaw !== undefined && sortOrderRaw !== "") {
    if (sortOrderRaw !== "asc" && sortOrderRaw !== "desc") {
      throw new HttpError(400, "INVALID_INPUT");
    }
    sortOrder = sortOrderRaw;
  }

  const accountStatusRaw = query.accountStatus;
  let accountStatus: CustomerAccountStatusFilter | undefined;
  if (accountStatusRaw !== undefined && accountStatusRaw !== "") {
    if (accountStatusRaw !== "ACTIVE" && accountStatusRaw !== "SUSPENDED") {
      throw new HttpError(400, "INVALID_INPUT");
    }
    accountStatus = accountStatusRaw;
  }

  return {
    q,
    tier,
    purchaseStatus,
    ...(accountStatus ? { accountStatus } : {}),
    page: readPositiveInt(query.page, 1, 1_000_000),
    limit: readPositiveInt(query.limit, 20, 100),
    ...(sortBy ? { sortBy } : {}),
    ...(sortOrder ? { sortOrder } : {}),
  };
}

export function parseCustomerAccountStatusBody(body: unknown): CustomerAccountStatusFilter {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  const status = (body as { accountStatus?: unknown }).accountStatus;
  if (status !== "ACTIVE" && status !== "SUSPENDED") {
    throw new HttpError(400, "INVALID_INPUT");
  }
  return status;
}

export function resolveMemberTier(params: {
  tierId: number | null;
  hasEarnTransaction: boolean;
  netLifetimeEarned: Prisma.Decimal | string;
  qualificationProgress?: Prisma.Decimal | string;
  qualificationMode?: TierQualificationMode;
  tiers: readonly TierThreshold[];
}): CustomerTier {
  const ranked = params.tierId !== null || params.hasEarnTransaction;
  if (!ranked) return "UNRANKED";
  return selectQualifiedTier(params.qualificationProgress ?? params.netLifetimeEarned, params.tiers, params.qualificationMode ?? "POINTS") ?? "UNRANKED";
}

export function computeCustomerStats(
  orders: readonly { status: OrderStatus; total: Prisma.Decimal | string | number; paidAt: Date | null }[],
): CustomerStatsDto {
  let paidOrderCount = 0;
  let refundPendingOrderCount = 0;
  let refundedOrderCount = 0;
  let paidSpend = new Prisma.Decimal(0);
  let refundPendingSpend = new Prisma.Decimal(0);
  let lastPurchaseAt: Date | null = null;

  for (const order of orders) {
    if (order.status === "PAID") {
      paidOrderCount += 1;
      paidSpend = paidSpend.plus(order.total.toString());
      if (order.paidAt && (!lastPurchaseAt || order.paidAt > lastPurchaseAt)) {
        lastPurchaseAt = order.paidAt;
      }
    } else if (order.status === "REFUND_PENDING") {
      refundPendingOrderCount += 1;
      refundPendingSpend = refundPendingSpend.plus(order.total.toString());
      if (order.paidAt && (!lastPurchaseAt || order.paidAt > lastPurchaseAt)) {
        lastPurchaseAt = order.paidAt;
      }
    } else if (order.status === "REFUNDED") {
      refundedOrderCount += 1;
    }
  }

  const netSpend = paidSpend.plus(refundPendingSpend);
  const qualifyingCount = paidOrderCount + refundPendingOrderCount;
  const averageOrderValueVnd = qualifyingCount === 0
    ? "0"
    : netSpend.div(qualifyingCount).toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP).toFixed(0);

  return {
    totalOrders: orders.length,
    paidOrderCount,
    refundPendingOrderCount,
    refundedOrderCount,
    netSpendVnd: netSpend.toFixed(0),
    refundPendingSpendVnd: refundPendingSpend.toFixed(0),
    averageOrderValueVnd,
    lastPurchaseAt: lastPurchaseAt ? lastPurchaseAt.toISOString() : null,
  };
}
