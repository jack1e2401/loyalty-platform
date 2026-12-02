# Chốt Cấu trúc Sidebar & Quy chuẩn Tài liệu VitePress (`apps/docs`)

- **Ngày chốt:** 2026-12-02
- **Mục tiêu:** Mỗi trang tài liệu tập trung vào **đúng 1 nghiệp vụ**, bám sát **100% codebase thực tế** (backend routes + frontend pages + database/BR).

## 1. Cấu trúc Sidebar chuẩn (`apps/docs/.vitepress/sidebar.ts`)

```text
📁 Bắt đầu & Nền tảng (getting-started/)
├── Tổng quan hệ thống                  -> /getting-started/overview
├── Cài đặt & Chạy Local                -> /getting-started/setup
└── Xác thực & Phiên đăng nhập          -> /getting-started/auth-and-session

📁 Cửa hàng & Nhân sự (merchant/)
├── Thông tin Cửa hàng                  -> /merchant/store-profile
├── Giao diện Cửa hàng (Storefront)     -> /merchant/storefront-appearance
├── Quản lý Chi nhánh                   -> /merchant/branches
├── Nhóm phân quyền (RBAC)              -> /merchant/role-groups
└── Tài khoản Nhân viên                 -> /merchant/staff

📁 Sản phẩm & Kho hàng (commerce/)
├── Danh mục Sản phẩm                   -> /commerce/categories
├── Quản lý Sản phẩm                    -> /commerce/products
├── Điều chỉnh Tồn kho                  -> /commerce/inventory-adjust
└── Lịch sử biến động kho               -> /commerce/inventory-history

📁 Đơn hàng & Hoàn tiền (orders/)
├── Đơn hàng & Thanh toán               -> /orders/order-lifecycle
└── Hoàn tiền & Thu hồi điểm            -> /orders/refunds-and-requests

📁 Khách hàng & Loyalty (loyalty/)
├── Chính sách Tích & Đổi điểm          -> /loyalty/program-policy
├── Hạng thành viên theo mùa            -> /loyalty/seasonal-tiers
├── Danh sách & Hồ sơ Khách hàng        -> /loyalty/customers
└── Báo cáo & Thống kê                  -> /loyalty/analytics

📁 Khuyến mãi & Gắn kết (engagement/)
├── Voucher & Đổi ưu đãi                -> /engagement/vouchers
├── Thử thách (Challenges)              -> /engagement/challenges
├── Sự kiện (Events)                    -> /engagement/events
├── Quà tặng đổi điểm (Gamification)    -> /engagement/gamification-rewards
└── Hàng đợi trao quà                   -> /engagement/reward-queue

📁 Trải nghiệm Thành viên (storefront/)
└── Hướng dẫn Mua sắm & Tích điểm       -> /storefront/member-guide

📁 Kỹ thuật & API (api/)
└── Tổng quan API & Swagger UI          -> /api/overview
```

## 2. Quy chuẩn nội dung bắt buộc cho mỗi trang nghiệp vụ

1. **Mục đích & Phạm vi nghiệp vụ** (ngôn ngữ nghiệp vụ dễ hiểu, hạn chế jargon kỹ thuật).
2. **Sơ đồ luồng xử lý (Mermaid)** (`flowchart` / `sequenceDiagram` đã bật qua `vitepress-plugin-mermaid`).
3. **Quy tắc nghiệp vụ (Business Rules — `BR-*`)**: Trace trực tiếp từ logic service/controller/schema thực tế (ví dụ: điều kiện chặn, isolation, idempotency, versioning, phân quyền).
4. **Chi tiết Giao diện & Form nhập liệu**:
   - Bảng mô tả từng trường: `Tên trường | Bắt buộc (*) | Kiểu / Giới hạn | Ý nghĩa & Quy tắc`.
5. **Danh sách API liên quan**:
   - Bảng đầy đủ: `Method | Endpoint | Quyền / Role | Mô tả ngắn` (không bỏ sót route nào trong module).

## 3. Lộ trình triển khai tiếp theo

1. Tách các trang Luồng 1 (`store-profile`, `storefront-appearance`, `branches`, `role-groups`, `staff`) và cập nhật `sidebar.ts` (kèm placeholder/link hợp lệ để `docs:build` xanh).
2. Trace codebase & viết chi tiết từng luồng theo thứ tự:
   - **Luồng 2:** Sản phẩm & Kho hàng (`commerce/`)
   - **Luồng 3:** Đơn hàng & Hoàn tiền (`orders/`)
   - **Luồng 4:** Khách hàng & Loyalty (`loyalty/`)
   - **Luồng 5:** Khuyến mãi & Gắn kết (`engagement/`)
   - **Luồng 6:** Trải nghiệm Thành viên (`storefront/`)
3. Tích hợp **Swagger UI (`/api-docs`)** với OpenAPI 3.0 tách theo module trên Backend (`auth`, `merchants/rbac`, `commerce`, `loyalty`, `engagement`, `reporting`) và gắn link từ `apps/docs/api/overview.md`.
