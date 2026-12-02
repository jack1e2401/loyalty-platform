# Giao diện Cửa hàng (Storefront)

Trang **Giao diện Cửa hàng** giúp tùy biến màu sắc thương hiệu, banner Hero, bố cục các khối nội dung (sections) và sản phẩm nổi bật hiển thị trên trang Storefront công khai cho khách hàng.

## Sơ đồ luồng

```mermaid
flowchart TD
  A["Chủ cửa hàng / Nhân viên có quyền storefront.write"] --> B["Tải cấu hình Storefront hiện tại"]
  B --> C["Chỉnh màu chủ đạo, Hero, liên kết & thứ tự 6 Sections"]
  C --> D["Chọn danh sách sản phẩm nổi bật"]
  D --> E["Bấm Lưu giao diện"]
  E --> F{"Hộp thoại xác nhận"}
  F -- "Xác nhận" --> G["Lưu cấu hình & Áp dụng ngay cho trang /s/:slug"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-1.6:** Mọi thay đổi giao diện Storefront đều yêu cầu **hộp thoại xác nhận** trước khi lưu.
- **BR-1.6c:** Trang Storefront gồm cố định **6 khối nội dung (Sections)**: `hero`, `featured_products`, `categories`, `upcoming_events`, `store_info`, `footer`. Thứ tự (`order`) phải liên tiếp từ `0` đến `5` không trùng lặp; mỗi khối có thể bật/tắt (`enabled`).
- **BR-1.6d:** Các đường dẫn nút kêu gọi hành động (`heroCtaLink`) và liên kết điều hướng (`allowedLinks`) chỉ chấp nhận đường dẫn nội bộ `/s/<slug>...` hoặc liên kết `https://` an toàn (chặn `javascript:`, `data:`).

## Chi tiết Form nhập liệu

### 1. Thương hiệu & Banner Hero
| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Màu chủ đạo (`primaryColor`) | Không | Mã màu Hex `#RRGGBB` (mặc định `#335e3d`) | Màu nhấn chính cho nút bấm và giao diện Storefront. |
| Tiêu đề Hero (`heroTitle`) | Có (`*`) | Tối đa 120 ký tự | Tiêu đề lớn nổi bật ở đầu trang Storefront. |
| Mô tả Hero (`heroDescription`) | Không | Tối đa 500 ký tự | Đoạn mô tả ngắn bên dưới tiêu đề Hero. |
| Ảnh Hero (`heroImageUrl`) | Không | Đường dẫn ảnh hợp lệ (≤ 2048 ký tự) | Hình ảnh minh họa tại khu vực Hero. |
| Ảnh Banner (`bannerUrl`) | Không | Đường dẫn ảnh hợp lệ (≤ 2048 ký tự) | Ảnh banner phụ của cửa hàng. |
| Chữ nút CTA (`heroCtaText`) | Không | Tối đa 60 ký tự | Nhãn hiển thị trên nút hành động (ví dụ: *Khám phá ngay*). |
| Liên kết nút CTA (`heroCtaLink`) | Không | `/s/<slug>...` hoặc `https://...` | Trang đích khi khách hàng bấm vào nút CTA. |
| Liên kết phụ (`allowedLinks`) | Không | Tối đa 8 mục (`label` ≤ 60 ký tự + `url` an toàn) | Danh sách liên kết nhanh hiển thị trên thanh điều hướng / footer. |

### 2. Bố cục khối nội dung (`sections`) & Sản phẩm nổi bật
| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Danh sách khối (`sections`) | Có (`*`) | Đủ 6 key, `order` từ `0..5` | Bật/tắt (`enabled`), sắp xếp thứ tự (`order`), đặt tiêu đề (`title` ≤ 120) và phụ đề (`subtitle` ≤ 255) cho từng khối. |
| Sản phẩm nổi bật (`featuredProductIds`) | Không | Danh sách ID sản phẩm duy nhất | Chọn các sản phẩm ưu tiên hiển thị ở khối `featured_products`. |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchants/storefront` | `storefront.view` hoặc `storefront.write` | Lấy toàn bộ cấu hình giao diện Storefront của cửa hàng. |
| `PUT` | `/api/merchants/storefront` | `storefront.write` | Lưu cấu hình giao diện Storefront. |
| `GET` | `/api/public/stores/:slug` | Công khai | Lấy thông tin Storefront công khai theo `slug` cửa hàng. |
