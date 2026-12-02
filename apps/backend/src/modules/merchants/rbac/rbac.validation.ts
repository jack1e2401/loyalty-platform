import { HttpError } from "../../../lib/http-error.js";
import type { AccountStatus, StaffRole } from "../../../generated/prisma/enums.js";
import { isValidPermissionKey, type PermissionKey } from "./rbac.permissions.js";

export interface RoleGroupInput {
  name: string;
  description: string | null;
  permissions: PermissionKey[];
}

export interface CreateStaffInput {
  email: string;
  name: string;
  phone: string | null;
  password: string;
  staffRole: Exclude<StaffRole, "OWNER">;
  staffRoleGroupId: number;
  branchIds: number[];
}

export interface UpdateStaffInput {
  name?: string;
  phone?: string | null;
  staffRole?: Exclude<StaffRole, "OWNER">;
  staffRoleGroupId?: number;
  accountStatus?: Extract<AccountStatus, "ACTIVE" | "SUSPENDED">;
  branchIds?: number[];
}

function readPositiveId(raw: unknown, code: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) throw new HttpError(400, code);
  return value;
}

function readRequiredString(value: unknown, code: string, maxLength: number): string {
  if (typeof value !== "string" || value.trim().length === 0) throw new HttpError(400, code);
  const trimmed = value.trim();
  if (trimmed.length > maxLength) throw new HttpError(400, code);
  return trimmed;
}

function readOptionalDescription(value: unknown): string | null {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") throw new HttpError(400, "INVALID_DESCRIPTION");
  const trimmed = value.trim();
  if (trimmed.length > 255) throw new HttpError(400, "DESCRIPTION_TOO_LONG");
  return trimmed || null;
}

function readPermissionsArray(value: unknown): PermissionKey[] {
  if (!Array.isArray(value)) throw new HttpError(400, "INVALID_PERMISSIONS");
  const unique = new Set<PermissionKey>();
  for (const item of value) {
    if (!isValidPermissionKey(item)) throw new HttpError(400, "INVALID_PERMISSION_KEY");
    unique.add(item);
  }
  return Array.from(unique);
}

function readStaffRole(value: unknown): Exclude<StaffRole, "OWNER"> {
  if (value === "MANAGER" || value === "CASHIER") return value;
  throw new HttpError(400, "INVALID_STAFF_ROLE");
}

function readBranchIds(value: unknown): number[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new HttpError(400, "INVALID_BRANCH_IDS");
  const unique = new Set<number>();
  for (const item of value) {
    unique.add(readPositiveId(item, "INVALID_BRANCH_ID"));
  }
  return Array.from(unique);
}

export function readGroupIdParam(raw: string | undefined): number {
  return readPositiveId(raw, "INVALID_ROLE_GROUP_ID");
}

export function readStaffIdParam(raw: string | undefined): number {
  return readPositiveId(raw, "INVALID_STAFF_ID");
}

export function readRoleGroupInput(body: unknown): RoleGroupInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const data = body as Record<string, unknown>;
  return {
    name: readRequiredString(data.name, "INVALID_ROLE_GROUP_NAME", 100),
    description: readOptionalDescription(data.description),
    permissions: readPermissionsArray(data.permissions),
  };
}

export function readCreateStaffInput(body: unknown): CreateStaffInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const data = body as Record<string, unknown>;
  const email = readRequiredString(data.email, "INVALID_EMAIL", 191).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, "INVALID_EMAIL");
  const password = typeof data.password === "string" ? data.password : "";
  if (password.length < 8 || password.length > 128) throw new HttpError(400, "INVALID_PASSWORD");
  const phone =
    data.phone === undefined || data.phone === null || data.phone === ""
      ? null
      : readRequiredString(data.phone, "INVALID_PHONE", 40);
  return {
    email,
    name: readRequiredString(data.name, "INVALID_NAME", 191),
    phone,
    password,
    staffRole: readStaffRole(data.staffRole),
    staffRoleGroupId: readPositiveId(data.staffRoleGroupId, "INVALID_ROLE_GROUP_ID"),
    branchIds: readBranchIds(data.branchIds),
  };
}

export function readUpdateStaffInput(body: unknown): UpdateStaffInput {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const data = body as Record<string, unknown>;
  const result: UpdateStaffInput = {};
  if (data.name !== undefined) result.name = readRequiredString(data.name, "INVALID_NAME", 191);
  if (data.phone !== undefined) {
    result.phone = data.phone === null || data.phone === "" ? null : readRequiredString(data.phone, "INVALID_PHONE", 40);
  }
  if (data.staffRole !== undefined) result.staffRole = readStaffRole(data.staffRole);
  if (data.staffRoleGroupId !== undefined) {
    result.staffRoleGroupId = readPositiveId(data.staffRoleGroupId, "INVALID_ROLE_GROUP_ID");
  }
  if (data.accountStatus !== undefined) {
    if (data.accountStatus !== "ACTIVE" && data.accountStatus !== "SUSPENDED") {
      throw new HttpError(400, "INVALID_ACCOUNT_STATUS");
    }
    result.accountStatus = data.accountStatus;
  }
  if (data.branchIds !== undefined) result.branchIds = readBranchIds(data.branchIds);
  if (Object.keys(result).length === 0) throw new HttpError(400, "EMPTY_UPDATE");
  return result;
}

export function readResetPasswordInput(body: unknown): string {
  if (!body || typeof body !== "object") throw new HttpError(400, "INVALID_BODY");
  const password = (body as Record<string, unknown>).password;
  if (typeof password !== "string" || password.length < 8 || password.length > 128) {
    throw new HttpError(400, "INVALID_PASSWORD");
  }
  return password;
}
