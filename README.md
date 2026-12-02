# IncomSG Loyalty Commerce

Hệ thống thương mại điện tử và chăm sóc khách hàng thân thiết (Loyalty Commerce) dành cho mô hình **một cửa hàng trên mỗi installation**. Mỗi installation vận hành độc lập với một cơ sở dữ liệu MySQL riêng, trong đó `Merchant` là cấu hình gốc quản lý toàn bộ storefront, danh mục, đơn hàng, chính sách tích điểm và hoàn tiền.

- **Frontend:** [apps/frontend](apps/frontend) — React, TypeScript, Vite, Tailwind CSS, Radix UI, React Router.
- **Backend:** [apps/backend](apps/backend) — Express, TypeScript, Prisma, MySQL.

---

## 1. Tổng quan phân hệ & Cấu hình (Merchant CMS)

Tài liệu phân hệ được tổ chức theo luồng cấu hình và vận hành thực tế của cửa hàng:

| Phân hệ | Chức năng chính | Module nguồn |
| --- | --- | --- |
| **Cấu hình cửa hàng & Storefront** | Thiết lập thông tin cửa hàng, slug, giao diện storefront và nội dung hiển thị. | `merchants`, `storefront` |
| **Danh mục & Tồn kho** | Quản lý sản phẩm, giá bán, biến thể và số lượng tồn kho theo đơn hàng. | `catalog`, `commerce` |
| **Chính sách Loyalty & Hạng** | Cấu hình quy tắc tích điểm, đổi điểm, hạng thành viên (`Tier`). Mỗi lần publish tạo một phiên bản chính sách bất biến (immutable snapshot). | `loyalty` |
| **Voucher & Khuyến mãi** | Tạo, phát hành và quản lý kho voucher cho thành viên đổi điểm hoặc nhận thưởng. | `loyalty` |
| **Thử thách & Gamification** | Thiết lập thử thách theo mốc (milestones), giới hạn phần thưởng và theo dõi tiến độ thành viên. | `challenges`, `gamification`, `engagement` |
| **Sự kiện** | Tạo và quản lý các sự kiện tương tác của cửa hàng trên storefront. | `events`, `merchants` |
| **Đơn hàng & Thanh toán** | Tiếp nhận đơn hàng và xử lý thanh toán qua Mock flow do backend xác nhận nguyên tử (atomic). | `orders`, `commerce` |
| **Hoàn tiền (Refund)** | Merchant duyệt yêu cầu hoàn tiền; hệ thống cập nhật tổng hợp đơn hàng, hoàn/trừ điểm và thu hồi voucher tương ứng (không chuyển tiền thật). | `refunds`, `commerce` |
| **Khách hàng & Báo cáo** | Tra cứu danh sách thành viên, lịch sử giao dịch/sổ cái điểm (`Ledger`) và báo cáo doanh thu. | `customers`, `analytics`, `reporting` |

---

## 2. Trải nghiệm Thành viên (Member)

- **Đăng ký & Đăng nhập (`auth`):** Thành viên tự đăng ký tài khoản trên ứng dụng; tài khoản gắn với installation hiện tại.
- **Mua sắm & Thanh toán (`storefront`, `orders`):** Duyệt sản phẩm công khai, đặt hàng, áp dụng voucher/điểm và thanh toán qua Mock flow.
- **Ví điểm & Quyền lợi (`member`, `challenges`, `gamification`):** Theo dõi số dư điểm, hạng thành viên, lịch sử biến động điểm, kho voucher cá nhân và tiến độ thử thách.

---

## 3. Thành phần hỗ trợ UI/UX

Giao diện được thiết kế theo nguyên tắc tối giản, rõ ràng và an toàn dữ liệu:

- **Xác nhận thao tác ghi dữ liệu (`ConfirmActionDialog`):** Mọi hành động tạo, cập nhật, xóa hoặc publish dữ liệu quan trọng đều hiển thị hộp thoại xác nhận nêu rõ đối tượng và tác động trước khi gọi API ([ConfirmActionDialog.tsx](apps/frontend/src/components/ui/ConfirmActionDialog.tsx)).
- **Điều hướng phân cấp (`Breadcrumbs`):** Hỗ trợ định vị vị trí trang hiện tại trong Merchant CMS và Storefront ([Breadcrumbs.tsx](apps/frontend/src/components/ui/Breadcrumbs.tsx)).
- **Soạn thảo & Hiển thị nội dung (`RichTextEditor`, `RichTextContent`):** Hỗ trợ nhập và render nội dung mô tả sản phẩm, sự kiện, chính sách ([RichTextEditor.tsx](apps/frontend/src/components/ui/RichTextEditor.tsx), [RichTextContent.tsx](apps/frontend/src/components/ui/RichTextContent.tsx)).
- **Minh họa & Chuyển động (`LoyaltyIllustration`, `LoyaltyFormula`, `EditorialArtPanel`):**
  - Sử dụng Rive animation trong trải nghiệm **Member** với static fallback và tôn trọng thiết lập `prefers-reduced-motion`.
  - Màn hình Public và Merchant giữ giao diện tĩnh, gọn gàng.
- **Phản hồi trạng thái chuẩn mực:** Hiển thị đầy đủ các trạng thái `loading`, `empty`, `error`, `pending` và `success` dựa trên phản hồi thực tế từ backend; không dùng dữ liệu giả hay mock adapter trong luồng sản phẩm.

---

## 4. Cài đặt & Chạy Local

Yêu cầu **Node.js >= 22.12** và một cơ sở dữ liệu **MySQL** riêng cho installation.

### Bước 1: Cài đặt dependencies & Cấu hình môi trường

Từ thư mục gốc của repository:

```sh
npm ci
```

- Tạo `apps/backend/.env` từ `apps/backend/.env.example`, cấu hình `DATABASE_URL` và thông tin khởi tạo merchant owner. Xem chi tiết tại [Hướng dẫn Backend](docs/backend/README.md).
- Tạo `apps/frontend/.env` từ `apps/frontend/.env.example`, cấu hình `VITE_API_BASE_URL` trỏ tới API backend. Xem chi tiết tại [Hướng dẫn Frontend](docs/frontend/README.md).

### Bước 2: Khởi tạo Database & Chạy ứng dụng

```sh
# Chạy migration và seed dữ liệu khởi tạo (từ thư mục gốc)
npm run seed

# Khởi chạy đồng thời backend & frontend
npm run dev
```

Hoặc chạy riêng từng dịch vụ ở hai terminal:

```sh
npm run dev:backend
npm run dev:frontend
```

Mặc định Frontend chạy tại `http://localhost:5173` và Backend API tại `http://localhost:3000`.

---

## 5. Kiểm thử & Chất lượng mã nguồn

| Lệnh tại thư mục gốc | Phạm vi kiểm tra |
| --- | --- |
| `npm test` | Chạy toàn bộ unit test của Backend và Frontend |
| `npm run test:frontend` | Unit test Frontend (Vitest) tại `tests/frontend/unit` |
| `npm run test:backend` | Unit test Backend (Node test) tại `tests/backend/unit` |
| `npm run test:db` | Integration test Backend với MySQL test (`tests/backend/integration`) |
| `npm run test:e2e` | E2E test bằng Playwright tại `tests/frontend/e2e` |
| `npm run typecheck` | Kiểm tra kiểu TypeScript cho cả hai workspace |
| `npm run build` | Build production cho cả hai workspace |

> **Lưu ý:** Để chạy Playwright E2E, cần cài trình duyệt trước bằng `npx playwright install chromium`. Các bộ E2E chuyên biệt (`test:e2e:m2`, `test:e2e:commerce`, `test:e2e:ux`) nằm trong `apps/frontend/package.json`.

---

## 6. Tài liệu liên quan

- [AGENTS.md](AGENTS.md) — Quy ước phát triển, kiến trúc và nguyên tắc toàn vẹn dữ liệu loyalty/commerce.
- [docs/backend/README.md](docs/backend/README.md) — Chi tiết cài đặt Backend, Prisma migration và các module API.
- [docs/frontend/README.md](docs/frontend/README.md) — Chi tiết cài đặt Frontend và cấu trúc nguồn.
- [docs/superpowers](docs/superpowers) — Lưu trữ các bản thiết kế (specs) và kế hoạch triển khai (plans).
