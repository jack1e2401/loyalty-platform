# Đăng ký, Đăng nhập & Phiên làm việc

Tài liệu mô tả luồng xác thực cho cả **Thành viên (Member)** và **Chủ cửa hàng / Nhân viên (Merchant Owner & Staff)**.

## Sơ đồ luồng xác thực

```mermaid
flowchart LR
  A["Đăng nhập (Email + Mật khẩu)"] --> S{"Tài khoản ACTIVE?"}
  S -- "Không (SUSPENDED)" --> X["Chặn truy cập (403 ACCOUNT_SUSPENDED)\nTài khoản bạn đã bị khóa.\nVui lòng liên hệ quản trị viên."]
  S -- "Có" --> B["Cấp Access Token + Refresh Cookie"]
  B --> C{"Tải lại trang (F5)?"}
  C -- "Có" --> D["Tự động gọi /api/auth/refresh"]
  D --> E["Đồng bộ lại user, permissions & branches mới nhất"]
  B --> F["Đăng xuất"]
  F --> G["Thu hồi Refresh Token & Xóa phiên"]
```

## Business Rules (BR)

- **BR-1.1:** Hệ thống hỗ trợ đăng ký tự do cho tài khoản **Thành viên** (`MEMBER`). Tài khoản **Nhân viên** (`STAFF`) chỉ do **Chủ cửa hàng (`OWNER`)** tạo trong CMS.
- **BR-1.2:** Khi tài khoản bị khóa (`SUSPENDED`) — áp dụng cho cả **Nhân viên** bị chủ cửa hàng khóa và **Khách hàng** bị đưa vào [Danh sách đen](/loyalty/customers) — backend thu hồi toàn bộ `RefreshSession` hiện có. Tài khoản không thể đăng nhập, làm mới phiên hay tiếp tục gọi API (`403 ACCOUNT_SUSPENDED`) và nhận thông báo: *"Tài khoản bạn đã bị khóa. Vui lòng liên hệ quản trị viên."*
- **BR-1.3:** Khi tải lại trang (**F5**), ứng dụng tự động gọi làm mới phiên để đồng bộ ngay **Nhóm phân quyền (`permissions`)** và **Chi nhánh (`branches`)** mới nhất từ hệ thống mà không cần đăng xuất.
- **BR-1.4:** Khi **Đăng xuất**, hệ thống thu hồi phiên làm mới trên server và xóa cookie xác thực.

## Bảng chú giải trường nhập liệu

| Trường | Bắt buộc | Quy tắc & Ý nghĩa |
| --- | :---: | --- |
| `email` | Có (`*`) | Email đăng nhập hợp lệ, tối đa 191 ký tự, tự động chuẩn hóa chữ thường. |
| `password` | Có (`*`) | Mật khẩu đăng nhập (1–128 ký tự). |

## Danh sách API

| Method | Endpoint | Quyền | Mô tả |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register/member` | Công khai | Đăng ký tài khoản Thành viên mới. |
| `POST` | `/api/auth/login` | Công khai | Đăng nhập, trả về `accessToken`, `user` (kèm `permissions`, `branches`) và đặt Refresh Cookie. |
| `POST` | `/api/auth/refresh` | Cookie | Làm mới `accessToken` và đồng bộ lại thông tin `user` mới nhất. |
| `POST` | `/api/auth/logout` | Cookie | Đăng xuất và thu hồi Refresh Session. |
