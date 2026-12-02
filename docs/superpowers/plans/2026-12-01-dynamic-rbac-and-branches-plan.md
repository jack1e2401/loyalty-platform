# Implementation Plan: Dynamic RBAC & Lightweight Multi-Branch

> **Spec:** [2026-12-01-dynamic-rbac-and-multi-branch-design.md](file:///d:/.Learn/IncomSG/docs/superpowers/specs/2026-12-01-dynamic-rbac-and-multi-branch-design.md)

## Milestone 1 — Prisma Schema, Auth & RBAC Middleware
- Cập nhật `apps/backend/prisma/schema.prisma`: thêm `StaffRoleGroup`, `User.merchantId`, `User.staffRoleGroupId`, quan hệ `Merchant.staffMembers` & `Merchant.staffRoleGroups`.
- Tạo migration & chạy `prisma generate`.
- Định nghĩa `PERMISSION_CATALOG` & `PermissionKey` tại `apps/backend/src/modules/merchants/rbac/rbac.permissions.ts`.
- Nâng cấp `authRepository.findUser` / `findByEmail`, `auth.types.ts`, `merchantRepository.findActiveStoreByOwner` (hỗ trợ cả owner và staff thuộc `merchantId`).
- Thêm `requireOwner()` và `requirePermission(...keys)` tại `apps/backend/src/middleware/auth.ts`.
- Cập nhật `prisma/seed.ts` để đồng bộ `owner.merchantId` và tạo sẵn 2 nhóm quyền mẫu (*Quản lý*, *Thu ngân*).

## Milestone 2 — Backend APIs (Branches, Role Groups, Staff) & Route Protection
- Module `apps/backend/src/modules/merchants/branches/`: CRUD danh sách chi nhánh (`/api/merchant/branches`).
- Module `apps/backend/src/modules/merchants/rbac/`:
  - CRUD nhóm phân quyền (`/api/merchant/role-groups`) + trả metadata ma trận quyền (`/api/merchant/permissions`).
  - CRUD tài khoản nhân viên (`/api/merchant/staff`): tạo mới, đổi nhóm quyền, gán chi nhánh, khóa/mở khóa (`ACTIVE`/`SUSPENDED`), đặt lại mật khẩu, tự revoke `RefreshSession` khi thay đổi quyền/khóa.
- Gắn `requirePermission(...)` vào toàn bộ các routes của Merchant trong `apps/backend/src/modules/**`.

## Milestone 3 — Frontend CMS UI & Route Guard
- Cập nhật `auth-session.tsx` & `auth-client.ts` nhận `staffRole`, `isOwner`, `permissions[]`, `branches[]`.
- Cập nhật `BackendConsoleLayout.tsx` ẩn/hiện Sidebar theo `permissions[]` + thêm `RequirePermission` guard hiển thị màn hình "Không có quyền truy cập".
- Thêm 3 mục vào `MerchantSettingsGrid.tsx`: **Chi nhánh**, **Nhóm phân quyền**, **Tài khoản nhân viên**.
- Xây dựng 3 trang CMS Ant Design + `ConfirmActionDialog`:
  - `/merchant/settings/branches`
  - `/merchant/settings/role-groups` (bảng ma trận dấu check tương tác theo hàng/cột)
  - `/merchant/settings/staff`

## Verification
- `npm run typecheck`
- `npm test` (kèm unit tests cho RBAC permissions, middleware, role-group validation)
- `npm run build`
- `npm run test:db` (nếu MySQL test sẵn sàng)
