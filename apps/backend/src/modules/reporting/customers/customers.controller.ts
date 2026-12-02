import type { RequestHandler } from "express";
import { HttpError } from "../../../lib/http-error.js";
import { merchantService } from "../../merchants/profile/merchant.service.js";
import { readRouteId } from "../../commerce/products/products.validation.js";
import { parseCustomerAccountStatusBody, parseCustomerListQuery } from "./customers.domain.js";
import { getMerchantCustomerDetail, listMerchantCustomers, updateMerchantCustomerAccountStatus } from "./customers.service.js";

function escapeCsv(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, "\"\"")}"` : str;
}

export const listCustomers: RequestHandler = async (request, response) => {
  const merchant = await merchantService.getOwnStore(response.locals.user.id);
  const query = parseCustomerListQuery(request.query as Record<string, unknown>);
  const result = await listMerchantCustomers(merchant.id, query);
  if (request.query.format === "csv") {
    const header = ["ID", "Email", "Tên", "SĐT", "Hạng", "Điểm khả dụng", "Đơn đã trả", "Chi tiêu (VND)", "Mua gần nhất"].join(",");
    const rows = result.items.map((item) =>
      [
        item.memberId,
        item.email,
        item.name ?? "",
        item.phone ?? "",
        item.tier,
        item.availablePoints,
        item.paidOrderCount,
        item.netSpendVnd,
        item.lastPurchaseAt ?? "",
      ].map(escapeCsv).join(","),
    );
    response.setHeader("Content-Type", "text/csv; charset=utf-8");
    response.setHeader("Content-Disposition", "attachment; filename=\"merchant-customers.csv\"");
    response.send(`\uFEFF${[header, ...rows].join("\n")}`);
    return;
  }
  response.json(result);
};

export const getCustomerDetail: RequestHandler = async (request, response) => {
  const merchant = await merchantService.getOwnStore(response.locals.user.id);
  const memberId = readRouteId(request.params.memberId);
  const names = ["orders", "pointLedger", "vouchers"] as const;
  const pagination = request.query.paged === "1"
    ? Object.fromEntries(names.map((name) => {
        const page = readRouteId(request.query[`${name}Page`] ?? "1");
        const limit = readRouteId(request.query[`${name}Limit`] ?? "20");
        if (page > 1_000_000 || limit > 100) throw new HttpError(400, "INVALID_INPUT");
        return [name, { page, limit }];
      })) as Record<(typeof names)[number], { page: number; limit: number }>
    : undefined;
  response.json(await getMerchantCustomerDetail(merchant.id, memberId, pagination));
};

export const updateCustomerStatus: RequestHandler = async (request, response) => {
  const merchant = await merchantService.getOwnStore(response.locals.user.id);
  const memberId = readRouteId(request.params.memberId);
  const accountStatus = parseCustomerAccountStatusBody(request.body);
  response.json(await updateMerchantCustomerAccountStatus(merchant.id, memberId, accountStatus));
};
