import { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import { toOrderDto } from "./orders.serialization.js";

type OrderReadRecord = Prisma.OrderGetPayload<{
  include: {
    items: true;
    pointTransactions: true;
    refund: true;
    refundRequest: true;
  };
}>;

function toOrderReadDto(order: OrderReadRecord) {
  return toOrderDto(order);
}

export const orderReadRepository = {
  async listMemberOrders(memberId: number, merchantId: number) {
    const orders = await prisma.order.findMany({
      where: { memberId, merchantId },
      include: {
        items: true,
        pointTransactions: true,
        refund: true,
        refundRequest: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return orders.map(toOrderReadDto);
  },

  async findMemberOrder(memberId: number, orderId: number) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, memberId },
      include: {
        items: true,
        pointTransactions: true,
        refund: true,
        refundRequest: true,
      },
    });
    if (!order) return null;
    const earnTx = order.pointTransactions?.find((tx) => tx.type === "EARN");
    return {
      ...toOrderReadDto(order),
      promotedToTier: earnTx?.promotedToTier ?? null,
    };
  },

  async listMerchantOrders(merchantId: number) {
    const orders = await prisma.order.findMany({
      where: { merchantId },
      include: {
        items: true,
        pointTransactions: true,
        refund: true,
        refundRequest: true,
        member: { select: { email: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    return orders.map((order) => ({
      ...toOrderReadDto(order),
      memberEmail: order.member.email,
    }));
  },

  async listMerchantOrdersPage(
    merchantId: number,
    page: number,
    limit: number,
    search: string,
    status: string,
    options?: {
      from?: Date;
      to?: Date;
      sortBy?: "createdAt" | "paidAt" | "total";
      sortOrder?: "asc" | "desc";
    },
  ) {
    const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
    const statusFilter = status ? Prisma.sql`AND o.status = ${status}` : Prisma.empty;
    const fromFilter = options?.from ? Prisma.sql`AND o.createdAt >= ${options.from}` : Prisma.empty;
    const toFilter = options?.to ? Prisma.sql`AND o.createdAt <= ${options.to}` : Prisma.empty;
    const searchFilter = search ? Prisma.sql`AND (
      CAST(o.id AS CHAR) LIKE ${pattern}
      OR CAST(o.memberId AS CHAR) LIKE ${pattern}
      OR u.email LIKE ${pattern}
    )` : Prisma.empty;
    const where = Prisma.sql`FROM \`Order\` o JOIN \`User\` u ON u.id = o.memberId
      WHERE o.merchantId = ${merchantId} ${statusFilter} ${fromFilter} ${toFilter} ${searchFilter}`;

    const sortBy = options?.sortBy ?? "createdAt";
    const sortDir = options?.sortOrder === "asc" ? "asc" : "desc";
    const orderSql =
      sortBy === "total"
        ? sortDir === "asc"
          ? Prisma.sql`ORDER BY o.total ASC, o.id ASC`
          : Prisma.sql`ORDER BY o.total DESC, o.id DESC`
        : sortBy === "paidAt"
          ? sortDir === "asc"
            ? Prisma.sql`ORDER BY o.paidAt ASC, o.id ASC`
            : Prisma.sql`ORDER BY o.paidAt DESC, o.id DESC`
          : sortDir === "asc"
            ? Prisma.sql`ORDER BY o.createdAt ASC, o.id ASC`
            : Prisma.sql`ORDER BY o.createdAt DESC, o.id DESC`;

    const [ids, counts, grouped] = await prisma.$transaction([
      prisma.$queryRaw<{ id: number }[]>(Prisma.sql`SELECT o.id ${where}
        ${orderSql} LIMIT ${limit} OFFSET ${(page - 1) * limit}`),
      prisma.$queryRaw<{ total: bigint }[]>(Prisma.sql`SELECT COUNT(*) AS total ${where}`),
      prisma.order.groupBy({
        by: ["status"],
        where: { merchantId },
        orderBy: { status: "asc" },
        _count: { _all: true },
      }),
    ]);

    const records = ids.length ? await prisma.order.findMany({
      where: { merchantId, id: { in: ids.map(({ id }) => id) } },
      include: { items: true, pointTransactions: true, refund: true, refundRequest: true, member: { select: { email: true } } },
    }) : [];
    const byId = new Map(records.map((order) => [order.id, order]));
    const orderedRecords = ids.map(({ id }) => byId.get(id)).filter((o): o is NonNullable<typeof o> => Boolean(o));

    const statusCounts = {
      PENDING: 0,
      PAID: 0,
      REFUND_PENDING: 0,
      REFUNDED: 0,
      CANCELLED: 0,
    };
    for (const row of grouped) {
      if (row.status in statusCounts) {
        statusCounts[row.status as keyof typeof statusCounts] =
          typeof row._count === "object" && row._count ? row._count._all ?? 0 : 0;
      }
    }

    const totalItems = Number(counts[0]?.total ?? 0);
    return {
      orders: orderedRecords.map((order) => ({ ...toOrderReadDto(order), memberEmail: order.member.email })),
      statusCounts,
      pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
    };
  },

  async findMerchantOrder(merchantId: number, orderId: number, paging?: { page: number; limit: number }) {
    const order = await prisma.order.findFirst({
      where: { id: orderId, merchantId },
      include: {
        items: paging ? { orderBy: { id: "asc" }, skip: (paging.page - 1) * paging.limit, take: paging.limit } : true,
        pointTransactions: true,
        refund: true,
        refundRequest: true,
      },
    });
    if (!order) return null;
    const totalItems = paging ? await prisma.orderItem.count({ where: { orderId, order: { merchantId } } }) : 0;
    return { order: toOrderReadDto(order), ...(paging ? { itemPagination: { ...paging, totalItems, totalPages: Math.ceil(totalItems / paging.limit) } } : {}) };
  },
};
