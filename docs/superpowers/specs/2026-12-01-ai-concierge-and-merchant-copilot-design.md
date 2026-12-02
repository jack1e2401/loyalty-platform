# Design Spec: Hệ thống Trợ lý AI (Trợ lý Thành viên & Trợ lý Vận hành)

> **Ngày lập:** 2026-12-01  
> **Trạng thái:** Đã chốt định hướng kiến trúc (chưa triển khai code)  
> **Stack công nghệ:** `vercel/ai` (`ai`, `zod`, provider adapters) ở Backend Express 5 + `@ai-sdk/react` (`useChat`) + `ConfirmActionDialog` ở Frontend React 19  
> **Ngoài phạm vi giai đoạn này:** SMTP/Email xác nhận, Zalo OA Webhook / ZNS, Thanh toán cổng ngoài, Vận chuyển bên thứ 3.

---

## 1. Mục tiêu & Nguyên tắc thiết kế

1. **Cấu hình động trong Merchant CMS:** Chủ cửa hàng tự cấu hình AI provider, model, API key, lời chào, quick prompts và hạn mức sử dụng ngay trong giao diện **Cấu hình hệ thống** (`/merchant/settings/ai`), không phụ thuộc cứng vào `.env`.
2. **Phân tách 2 Trợ lý theo Role (RBAC cứng ở Server):**
   - **Trợ lý Thành viên** (trên Storefront `/s/:slug`): Hỗ trợ khách hàng tra cứu sản phẩm, ưu đãi, ví điểm, hạng, đơn hàng và đề xuất thao tác đổi quà/chơi game qua xác nhận.
   - **Trợ lý Vận hành** (trong Merchant CMS `/merchant`): Hỗ trợ chủ cửa hàng/quản lý phân tích doanh thu, đơn hàng/hoàn tiền, tệp khách hàng/sổ cái, hiệu quả chiến dịch và tạo bản nháp cấu hình (sau khi có RBAC & Chi nhánh sẽ giới hạn phạm vi dữ liệu theo `StaffRole` và `BranchAssignment`).
3. **Chống Prompt Injection & Cô lập dữ liệu:** Mọi tool trên server lấy `merchantId` và `memberId` trực tiếp từ JWT session đã xác thực — LLM không bao giờ được phép truyền hoặc ghi đè danh tính người dùng.
4. **Kiểm soát điều kiện dùng & Giới hạn cho Member:** Quy định rõ khi nào Member/Guest được phép dùng và **chặn cứng (`429`)** ở backend khi vượt hạn mức lượt hỏi/ngày.
5. **Execute Tools tái sử dụng cao + Citation đối chiếu:** Các tool đọc dữ liệu được tham số hóa linh hoạt để phục vụ nhiều dạng câu hỏi và luôn trả kèm mảng `citations` có cấu trúc từ DB để người dùng bấm xem lại bản ghi gốc.
6. **Human-in-the-Loop (HITL) an toàn dữ liệu:** Mọi thao tác tạo/sửa/đổi điểm/hủy đều dùng cơ chế đề xuất (`propose_*`) và bắt buộc đi qua `ConfirmActionDialog` trước khi gọi API ghi.

---

## 2. Cấu hình động trong Merchant Settings (`MerchantAiConfig`)

### 2.1. Dữ liệu cấu hình (Prisma Model đề xuất)

- **`MerchantAiConfig`** (`merchantId` unique):
  - `enabled` (`Boolean`, mặc định `false`) — Công tắc tổng.
  - `memberEnabled` (`Boolean`, mặc định `true`) — Bật trợ lý cho Storefront.
  - `merchantEnabled` (`Boolean`, mặc định `true`) — Bật Copilot trong CMS.
  - `provider` (`Enum: GOOGLE | OPENAI | ANTHROPIC | OPENAI_COMPATIBLE`).
  - `model` (`String`, ví dụ: `gemini-2.5-flash`, `gpt-4o-mini`).
  - `encryptedApiKey` (`Text`, nullable) — Mã hóa `AES-256-GCM` bằng khóa dẫn xuất từ `AI_CREDENTIALS_SECRET` (hoặc HKDF từ `JWT_SECRET`).
  - `baseUrl` (`String`, nullable) — Dùng khi chọn `OPENAI_COMPATIBLE`.
  - `assistantName` (`String`), `welcomeMessage` (`Text`), `quickPrompts` (`Json` — danh sách gợi ý nhanh).
  - `memberRequireAuth` (`Boolean`, mặc định `true`) — Nếu `true`, chỉ Member đã đăng nhập mới được chat; nếu `false`, Guest được hỏi thông tin công khai với bộ tool giới hạn.
  - `memberDailyLimit` (`Int`, mặc định `20`) — Số lượt hỏi tối đa mỗi Member / ngày (theo múi giờ VN).
  - `guestDailyLimit` (`Int`, mặc định `5`) — Số lượt hỏi tối đa mỗi IP / ngày (khi `memberRequireAuth = false`).
- **`AiDailyUsage`** (`merchantId`, `actorKey`, `dateKey`, `usedCount` với `@@unique([merchantId, actorKey, dateKey])`):
  - Dùng để đếm và chặn cứng atomic khi vượt hạn mức.

### 2.2. Quy tắc bảo mật & Giao diện Settings

- API `GET /api/merchant/ai/config` **không bao giờ trả raw API key** về Frontend; chỉ trả `hasApiKey: boolean` và `apiKeyMasked` (ví dụ `AIza••••9xQ`).
- Bổ sung card **"Trợ lý AI"** trong `MerchantSettingsGrid` (`/merchant/settings`) dẫn tới trang cấu hình sử dụng Ant Design + `ConfirmActionDialog` khi lưu thay đổi hoặc xoay API key.
- Hỗ trợ nút **"Kiểm tra kết nối"** (`POST /api/merchant/ai/test`) gửi 1 prompt kiểm tra ngắn với cấu hình đang nhập trước khi lưu.

---

## 3. Quy định điều kiện dùng & Chặn giới hạn (Member)

| Trạng thái người dùng | Quyền truy cập | Giới hạn & Hành vi chặn |
| --- | --- | --- |
| **Chưa cấu hình AI / Tắt `memberEnabled`** | Ẩn nút mở chat trên Storefront | API trả `403 AI_DISABLED`. |
| **Guest (`memberRequireAuth = true`)** | Hiện trạng thái nhắc đăng nhập (kèm nút `/login`) | API trả `401 AUTH_REQUIRED`. |
| **Guest (`memberRequireAuth = false`)** | Chỉ mở 3 tool công khai: Catalog, Public Promotions, Store Policy | Vượt `guestDailyLimit` trả `429 AI_QUOTA_EXCEEDED`. Hỏi điểm/đơn hàng $\rightarrow$ trả hướng dẫn đăng nhập. |
| **Member (`ACTIVE`)** | Mở toàn bộ 5 Read Tools + Action Proposal Tools | Vượt `memberDailyLimit` trả `429 AI_QUOTA_EXCEEDED`; tài khoản `SUSPENDED`/`BANNED` bị chặn `403`. |

Frontend hiển thị rõ số lượt còn lại trong ngày (ví dụ `Còn 14/20 lượt hôm nay`) và khóa ô nhập kèm thông báo thời điểm reset (`00:00` ngày hôm sau) khi nhận mã `429`.

---

## 4. Kiến trúc Execute Tools đa năng & Cơ chế Citation

### 4.1. Chuẩn đầu ra bắt buộc của Execute Tool

Mọi backend tool (`execute`) trả về cùng một cấu trúc để LLM đọc dữ liệu và UI render nguồn đối chiếu đáng tin cậy:

```ts
export interface AiCitation {
  id: string;
  kind:
    | "product"
    | "order"
    | "voucher"
    | "challenge"
    | "gamification"
    | "event"
    | "customer"
    | "policy"
    | "analytics";
  label: string;
  subtitle?: string;
  route: string; // Link nội bộ để người dùng bấm xem xét lại bản ghi gốc
}

export interface AiToolResult<T = unknown> {
  summary: string;
  data: T;
  citations: AiCitation[];
  meta?: {
    totalMatched?: number;
    truncated?: boolean;
  };
}
```

> **Nguyên tắc chống bịa link:** Frontend render **Citation Chips / Evidence List** trực tiếp từ `tool-result.citations` do backend sinh ra, không tin vào URL tự do trong markdown của LLM.

---

### 4.2. Bộ Tools cho Trợ lý Thành viên

#### A. 5 Execute Tools (Read-only, tham số hóa linh hoạt)

1. **`query_store_catalog`**
   - *Tham số:* `query?`, `categorySlug?`, `minPrice?`, `maxPrice?`, `inStockOnly?`, `featuredOnly?`, `sortBy?` (`price_asc | price_desc | newest`), `limit?`.
   - *Tái sử dụng:* Hỏi tìm sản phẩm, lọc theo giá/danh mục, kiểm tra còn hàng không, gợi ý món bán chạy.
   - *Citation:* Trỏ tới `/s/:slug/products/:productId`.
2. **`query_store_promotions`**
   - *Tham số:* `scope?` (`all | vouchers | challenges | gamification | events`), `onlyAffordable?`, `onlyActive?`, `limit?`.
   - *Tái sử dụng:* Hỏi voucher nào đổi được ngay, nhiệm vụ đang chạy, mini-game còn bao nhiêu lượt quay, sự kiện sắp diễn ra.
   - *Citation:* Trỏ tới `/s/:slug/vouchers`, `/s/:slug/challenges/:id`, `/s/:slug/events/:eventSlug`.
3. **`get_member_loyalty_snapshot`** (yêu cầu `MEMBER`)
   - *Tham số:* `includeOwnedVouchers?`, `recentTransactionsLimit?`.
   - *Tái sử dụng:* Hỏi số dư điểm, điểm nợ (`pointDebt`), hạng hiện tại, còn thiếu bao nhiêu điểm/chi tiêu để lên hạng, lịch sử cộng/trừ điểm gần đây, voucher đã đổi.
   - *Citation:* Trỏ tới `/s/:slug/wallet`, `/s/:slug/vouchers`.
4. **`query_member_orders`** (yêu cầu `MEMBER`)
   - *Tham số:* `orderCode?`, `status?`, `includeRefundInfo?`, `limit?`.
   - *Tái sử dụng:* Kiểm tra đơn gần nhất, tra cứu một mã đơn cụ thể, kiểm tra trạng thái yêu cầu hoàn tiền, xem đơn đã tích bao nhiêu điểm.
   - *Citation:* Trỏ tới `/s/:slug/orders/:orderId`.
5. **`get_store_policy_and_info`**
   - *Tham số:* `topic?` (`all | store_info | loyalty_rules | tiers`).
   - *Tái sử dụng:* Hỏi địa chỉ/giờ mở cửa, tỷ lệ tích điểm/quy đổi, quy tắc làm tròn điểm, điều kiện giữ/tụt hạng từ phiên bản `LoyaltyPolicyVersion` đang publish.
   - *Citation:* Trỏ tới `/s/:slug/profile` hoặc `/s/:slug/wallet`.

#### B. HITL Action Proposal Tool (Client Confirmation)

6. **`propose_member_action`** (không tự execute ghi DB trên server)
   - *Loại hỗ trợ:* `REDEEM_VOUCHER` | `EXCHANGE_GAME_TURNS` | `DAILY_CHECKIN` | `ADD_TO_CART`.
   - *Luồng:* LLM gọi tool với đầy đủ thông số hiển thị (tên quà/sản phẩm, số điểm bị trừ hoặc số lượng). Frontend render thẻ Action Card trong chat; khi Member bấm **"Xem & Xác nhận"**, mở `ConfirmActionDialog` trước khi gọi API thật và báo kết quả lại cho `useChat` (`addToolOutput`).

---

### 4.3. Bộ Tools cho Trợ lý Vận hành (`/merchant`)

#### A. 5 Execute Tools (Read-only, phục vụ phân tích & rà soát vận hành)

1. **`analyze_commerce_performance`**
   - *Tham số:* `from?`, `to?`, `dimension` (`summary | daily_trend | top_products | low_stock | categories`), `limit?`.
   - *Tái sử dụng:* Hỏi doanh thu tuần/tháng, tỷ lệ hoàn đơn, sản phẩm bán chạy, cảnh báo sản phẩm sắp hết tồn kho.
   - *Citation:* Trỏ tới `/merchant/analytics`, `/merchant/products/:id/edit`.
2. **`inspect_orders_and_fulfillment`**
   - *Tham số:* `status?`, `refundRequestStatus?`, `rewardPendingOnly?`, `orderCode?`, `from?`, `to?`, `limit?`.
   - *Tái sử dụng:* Lọc đơn đang chờ hoàn tiền (`PENDING`), danh sách quà `REWARD` chờ trao (`MerchantRewardQueue`), tra cứu nhanh đơn hàng có vấn đề.
   - *Citation:* Trỏ tới `/merchant/orders`, `/merchant/refund-requests`.
3. **`analyze_customers_and_loyalty`**
   - *Tham số:* `segment` (`search | top_spenders | high_points | point_debt | tier_breakdown`), `query?`, `tierId?`, `limit?`.
   - *Tái sử dụng:* Tìm khách hàng theo tên/SĐT/email, xem nhóm khách đang nợ điểm, top khách chi tiêu cao, thống kê số lượng khách theo từng hạng.
   - *Citation:* Trỏ tới `/merchant/customers/:memberId`, `/merchant/loyalty/members`.
4. **`inspect_engagement_campaigns`**
   - *Tham số:* `kind` (`vouchers | challenges | gamification | events`), `status?`, `limit?`.
   - *Tái sử dụng:* Đánh giá voucher nào được đổi nhiều/sắp hết kho, challenge nào sắp cạn ngân sách, mini-game nào có lượt chơi cao.
   - *Citation:* Trỏ tới `/merchant/vouchers`, `/merchant/challenges/:id`, `/merchant/gamification/:id/edit`, `/merchant/events`.
5. **`inspect_store_configuration`**
   - *Tham số:* `section` (`storefront | loyalty_policy | policy_history`).
   - *Tái sử dụng:* Rà soát tỷ lệ tích/đổi điểm hiện hành, kiểm tra xung đột cấu hình trước khi tạo chiến dịch mới.
   - *Citation:* Trỏ tới `/merchant/loyalty/config`, `/merchant/storefront`.

#### B. HITL Action Proposal Tool cho Merchant

6. **`propose_merchant_draft`**
   - *Loại hỗ trợ:* `VOUCHER` | `CHALLENGE` | `GAMIFICATION` | `EVENT`.
   - *Luồng:* Khi Merchant yêu cầu *"Gợi ý tạo thử thách check-in 7 ngày tặng 2 lượt quay"*, LLM gọi `propose_merchant_draft` sinh cấu hình có cấu trúc. Frontend hiển thị bảng tóm tắt các thông số để Merchant xem xét lại, cho phép chọn **"Mở trong Editor"** (prefill vào trang `/merchant/challenges/new`, `/merchant/gamification/new`, v.v.) hoặc xác nhận tạo bản nháp (`DRAFT`) qua `ConfirmActionDialog`.

---

## 5. Giao diện cần bổ sung ở Frontend (`apps/frontend`)

1. **Merchant CMS (`apps/frontend/src/features/merchant/ai/`):**
   - Thêm card cấu hình AI trong `MerchantSettingsGrid`.
   - Trang **Cấu hình Trợ lý AI** (`/merchant/settings/ai`): quản lý Provider/Model/API Key (ẩn key cũ, nút test kết nối), bật/tắt theo role, chính sách Guest/Member và giới hạn lượt/ngày.
   - **Bảng điều khiển Trợ lý Vận hành (`MerchantAssistantDrawer.tsx`):** Nút mở nhanh trên thanh header của `BackendConsoleLayout`, hỗ trợ prompt gợi ý phân tích, render bảng/thẻ số liệu, **Citation Chips** trỏ tới từng trang CMS và thẻ Draft Action kèm `ConfirmActionDialog`.
2. **Storefront (`apps/frontend/src/features/assistant/`):**
   - Nút mở **Trợ lý Thành viên** trên Header Storefront (cạnh Giỏ hàng) hoặc vị trí không xung đột với `StorefrontFloatingGameButton`.
   - **Khung chat Thành viên (`MemberAssistantDrawer.tsx`):** Dùng `useChat` (`@ai-sdk/react`), hiển thị trạng thái còn lượt dùng trong ngày, quick prompts, trạng thái tool đang chạy, **Citation Chips** clickable để khách kiểm tra lại sản phẩm/voucher/đơn hàng, và **Action Proposal Card** mở `ConfirmActionDialog`.

---

## 6. Lộ trình triển khai đề xuất (Milestone nhỏ)

1. **Milestone 1 — Schema + Cấu hình động AI trong Merchant CMS:** Prisma migration (`MerchantAiConfig`, `AiDailyUsage`), mã hóa API key, API config + test connection, UI `/merchant/settings/ai`.
2. **Milestone 2 — AI Core + Execute Tools + Citation Contract + Rate Limit:** Cài `vercel/ai` + `zod`, dựng tool registry dùng chung, RBAC + quota guard, unit/integration test cho tools & rate limit.
3. **Milestone 3 — Trợ lý Thành viên & HITL UI trên Storefront:** Endpoint `/api/member/stores/:slug/assistant/chat` (+ public route nếu bật), `MemberAssistantDrawer` với `@ai-sdk/react`, Citation Chips và `ConfirmActionDialog`.
4. **Milestone 4 — Trợ lý Vận hành & Draft Workflow trong CMS:** Endpoint `/api/merchant/ai/chat`, 5 analytics/inspect tools + `propose_merchant_draft`, `MerchantAssistantDrawer` và liên kết prefill vào Editor.
