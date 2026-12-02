# Quản lý Chi nhánh

Trang **Quản lý Chi nhánh** cho phép cửa hàng tạo mới, chỉnh sửa thông tin và bật/tắt trạng thái hoạt động của các chi nhánh bán hàng vật lý.

## Sơ đồ luồng

```mermaid
flowchart TD
  A["Chủ cửa hàng / Nhân viên có quyền branches.write"] --> B["Mở danh sách Chi nhánh"]
  B --> C["Tạo chi nhánh mới"]
  B --> D["Chỉnh sửa / Bật-tắt trạng thái chi nhánh"]
  C --> E["Nhập Tên, Mã chi nhánh duy nhất, Địa chỉ"]
  E --> F{"Kiểm tra mã code trùng?"}
  F -- "Trùng" --> G["Báo lỗi mã chi nhánh đã tồn tại"]
  F -- "Hợp lệ" --> H["Lưu chi nhánh (mặc định ACTIVE)"]
  D --> I["Cập nhật thông tin hoặc chuyển ACTIVE / INACTIVE"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-1.7:** **Mã chi nhánh (`code`)** là duy nhất trên toàn hệ thống, dùng để định danh chi nhánh khi gán nhân viên, tạo đơn hàng và trao quà.
- **BR-1.8:** Chi nhánh có 2 trạng thái: `ACTIVE` (Đang hoạt động) và `INACTIVE` (Ngưng hoạt động). Trang công khai chỉ trả về các chi nhánh đang `ACTIVE`.

## Chi tiết Form nhập liệu

| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Tên chi nhánh (`name`) | Có (`*`) | Tối đa 100 ký tự | Tên hiển thị của chi nhánh (ví dụ: *Chi nhánh Quận 1*). |
| Mã chi nhánh (`code`) | Có (`*`) | Tối đa 50 ký tự, duy nhất | Mã định danh ngắn gọn (ví dụ: `CN-Q1`). |
| Địa chỉ (`address`) | Có (`*`) | Tối đa 255 ký tự | Địa chỉ thực tế của chi nhánh. |
| Số điện thoại (`phone`) | Không | Tối đa 20 ký tự | Số điện thoại liên hệ riêng tại chi nhánh. |
| Trạng thái (`status`) | Không | `ACTIVE` hoặc `INACTIVE` | Mặc định `ACTIVE` khi tạo mới; có thể chuyển đổi khi cập nhật. |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchants/branches` | `branches.view` hoặc `branches.write` | Lấy danh sách toàn bộ chi nhánh của cửa hàng. |
| `POST` | `/api/merchants/branches` | `branches.write` | Tạo chi nhánh mới. |
| `PATCH` | `/api/merchants/branches/:branchId` | `branches.write` | Cập nhật thông tin hoặc trạng thái hoạt động của chi nhánh. |
| `GET` | `/api/public/branches/:slug/branches` | Công khai | Lấy danh sách chi nhánh đang hoạt động (`ACTIVE`) theo `slug` cửa hàng. |
