# Design Spec: Dynamic RBAC & Lightweight Multi-Branch

> **Ngày lập:** 2026-12-01  
> **Trạng thái:** Đã chốt toàn bộ quyết định kiến trúc  
> **Nền tảng sẵn có trong DB (`apps/backend/prisma/schema.prisma`):**  
> - Đã có `enum StaffRole { OWNER, MANAGER, CASHIER }`, `enum BranchStatus { ACTIVE, INACTIVE }`  
> - Đã có `model Branch`, `model BranchAssignment`, `User.staffRole`, `Order.branchId`, `MemberReward.fulfilledBranchId`

---

## 1. Phạm vi & Quyết định đã chốt

1. **Chi nhánh gọn nhẹ (Lightweight Branch):**
   - `Branch` đóng vai trò danh mục **Địa điểm / Điểm bán** (`name`, `code`, `address`, `phone`, `status`).
   - **Không** tách tồn kho theo chi nhánh, **không** chặn chéo quyền xem đơn theo chi nhánh, **không** bắt buộc chọn chi nhánh lúc Checkout.
   - Gán nhân viên vào chi nhánh qua `BranchAssignment` mang tính thông tin nơi công tác.
2. **Liên kết Nhân viên với Merchant & Nhóm phân quyền:**
   - Thêm trực tiếp `merchantId Int?` và `staffRoleGroupId Int?` lên `User` (đồng bộ `owner.merchantId = merchant.id`).
   - Thêm model `StaffRoleGroup` (`id`, `merchantId`, `name`, `description`, `isSystem`, `permissions Json`).
3. **Nhóm phân quyền mặc định & Quyền bất biến của `OWNER`:**
   - Tự động khởi tạo 2 nhóm mẫu (*Quản lý* và *Thu ngân*) với bộ quyền mặc định lưu dạng JSON array (`PermissionKey[]`); `OWNER` có thể chỉnh sửa dấu check hoặc tạo thêm nhóm mới.
   - `OWNER` (`user.id === merchant.ownerId` hoặc `staffRole === "OWNER"`) mặc định có toàn quyền (`*`), không thể bị khóa hoặc tước quyền. Quyền quản lý nhân viên và bảng phân quyền khóa cứng chỉ dành cho `OWNER`.
4. **Thực thi RBAC & Phiên đăng nhập:**
   - `authRepository.findUser` đọc realtime `merchantId`, `staffRole`, `permissions[]`, `branches[]` từ DB trên mỗi request $\rightarrow$ thay đổi dấu check có hiệu lực ngay lập tức.
   - Khi đổi nhóm quyền hoặc khóa tài khoản (`SUSPENDED`) nhân viên, tự động revoke toàn bộ `RefreshSession` của nhân viên đó.
   - Backend bảo vệ endpoint bằng `requirePermission(...)` (`403 FORBIDDEN`). Frontend ẩn menu không có quyền trên Sidebar và hiển thị màn hình *"Không có quyền truy cập"* nếu truy cập thẳng URL.

---

## 2. Ma trận quyền (`PermissionKey`)

| Phân hệ | Xem (`view`) | Tạo / Sửa (`write`) | Xóa / Hủy (`delete`) | Duyệt / Phát hành (`approve`) |
| --- | --- | --- | --- | --- |
| **Tổng quan & Báo cáo** | `analytics.view` | — | — | — |
| **Đơn hàng & Đổi quà** | `orders.view` | `orders.fulfill_reward` | `orders.cancel` | — |
| **Yêu cầu hoàn tiền** | `refunds.view` | — | — | `refunds.review` |
| **Sản phẩm & Danh mục** | `catalog.view` | `catalog.write` | `catalog.delete` | — |
| **Tồn kho** | `inventory.view` | `inventory.adjust` | — | — |
| **Khách hàng & Ví điểm** | `customers.view` | — | — | — |
| **Chính sách Loyalty & Hạng** | `loyalty.view` | `loyalty.write` | — | `loyalty.publish`, `loyalty.tier_reset` |
| **Voucher & Khuyến mãi** | `vouchers.view` | `vouchers.write` | — | — |
| **Nhiệm vụ & Gamification** | `engagement.view` | `engagement.write` | `engagement.delete` | `engagement.toggle` |
| **Storefront & Sự kiện** | `storefront.view` | `storefront.write` | `storefront.delete` | — |
| **Chi nhánh** | `branches.view` | `branches.write` | — | — |
| **Cài đặt cửa hàng** | `settings.view` | `settings.write` | — | — |
| **Tài khoản & Phân quyền** | *(Chỉ OWNER)* | *(Chỉ OWNER)* | *(Chỉ OWNER)* | *(Chỉ OWNER)* |
