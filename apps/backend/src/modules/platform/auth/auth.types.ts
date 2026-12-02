import type { AccountStatus, StaffRole, UserRole } from "../../../generated/prisma/enums.js";
import type { PermissionKey } from "../../merchants/rbac/rbac.permissions.js";

export type Credentials = { email: string; password: string };

export type StaffBranchDto = {
  id: number;
  name: string;
  code: string;
};

export type UserDto = {
  id: number;
  email: string;
  name?: string | null;
  role: UserRole;
  staffRole?: StaffRole | null;
  isOwner?: boolean;
  permissions?: PermissionKey[];
  staffRoleGroup?: { id: number; name: string } | null;
  branches?: StaffBranchDto[];
  accountStatus: AccountStatus;
  isActive: boolean;
};

export type AuthenticatedUser = UserDto & {
  merchantId: number | null;
  merchantIsActive: boolean | null;
};

export type MerchantDto = {
  id: number;
  name: string;
  slug: string;
  isActive: boolean;
};

export type LoginIdentity = {
  user: UserDto;
  passwordHash: string;
  merchant: MerchantDto | null;
};
