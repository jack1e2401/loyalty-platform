import { requestJson, translateApiError } from "./commerce/shared";
import type { StaffRole } from "./contracts/auth";

export type BranchStatus = "ACTIVE" | "INACTIVE";
export type PermissionColumn = "view" | "write" | "delete" | "approve";

export interface BranchDto {
  id: number;
  name: string;
  code: string;
  address: string;
  phone: string | null;
  status: BranchStatus;
  staffCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PermissionMatrixRow {
  module: string;
  label: string;
  description: string;
  actions: Partial<Record<PermissionColumn, string[]>>;
}

export interface RoleGroupDto {
  id: number;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: string[];
  staffCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StaffMemberDto {
  id: number;
  email: string;
  name: string | null;
  phone: string | null;
  staffRole: StaffRole;
  isOwner: boolean;
  accountStatus: "ACTIVE" | "SUSPENDED" | "PENDING_APPROVAL" | "REJECTED" | "BANNED";
  staffRoleGroup: { id: number; name: string } | null;
  branches: Array<{ id: number; name: string; code: string; status: BranchStatus }>;
  createdAt: string;
}

export function translateRbacError(code: string): string {
  const map: Record<string, string> = {
    BRANCH_CODE_TAKEN: "Mã chi nhánh đã tồn tại.",
    BRANCH_NOT_FOUND: "Không tìm thấy chi nhánh.",
    INVALID_BRANCH_CODE: "Mã chi nhánh chỉ được chứa chữ cái, số, gạch ngang hoặc gạch dưới.",
    ROLE_GROUP_NAME_TAKEN: "Tên nhóm phân quyền đã tồn tại.",
    ROLE_GROUP_NOT_FOUND: "Không tìm thấy nhóm phân quyền.",
    ROLE_GROUP_IN_USE: "Không thể xóa nhóm phân quyền đang có nhân viên sử dụng.",
    STAFF_NOT_FOUND: "Không tìm thấy tài khoản nhân viên.",
    CANNOT_MODIFY_OWNER: "Không thể chỉnh sửa hoặc khóa tài khoản Chủ cửa hàng (Owner).",
    OWNER_REQUIRED: "Chỉ Chủ cửa hàng (Owner) mới có quyền thực hiện thao tác này.",
    PERMISSION_DENIED: "Bạn không có quyền thực hiện thao tác này.",
    EMAIL_TAKEN: "Email này đã được sử dụng.",
    INVALID_PASSWORD: "Mật khẩu phải có từ 8 đến 128 ký tự.",
  };
  return map[code] ?? translateApiError(code);
}

const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "http://localhost:3000";

export function createRbacClient(baseUrl = API_BASE, fetcher: typeof fetch = fetch) {
  return {
    listBranches(accessToken: string | null) {
      return requestJson<{ branches: BranchDto[] }>(fetcher, baseUrl, "/api/merchant/branches", {
        token: accessToken ?? undefined,
      });
    },
    createBranch(
      accessToken: string | null,
      body: { name: string; code: string; address: string; phone?: string | null; status?: BranchStatus },
    ) {
      return requestJson<{ branch: BranchDto }>(fetcher, baseUrl, "/api/merchant/branches", {
        method: "POST",
        token: accessToken ?? undefined,
        body,
      });
    },
    updateBranch(
      accessToken: string | null,
      branchId: number,
      body: Partial<{ name: string; code: string; address: string; phone: string | null; status: BranchStatus }>,
    ) {
      return requestJson<{ branch: BranchDto }>(fetcher, baseUrl, `/api/merchant/branches/${branchId}`, {
        method: "PATCH",
        token: accessToken ?? undefined,
        body,
      });
    },

    getPermissionMatrix(accessToken: string | null) {
      return requestJson<{ matrix: PermissionMatrixRow[] }>(fetcher, baseUrl, "/api/merchant/rbac/permissions", {
        token: accessToken ?? undefined,
      });
    },
    listRoleGroups(accessToken: string | null) {
      return requestJson<{ roleGroups: RoleGroupDto[] }>(fetcher, baseUrl, "/api/merchant/rbac/role-groups", {
        token: accessToken ?? undefined,
      });
    },
    createRoleGroup(
      accessToken: string | null,
      body: { name: string; description?: string | null; permissions: string[] },
    ) {
      return requestJson<{ roleGroup: RoleGroupDto }>(fetcher, baseUrl, "/api/merchant/rbac/role-groups", {
        method: "POST",
        token: accessToken ?? undefined,
        body,
      });
    },
    updateRoleGroup(
      accessToken: string | null,
      groupId: number,
      body: { name: string; description?: string | null; permissions: string[] },
    ) {
      return requestJson<{ roleGroup: RoleGroupDto }>(
        fetcher,
        baseUrl,
        `/api/merchant/rbac/role-groups/${groupId}`,
        {
          method: "PATCH",
          token: accessToken ?? undefined,
          body,
        },
      );
    },
    deleteRoleGroup(accessToken: string | null, groupId: number) {
      return requestJson<void>(fetcher, baseUrl, `/api/merchant/rbac/role-groups/${groupId}`, {
        method: "DELETE",
        token: accessToken ?? undefined,
      });
    },

    listStaff(accessToken: string | null) {
      return requestJson<{ staff: StaffMemberDto[] }>(fetcher, baseUrl, "/api/merchant/rbac/staff", {
        token: accessToken ?? undefined,
      });
    },
    createStaff(
      accessToken: string | null,
      body: {
        email: string;
        name: string;
        phone?: string | null;
        password: string;
        staffRole: "MANAGER" | "CASHIER";
        staffRoleGroupId: number;
        branchIds: number[];
      },
    ) {
      return requestJson<{ staff: StaffMemberDto }>(fetcher, baseUrl, "/api/merchant/rbac/staff", {
        method: "POST",
        token: accessToken ?? undefined,
        body,
      });
    },
    updateStaff(
      accessToken: string | null,
      staffId: number,
      body: Partial<{
        name: string;
        phone: string | null;
        staffRole: "MANAGER" | "CASHIER";
        staffRoleGroupId: number;
        accountStatus: "ACTIVE" | "SUSPENDED";
        branchIds: number[];
      }>,
    ) {
      return requestJson<{ staff: StaffMemberDto }>(fetcher, baseUrl, `/api/merchant/rbac/staff/${staffId}`, {
        method: "PATCH",
        token: accessToken ?? undefined,
        body,
      });
    },
    resetStaffPassword(accessToken: string | null, staffId: number, password: string) {
      return requestJson<void>(fetcher, baseUrl, `/api/merchant/rbac/staff/${staffId}/reset-password`, {
        method: "POST",
        token: accessToken ?? undefined,
        body: { password },
      });
    },
  };
}
