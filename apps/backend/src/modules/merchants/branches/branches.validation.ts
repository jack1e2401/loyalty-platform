import { HttpError } from "../../../lib/http-error.js";
import type { BranchStatus } from "../../../generated/prisma/enums.js";

export interface BranchCreateInput {
  name: string;
  code: string;
  address: string;
  phone: string | null;
  status: BranchStatus;
}

export interface BranchUpdateInput {
  name?: string;
  code?: string;
  address?: string;
  phone?: string | null;
  status?: BranchStatus;
}

function readRequiredString(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new HttpError(400, `INVALID_${field.toUpperCase()}`);
  }
  const trimmed = value.trim();
  if (trimmed.length > maxLength) {
    throw new HttpError(400, `${field.toUpperCase()}_TOO_LONG`);
  }
  return trimmed;
}

function readOptionalPhone(value: unknown): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string") throw new HttpError(400, "INVALID_PHONE");
  const trimmed = value.trim();
  if (trimmed.length > 20) throw new HttpError(400, "PHONE_TOO_LONG");
  return trimmed || null;
}

function readBranchStatus(value: unknown): BranchStatus {
  if (value === "ACTIVE" || value === "INACTIVE") return value;
  throw new HttpError(400, "INVALID_BRANCH_STATUS");
}

export function readBranchId(raw: string | undefined): number {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new HttpError(400, "INVALID_BRANCH_ID");
  return parsed;
}

export function readCreateBranchInput(body: unknown): BranchCreateInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const data = body as Record<string, unknown>;
  const code = readRequiredString(data.code, "code", 50).toUpperCase();
  if (!/^[A-Z0-9_-]+$/.test(code)) throw new HttpError(400, "INVALID_BRANCH_CODE");
  return {
    name: readRequiredString(data.name, "name", 100),
    code,
    address: readRequiredString(data.address, "address", 255),
    phone: readOptionalPhone(data.phone) ?? null,
    status: data.status === undefined ? "ACTIVE" : readBranchStatus(data.status),
  };
}

export function readUpdateBranchInput(body: unknown): BranchUpdateInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const data = body as Record<string, unknown>;
  const result: BranchUpdateInput = {};
  if (data.name !== undefined) result.name = readRequiredString(data.name, "name", 100);
  if (data.code !== undefined) {
    const code = readRequiredString(data.code, "code", 50).toUpperCase();
    if (!/^[A-Z0-9_-]+$/.test(code)) throw new HttpError(400, "INVALID_BRANCH_CODE");
    result.code = code;
  }
  if (data.address !== undefined) result.address = readRequiredString(data.address, "address", 255);
  const phone = readOptionalPhone(data.phone);
  if (phone !== undefined) result.phone = phone;
  if (data.status !== undefined) result.status = readBranchStatus(data.status);
  if (Object.keys(result).length === 0) throw new HttpError(400, "EMPTY_UPDATE");
  return result;
}
