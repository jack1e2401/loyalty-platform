import { HttpError } from "../../../lib/http-error.js";
import { readRouteId } from "../products/products.validation.js";

const maxQuantity = 2_147_483_647;

export function readInventoryAdjustment(value: unknown, idempotencyKey: unknown, direction: "in" | "out") {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new HttpError(400, "INVALID_INPUT");
  const body = value as Record<string, unknown>;
  if (Object.keys(body).some((key) => !["quantity", "reason", "returnToStock"].includes(key))) throw new HttpError(400, "INVALID_INPUT");
  if (!Number.isSafeInteger(body.quantity) || typeof body.quantity !== "number" || body.quantity < 1 || body.quantity > maxQuantity) {
    throw new HttpError(400, "INVALID_INPUT");
  }
  if (typeof body.reason !== "string" || !body.reason.trim() || body.reason.trim().length > 255) throw new HttpError(400, "INVALID_INPUT");
  if (body.returnToStock !== undefined && typeof body.returnToStock !== "boolean") throw new HttpError(400, "INVALID_INPUT");
  if (typeof idempotencyKey !== "string" || !idempotencyKey.trim() || idempotencyKey.trim().length > 128) {
    throw new HttpError(400, "IDEMPOTENCY_KEY_REQUIRED");
  }
  if (body.returnToStock && (direction !== "in")) throw new HttpError(400, "INVALID_INPUT");
  return {
    quantity: body.quantity,
    reason: body.reason.trim(),
    returnToStock: body.returnToStock === true,
    requestKey: idempotencyKey.trim(),
  };
}

export type InventoryHistoryQuery = {
  page: number;
  limit: number;
  q?: string;
  direction?: "in" | "out";
  from?: Date;
  to?: Date;
};

function parseDateBound(raw: unknown, endOfDay: boolean): Date | undefined {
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

export function readInventoryHistoryQuery(query: Record<string, unknown>): InventoryHistoryQuery {
  const page = query.page !== undefined ? readRouteId(query.page) : 1;
  const limit = query.limit !== undefined ? readRouteId(query.limit) : 100;
  if (page > 1_000_000 || limit > 100) throw new HttpError(400, "INVALID_INPUT");

  const q = typeof query.q === "string" ? query.q.trim() || undefined : undefined;
  if (q && q.length > 191) throw new HttpError(400, "INVALID_INPUT");

  let direction: "in" | "out" | undefined;
  if (query.direction !== undefined && query.direction !== "") {
    if (query.direction !== "in" && query.direction !== "out") {
      throw new HttpError(400, "INVALID_INPUT");
    }
    direction = query.direction;
  }

  const from = parseDateBound(query.from, false);
  const to = parseDateBound(query.to, true);
  if (from && to && from > to) throw new HttpError(400, "INVALID_INPUT");

  return { page, limit, q, direction, from, to };
}

export { readRouteId };
