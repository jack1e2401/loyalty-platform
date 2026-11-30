import { Prisma } from "../../../generated/prisma/client.js";
import { RefundRequestStatus } from "../../../generated/prisma/enums.js";
import { HttpError } from "../../../lib/http-error.js";
import { withTransactionRetry } from "../../../lib/prisma-transaction.js";
import { prisma } from "../../../lib/prisma.js";
import { merchantService } from "../../merchants/profile/merchant.service.js";
import { ordersRepository } from "../orders/orders.repository.js";
import { toOrderDto } from "../orders/orders.serialization.js";
import { completeMockRefund } from "./refunds.complete.js";
import { reasonInput } from "./refunds.validation.js";

function statusFilter(status: unknown) {
  if (status === undefined || status === "") return {};
  if (typeof status !== "string" || !Object.hasOwn(RefundRequestStatus, status)) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  return { status: status as RefundRequestStatus };
}

function paging(query: Record<string, unknown>) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
  return { page, limit };
}

function pageInfo(page: number, limit: number, totalItems: number) {
  return { page, limit, totalItems, totalPages: totalItems ? Math.ceil(totalItems / limit) : 0 };
}

function parseRefundDateBound(raw: unknown, endOfDay: boolean): Date | undefined {
  if (raw === undefined || raw === "") return undefined;
  if (typeof raw !== "string") throw new HttpError(400, "INVALID_INPUT");
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`
    : trimmed;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) throw new HttpError(400, "INVALID_INPUT");
  return date;
}

export const refundsService = {
  async request(memberId: number, orderId: number, reasonValue: unknown) {
    const reason = reasonInput(reasonValue);
    const order = await prisma.order.findFirst({ where: { id: orderId, memberId }, include: { refund: true } });
    if (!order) throw new HttpError(404, "ORDER_NOT_FOUND");
    if (await prisma.refundRequest.findUnique({ where: { orderId }, select: { id: true } })) {
      throw new HttpError(409, "REFUND_REQUEST_ALREADY_EXISTS");
    }
    if (order.status !== "PAID" || order.refund) throw new HttpError(409, "ORDER_NOT_REFUNDABLE");
    try {
      return await prisma.refundRequest.create({ data: { orderId, memberId, merchantId: order.merchantId, reason } });
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
        throw new HttpError(409, "REFUND_REQUEST_ALREADY_EXISTS");
      }
      throw error;
    }
  },

  async getMember(memberId: number, orderId: number) {
    const order = await prisma.order.findFirst({ where: { id: orderId, memberId }, select: { id: true } });
    if (!order) throw new HttpError(404, "ORDER_NOT_FOUND");
    const request = await prisma.refundRequest.findUnique({
      where: { orderId },
      select: {
        id: true,
        orderId: true,
        reason: true,
        status: true,
        requestedAt: true,
        merchantDecisionReason: true,
      },
    });
    if (!request || request.status === "REJECTED") return request;
    return { ...request, merchantDecisionReason: null };
  },

  async listMerchant(ownerId: number, query: Record<string, unknown>) {
    const merchant = await merchantService.getOwnStore(ownerId);
    const { page, limit } = paging(query);
    const rawQ = typeof query.q === "string" ? query.q.trim().replace(/^#/, "") : "";
    if (rawQ.length > 191) throw new HttpError(400, "INVALID_INPUT");
    const from = parseRefundDateBound(query.from, false);
    const to = parseRefundDateBound(query.to, true);
    if (from && to && from > to) throw new HttpError(400, "INVALID_INPUT");

    const numericId = /^\d+$/.test(rawQ) ? Number(rawQ) : null;
    const validIntId = numericId !== null && Number.isSafeInteger(numericId) && numericId > 0 ? numericId : null;
    const searchWhere: Prisma.RefundRequestWhereInput = rawQ
      ? {
          OR: [
            ...(validIntId !== null ? [{ id: validIntId }, { orderId: validIntId }] : []),
            { member: { is: { email: { contains: rawQ } } } },
            { member: { is: { name: { contains: rawQ } } } },
            { reason: { contains: rawQ } },
          ],
        }
      : {};

    const where: Prisma.RefundRequestWhereInput = {
      merchantId: merchant.id,
      ...statusFilter(query.status),
      ...(from || to
        ? { requestedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
      ...searchWhere,
    };

    const [rows, totalItems, grouped] = await Promise.all([
      prisma.refundRequest.findMany({
        where,
        include: { order: { select: { total: true, status: true } }, member: { select: { id: true, email: true } } },
        orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.refundRequest.count({ where }),
      prisma.refundRequest.groupBy({
        by: ["status"],
        where: { merchantId: merchant.id },
        _count: { _all: true },
      }),
    ]);

    const statusCounts = {
      PENDING_MERCHANT: 0,
      COMPLETED: 0,
      REJECTED: 0,
    };
    for (const row of grouped) {
      if (row.status in statusCounts) {
        statusCounts[row.status as keyof typeof statusCounts] = row._count._all;
      }
    }

    const items = rows.map(({ order, member, ...row }) => ({
      ...row,
      orderTotalVnd: order.total.toFixed(0),
      orderStatus: order.status,
      memberEmail: member.email,
    }));
    return { items, statusCounts, pagination: pageInfo(page, limit, totalItems) };
  },

  async detail(id: number, merchantId: number, paging?: { page: number; limit: number }, challengePaging?: { page: number; limit: number }) {
    const request = await prisma.refundRequest.findFirst({
      where: { id, merchantId },
      include: {
        order: { include: { items: paging ? { orderBy: { id: "asc" }, skip: (paging.page - 1) * paging.limit, take: paging.limit } : true, refund: true, refundRequest: true, pointTransactions: true } },
        merchant: { select: { id: true, name: true, slug: true } },
        member: { select: { id: true, email: true } },
      },
    });
    if (!request) throw new HttpError(404, "REFUND_REQUEST_NOT_FOUND");
    const [preview, totalItems, reviewer] = await Promise.all([
      ordersRepository.getRefundPreview(request.merchantId, request.orderId, challengePaging),
      paging ? prisma.orderItem.count({ where: { orderId: request.orderId, order: { merchantId } } }) : Promise.resolve(0),
      request.merchantReviewedById
        ? prisma.user.findUnique({ where: { id: request.merchantReviewedById }, select: { email: true, name: true } })
        : Promise.resolve(null),
    ]);
    const { order, merchant, member, ...refundRequest } = request;
    const settlement = order.refund ? {
      status: order.refund.status,
      amountVnd: order.refund.amountVnd.toFixed(0),
      completedAt: order.refund.completedAt?.toISOString() ?? null,
    } : null;
    return {
      refundRequest: {
        ...refundRequest,
        merchantReviewedByEmail: reviewer?.email ?? null,
        merchantReviewedByName: reviewer?.name ?? null,
      },
      order: toOrderDto(order),
      ...(paging ? { itemPagination: pageInfo(paging.page, paging.limit, totalItems) } : {}),
      merchant,
      member,
      preview,
      settlement,
    };
  },

  async merchantApprove(ownerId: number, id: number, noteValue?: unknown) {
    const note = noteValue === undefined ? undefined : reasonInput(noteValue);
    const merchant = await merchantService.getOwnStore(ownerId);
    return withTransactionRetry(() => prisma.$transaction(async (tx) => {
      const request = await tx.refundRequest.findFirst({ where: { id, merchantId: merchant.id } });
      if (!request) throw new HttpError(404, "REFUND_REQUEST_NOT_FOUND");
      const order = await tx.order.findFirst({
        where: { id: request.orderId, merchantId: merchant.id },
        select: {
          id: true,
          status: true,
          paymentProvider: true,
          paymentProviderReference: true,
          paymentProviderTransactionNo: true,
          refund: { select: { id: true } },
        },
      });
      if (!order) throw new HttpError(404, "ORDER_NOT_FOUND");
      if (request.status === "COMPLETED") {
        const result = await completeMockRefund(tx, {
          merchantId: merchant.id,
          ownerId,
          orderId: request.orderId,
          reason: request.reason,
          replay: true,
        });
        return { ...result, refundRequest: request };
      }
      if (request.status !== "PENDING_MERCHANT") throw new HttpError(409, "REFUND_REQUEST_NOT_PENDING");
      const updated = await tx.refundRequest.updateMany({
        where: { id, merchantId: merchant.id, status: "PENDING_MERCHANT" },
        data: {
          status: "COMPLETED",
          merchantReviewedById: ownerId,
          merchantReviewedAt: new Date(),
          merchantDecisionReason: note,
        },
      });
      if (!updated.count) throw new HttpError(409, "REFUND_REQUEST_NOT_PENDING");
      const result = await completeMockRefund(tx, {
        merchantId: merchant.id,
        ownerId,
        orderId: request.orderId,
        reason: request.reason,
        replay: false,
      });
      const refundRequest = await tx.refundRequest.findUniqueOrThrow({ where: { id } });
      return { ...result, refundRequest };
    }, { isolationLevel: "Serializable" }));
  },

  async merchantReject(ownerId: number, id: number, reasonValue: unknown) {
    const reason = reasonInput(reasonValue);
    const merchant = await merchantService.getOwnStore(ownerId);
    return withTransactionRetry(() => prisma.$transaction(async (tx) => {
      const updated = await tx.refundRequest.updateMany({
        where: { id, merchantId: merchant.id, status: "PENDING_MERCHANT" },
        data: {
          status: "REJECTED",
          merchantReviewedById: ownerId,
          merchantReviewedAt: new Date(),
          merchantDecisionReason: reason,
        },
      });
      const request = await tx.refundRequest.findFirst({ where: { id, merchantId: merchant.id } });
      if (!request) throw new HttpError(404, "REFUND_REQUEST_NOT_FOUND");
      if (!updated.count) throw new HttpError(409, "REFUND_REQUEST_NOT_PENDING");
      return request;
    }));
  },
};
