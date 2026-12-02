# Danh sách, Hồ sơ Khách hàng & Danh sách đen

Phân hệ **Khách hàng** giúp cửa hàng theo dõi danh sách thành viên đã tham gia (`MerchantMembership`), tra cứu hồ sơ 360° (điểm tích lũy, nợ điểm, hạng thành viên, lịch sử đơn hàng, voucher) và kiểm soát truy cập thông qua **Danh sách đen** (`ACTIVE` ↔ `SUSPENDED`).

## Sơ đồ luồng

```mermaid
flowchart TD
  A["Quản lý / Nhân viên có quyền"] --> B["Danh sách khách hàng (/merchant/customers)"]
  B --> C["Xem chi tiết khách hàng (/merchant/customers/:memberId)"]
  B --> D["Mở Danh sách đen (/merchant/customers/blacklist)"]
  B --> E{"Có quyền customers.manage?"}
  C --> E
  D --> E
  E -- "Không (chỉ có customers.view)" --> F["Chỉ xem danh sách & trạng thái"]
  E -- "Có" --> G["Mở modal xác nhận Khóa / Mở khóa"]
  G --> H["PATCH /api/merchant/customers/:memberId/status"]
  H --> I{"Trạng thái mới = SUSPENDED?"}
  I -- "Có" --> J["Thu hồi toàn bộ RefreshSession & chặn truy cập (403)"]
  I -- "Không (ACTIVE)" --> K["Khôi phục quyền đăng nhập & mua hàng"]
```

## Quy tắc nghiệp vụ (Business Rules)

- **BR-4.1 (Phân quyền tách bạch Xem và Khóa):**
  - Quyền `customers.view`: Cho phép xem danh sách khách hàng, chi tiết hồ sơ 360°, xuất CSV và xem trang Danh sách đen.
  - Quyền `customers.manage`: Cho phép thao tác **Khóa (`SUSPENDED`)** và **Mở khóa (`ACTIVE`)** tài khoản khách hàng. Chủ cửa hàng (`OWNER`) mặc định có toàn quyền.
- **BR-4.2 (Hai trạng thái tài khoản khách hàng):** Luồng quản lý khách hàng chỉ sử dụng 2 trạng thái: `ACTIVE` (Hoạt động) và `SUSPENDED` (Đã khóa).
- **BR-4.3 (Phạm vi áp dụng chặt chẽ):** Chỉ cho phép cập nhật trạng thái đối với tài khoản có `role = "MEMBER"` đã có `MerchantMembership` tại cửa hàng; không cho phép thao tác lên tài khoản `MERCHANT` hoặc thành viên không thuộc cửa hàng.
- **BR-4.4 (Hiệu lực khóa tức thì):** Khi chuyển tài khoản sang `SUSPENDED`, backend thu hồi toàn bộ `RefreshSession` đang tồn tại của khách hàng đó (`revokeUserRefreshSessions`). Mọi lần đăng nhập mới, làm mới phiên hoặc request kèm `accessToken` cũ đều bị chặn ở middleware xác thực với mã `403 ACCOUNT_SUSPENDED` và thông báo: *"Tài khoản bạn đã bị khóa. Vui lòng liên hệ quản trị viên."*
- **BR-4.5 (Xác nhận trước khi ghi):** Mọi thao tác **Khóa** hoặc **Mở khóa** từ *Danh sách khách hàng*, *Chi tiết khách hàng* hoặc *Danh sách đen* đều phải xác nhận qua modal in-app trước khi gửi request.

## Chi tiết Bộ lọc & Tham số

### 1. Bộ lọc Danh sách khách hàng & Danh sách đen
| Tham số | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Từ khóa (`q`) | Không | Chuỗi tối đa 191 ký tự | Tìm kiếm theo tên, email hoặc số điện thoại khách hàng. |
| Hạng (`tier`) | Không | `UNRANKED` hoặc mã hạng hợp lệ | Lọc theo hạng thành viên hiện tại. |
| Trạng thái mua (`purchaseStatus`) | Không | `all`, `buyers`, `non_buyers` | Lọc khách đã từng thanh toán đơn hoặc chưa phát sinh đơn. |
| Trạng thái tài khoản (`accountStatus`) | Không | `ACTIVE` hoặc `SUSPENDED` | Trang *Danh sách đen* cố định lọc `accountStatus=SUSPENDED`; modal thêm vào danh sách đen lọc `accountStatus=ACTIVE`. |
| Sắp xếp (`sortBy`, `sortOrder`) | Không | `joinedAt`, `availablePoints`, `netSpendVnd`, `paidOrderCount`, `lastPurchaseAt` (`asc`/`desc`) | Thứ tự hiển thị danh sách. |
| Phân trang (`page`, `limit`) | Không | `page` 1..1.000.000; `limit` 1..100 (mặc định 20) | Phân trang danh sách. |

### 2. Body Cập nhật trạng thái tài khoản
| Trường | Bắt buộc | Giới hạn / Định dạng | Ý nghĩa |
| --- | :---: | --- | --- |
| Trạng thái mới (`accountStatus`) | Có (`*`) | Chỉ nhận `"ACTIVE"` hoặc `"SUSPENDED"` | Trạng thái đích sau khi xác nhận khóa hoặc mở khóa. |

## Danh sách API

| Method | Endpoint | Quyền yêu cầu | Mô tả |
| --- | --- | --- | --- |
| `GET` | `/api/merchant/customers` | `customers.view` hoặc `customers.manage` | Lấy danh sách khách hàng (hoặc danh sách đen khi truyền `accountStatus=SUSPENDED`). |
| `GET` | `/api/merchant/customers?format=csv` | `customers.view` hoặc `customers.manage` | Xuất danh sách khách hàng ra file CSV UTF-8. |
| `GET` | `/api/merchant/customers/:memberId` | `customers.view` hoặc `customers.manage` | Xem hồ sơ 360°, ví điểm, lịch sử điểm, voucher và đơn hàng của khách. |
| `PATCH` | `/api/merchant/customers/:memberId/status` | `customers.manage` | Khóa (`SUSPENDED`) hoặc mở khóa (`ACTIVE`) tài khoản khách hàng. |
