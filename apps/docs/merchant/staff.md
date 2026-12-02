# Tài khoản Nhân viên

Trang **Tài khoản Nhân viên** giúp Chủ cửa hàng tạo tài khoản cho nhân viên, phân bổ **Nhóm phân quyền**, giới hạn **Chi nhánh phụ trách**, đặt lại mật khẩu hoặc tạm khóa tài khoản khi cần.

## Sơ đồ luồng

```mermaid
flowchart TD
  A["Chủ cửa hàng (OWNER)"] --> B["Mở danh sách Nhân viên"]
  B --> C["Tạo tài khoản nhân viên mới"]
  C --> D["Nhập Email, Mật khẩu, Nhóm quyền & Chi nhánh"]
  B --> E["Cập nhật Nhóm quyền / Chi nhánh / Trạng thái"]
  B --> F["Đặt lại mật khẩu (Reset Password)"]
  E --> G{"Tài khoản đang thao tác là OWNER?"}
  G -- "Có" --> H["Chặn tự tạm khóa chính mình"]
  G -- "Không" --> I["Lưu trạng thái ACTIVE / SUSPENDED"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-1.9:** Chỉ **Chủ cửa hàng (`OWNER`)** mới có quyền tạo và quản lý tài khoản nhân viên.
- **BR-1.11:** Chủ cửa hàng **không thể tự khóa (`SUSPENDED`)** tài khoản của chính mình.
- **BR-1.13:** Nhân viên sau khi đăng nhập chỉ thấy và thao tác được các dữ liệu thuộc **chi nhánh được gán (`branchIds`)** và các chức năng thuộc **nhóm quyền (`staffRoleGroupId`)** của mình.
- **BR-1.14:** Khi bấm F5 hoặc làm mới phiên, frontend tự đồng bộ lại danh sách quyền mới nhất của nhân viên từ backend.
- **BR-1.15:** Khi tài khoản bị chuyển sang **`SUSPENDED`**, backend thu hồi toàn bộ `RefreshSession` ngay lập tức; tài khoản không thể đăng nhập mới, làm mới phiên hay tiếp tục gọi API (`403 ACCOUNT_SUSPENDED`).

## Chi tiết Form nhập liệu

### 1. Form Tạo / Sửa Nhân viên
| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Email (`email`) | Có (`*`) | Định dạng Email hợp lệ, duy nhất | Tên đăng nhập của nhân viên vào hệ thống CMS. |
| Mật khẩu (`password`) | Có (`*` khi tạo mới) | Tối thiểu theo quy chuẩn bảo mật | Mật khẩu khởi tạo ban đầu cho tài khoản nhân viên. |
| Nhóm phân quyền (`staffRoleGroupId`) | Không | Chọn từ danh sách Nhóm phân quyền | Xác định nhân viên được phép dùng những tính năng nào. |
| Chi nhánh phụ trách (`branchIds`) | Không | Chọn một hoặc nhiều chi nhánh | Giới hạn phạm vi chi nhánh mà nhân viên được phép thao tác. |
| Trạng thái (`accountStatus`) | Không | `ACTIVE` hoặc `SUSPENDED` | `ACTIVE` cho phép đăng nhập; `SUSPENDED` tạm khóa truy cập. |

### 2. Form Đặt lại mật khẩu
| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Mật khẩu mới (`newPassword`) | Có (`*`) | Mật khẩu mới hợp lệ | Thay thế mật khẩu hiện tại của nhân viên. |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchant/rbac/staff` | `OWNER` | Lấy danh sách tài khoản nhân viên kèm nhóm quyền và chi nhánh phụ trách. |
| `POST` | `/api/merchant/rbac/staff` | `OWNER` | Tạo tài khoản nhân viên mới. |
| `PATCH` | `/api/merchant/rbac/staff/:staffId` | `OWNER` | Cập nhật nhóm quyền, chi nhánh phụ trách hoặc trạng thái tài khoản. |
| `POST` | `/api/merchant/rbac/staff/:staffId/reset-password` | `OWNER` | Đặt lại mật khẩu mới cho tài khoản nhân viên. |
