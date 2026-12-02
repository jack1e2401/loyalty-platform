# Nhóm phân quyền (RBAC)

Trang **Nhóm phân quyền** cho phép Chủ cửa hàng thiết lập các vai trò (ví dụ: *Quản lý*, *Thu ngân*, *Kế toán / Kiểm kho*) và cấu hình chi tiết quyền hạn theo từng phân hệ chức năng.

## Sơ đồ luồng

```mermaid
flowchart LR
  A["Chủ cửa hàng (OWNER)"] --> B["Xem danh sách Nhóm phân quyền"]
  B --> C["Tạo nhóm quyền tùy chỉnh"]
  B --> D["Chỉnh sửa ma trận quyền của nhóm"]
  B --> E{"Xóa nhóm phân quyền?"}
  E -- "Nhóm mặc định (isSystem = true)" --> F["Chặn xóa (chỉ cho phép sửa quyền)"]
  E -- "Nhóm tùy chỉnh" --> G["Cho phép xóa nếu phù hợp"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-1.9:** Chỉ **Chủ cửa hàng (`OWNER`)** mới có toàn quyền xem, tạo, sửa, xóa Nhóm phân quyền.
- **BR-1.10:** Các nhóm quyền mặc định của hệ thống (`isSystem = true`, như *Quản lý*, *Thu ngân*) **không thể bị xóa**, nhưng có thể chỉnh sửa ma trận quyền bên trong.
- **BR-1.12:** Khi chỉnh sửa ma trận quyền của một nhóm mà chưa lưu, hệ thống sẽ **cảnh báo xác nhận** nếu người dùng chuyển sang nhóm khác hoặc rời trang để tránh mất thay đổi.

## Chi tiết Form nhập liệu

| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Tên nhóm (`name`) | Có (`*`) | Tối đa 100 ký tự, duy nhất trong cửa hàng | Tên vai trò (ví dụ: *Kế toán / Kiểm kho*). |
| Mô tả (`description`) | Không | Tối đa 255 ký tự | Mô tả ngắn phạm vi công việc của nhóm quyền. |
| Ma trận quyền (`permissions`) | Có (`*`) | Danh sách mã quyền theo phân hệ | Tích chọn từng hành động được phép (`Xem`, `Tạo/Sửa`, `Xóa/Hủy`, `Duyệt/Phát hành`). |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchant/rbac/permissions` | `OWNER` | Lấy danh sách toàn bộ mã quyền và cấu trúc ma trận phân hệ (bao gồm `customers.view`, `customers.manage`, ...). |
| `GET` | `/api/merchant/rbac/role-groups` | `OWNER` | Lấy danh sách nhóm phân quyền (kèm số lượng nhân viên đang gán). |
| `POST` | `/api/merchant/rbac/role-groups` | `OWNER` | Tạo nhóm phân quyền mới. |
| `PATCH` | `/api/merchant/rbac/role-groups/:groupId` | `OWNER` | Cập nhật tên, mô tả và ma trận quyền của nhóm. |
| `DELETE` | `/api/merchant/rbac/role-groups/:groupId` | `OWNER` | Xóa nhóm phân quyền tùy chỉnh (`isSystem = false`). |
