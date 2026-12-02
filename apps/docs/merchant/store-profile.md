# Thông tin Cửa hàng

Trang **Thông tin Cửa hàng** cho phép Chủ cửa hàng hoặc nhân viên được cấp quyền quản trị cập nhật hồ sơ cơ bản, thông tin liên hệ, hình ảnh đại diện và lịch mở cửa hiển thị cho khách hàng.

## Sơ đồ luồng

```mermaid
flowchart TD
  A["Chủ cửa hàng / Nhân viên có quyền"] --> B["Mở trang Thông tin Cửa hàng"]
  B --> C["Chỉnh sửa tên, liên hệ, ảnh hoặc giờ mở cửa"]
  C --> D["Bấm Lưu thay đổi"]
  D --> E{"Hộp thoại xác nhận"}
  E -- "Hủy" --> F["Giữ nguyên dữ liệu cũ"]
  E -- "Xác nhận" --> G["Gọi API cập nhật hồ sơ"]
  G --> H["Hiển thị thông tin mới trên Storefront"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-1.5:** Mỗi hệ thống chỉ vận hành **1 Cửa hàng (Merchant)** duy nhất.
- **BR-1.6:** Mọi thao tác cập nhật thông tin cửa hàng đều phải hiển thị **hộp thoại xác nhận** trước khi gửi yêu cầu lưu xuống hệ thống.
- **BR-1.6a:** Tất cả trường văn bản đều tự động kiểm tra và từ chối chứa thẻ HTML hoặc mã `<script>` để đảm bảo an toàn hiển thị.
- **BR-1.6b:** Giờ mở cửa (`openingHours`) bắt buộc cấu hình đủ **7 ngày trong tuần** (`1` = Thứ 2 đến `7` = Chủ nhật). Nếu ngày nào đánh dấu đóng cửa (`closed = true`), hệ thống tự bỏ qua khung giờ mở/đóng của ngày đó.

## Chi tiết Form nhập liệu

| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Tên cửa hàng (`name`) | Có (`*`) | Tối đa 191 ký tự | Tên hiển thị chính thức của cửa hàng trên hệ thống và Storefront. |
| Logo (`logoUrl`) | Không | Đường dẫn `/images/...`, `/uploads/...` hoặc URL `http(s)` (≤ 2048 ký tự) | Ảnh logo đại diện của cửa hàng. |
| Ảnh cửa hàng (`storeImageUrl`) | Không | Đường dẫn ảnh hợp lệ (≤ 2048 ký tự) | Ảnh không gian/mặt tiền cửa hàng. |
| Mô tả chân trang (`footerDescription`) | Không | Tối đa 500 ký tự | Đoạn giới thiệu ngắn hiển thị ở phần chân trang (Footer). |
| Email liên hệ (`contactEmail`) | Không | Định dạng Email hợp lệ (≤ 191 ký tự) | Email tiếp nhận phản hồi từ khách hàng. |
| Số điện thoại (`contactPhone`) | Không | Tối đa 40 ký tự | Hotline hỗ trợ khách hàng của cửa hàng. |
| Địa chỉ (`address`) | Không | Tối đa 255 ký tự | Địa chỉ trụ sở/cửa hàng chính. |
| Lịch mở cửa (`openingHours`) | Không | Mảng đúng 7 ngày (`day: 1..7`), giờ định dạng `HH:mm` | Thời gian mở cửa / đóng cửa từng ngày hoặc đánh dấu nghỉ (`closed`). |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchants/me` | `MERCHANT` | Lấy thông tin tài khoản và cửa hàng hiện tại đang đăng nhập. |
| `GET` | `/api/merchants/overview` | `MERCHANT` | Lấy số liệu tổng quan nhanh của cửa hàng. |
| `GET` | `/api/merchants/storefront/profile` | `settings.view`, `settings.write` hoặc `storefront.view` | Lấy thông tin hồ sơ cửa hàng. |
| `PUT` | `/api/merchants/storefront/profile` | `settings.write` hoặc `storefront.write` | Cập nhật thông tin hồ sơ cửa hàng. |
