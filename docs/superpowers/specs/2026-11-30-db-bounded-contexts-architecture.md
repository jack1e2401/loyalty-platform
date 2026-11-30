# IncomSG — Kiến trúc Database & 5 Bounded Contexts

Tài liệu mô tả cấu trúc Database sau khi refactor DB Hygiene & Bounded Contexts trên worktree `loyalty-30-11` (`db_test_30_11`), chuẩn bị nền tảng cho Gamification Hub.

## 1. Sơ đồ Bounded Contexts & Danh sách bảng

```mermaid
flowchart LR
    classDef platform fill:#f1f5f9,stroke:#64748b,color:#0f172a,stroke-width:1.5px
    classDef merchant fill:#eff6ff,stroke:#3b82f6,color:#1e3a8a,stroke-width:1.5px
    classDef commerce fill:#fff7ed,stroke:#f97316,color:#7c2d12,stroke-width:1.5px
    classDef loyalty fill:#f0fdf4,stroke:#22c55e,color:#14532d,stroke-width:1.5px
    classDef engagement fill:#faf5ff,stroke:#a855f7,color:#581c87,stroke-width:1.5px
    classDef gamification fill:#fdf4ff,stroke:#c026d3,color:#701a75,stroke-dasharray: 5 5,stroke-width:1.5px

    subgraph PLATFORM["1. PLATFORM"]
        direction TB
        P1["User"]:::platform
        P2["RefreshSession"]:::platform
        P3["IdempotencyRecord"]:::platform
    end

    subgraph MERCHANT["2. MERCHANT"]
        direction TB
        M1["Merchant"]:::merchant
        M2["Branch"]:::merchant
        M3["BranchAssignment"]:::merchant
        M4["MerchantEvent"]:::merchant
    end

    subgraph COMMERCE["3. COMMERCE"]
        direction TB
        C1["ProductCategory · Product · ProductImage"]:::commerce
        C2["InventoryBalance · InventoryMovement"]:::commerce
        C3["Order · OrderItem"]:::commerce
        C4["OrderRewardReservation"]:::commerce
        C5["RefundRequest · RefundTransaction"]:::commerce
    end

    subgraph LOYALTY["4. LOYALTY"]
        direction TB
        L1["MerchantMembership · LoyaltyTier"]:::loyalty
        L2["LoyaltyRule · LoyaltyPolicyVersion · TierResetRun"]:::loyalty
        L3["LoyaltyWallet · PointTransaction"]:::loyalty
        L4["LoyaltyReward · MemberReward"]:::loyalty
    end

    subgraph ENGAGEMENT["5. ENGAGEMENT"]
        direction TB
        E1["Challenge · EngagementActivity"]:::engagement
        E2["ChallengeProgress · ChallengeProgressEntry · ChallengeRewardGrant"]:::engagement
        E3["GameCampaign · GamePrize"]:::gamification
        E4["GameTurnWallet · GameTurnTransaction · GamePlayLog"]:::gamification
    end

    PLATFORM -->|"Auth & Idempotency"| MERCHANT
    PLATFORM -->|"Auth & Idempotency"| COMMERCE
    MERCHANT -->|"Store & Catalog"| COMMERCE
    COMMERCE -->|"Order Paid / Refund"| LOYALTY
    COMMERCE -->|"Use & Reserve Reward"| LOYALTY
    COMMERCE -->|"Order Activity"| ENGAGEMENT
    ENGAGEMENT -->|"Credit Points & Issue Reward"| LOYALTY
```

> **Ghi chú:** Các khối nét đứt trong `5. ENGAGEMENT` (`GameCampaign`, `GamePrize`, `GameTurnWallet`, `GameTurnTransaction`, `GamePlayLog`) là nhóm bảng Gamification Hub được triển khai ở Pha 2.

## 2. Ranh giới giao tiếp giữa các Bounded Context

| Context | Sở hữu chính | Giao tiếp ra ngoài |
|---|---|---|
| **Platform** | `User`, `RefreshSession`, `IdempotencyRecord` | Cung cấp Auth/RBAC và `idempotencyRepository` dùng chung cho `ORDER_CREATE`, `REWARD_REDEEM`, `GAME_PLAY`, `GAME_TURN_EXCHANGE`. |
| **Merchant** | `Merchant`, `Branch`, `BranchAssignment`, `MerchantEvent` | Cung cấp cấu hình cửa hàng, chi nhánh và phân quyền nhân sự. |
| **Commerce** | `Product*`, `Inventory*`, `Order*`, `OrderRewardReservation`, `Refund*` | Gọi sang `Loyalty` để tích/hoàn điểm và khóa/sử dụng `MemberReward`; gọi sang `Engagement` để ghi nhận `EngagementActivity` khi đơn thanh toán hoặc hoàn tiền. |
| **Loyalty** | `MerchantMembership`, `LoyaltyTier`, `LoyaltyRule`, `LoyaltyPolicyVersion`, `TierResetRun`, `LoyaltyWallet`, `PointTransaction`, `LoyaltyReward`, `MemberReward` | Nắm toàn quyền ghi `LoyaltyWallet`, `PointTransaction`, `LoyaltyTier`, `MemberReward`. Cung cấp `loyalty.points.service.ts` (`creditRewardPoints`, `reverseRewardPoints`) cho `Engagement` gọi vào. |
| **Engagement** | `Challenge*`, `EngagementActivity`, `Game*` | Không tự ý sửa trực tiếp `LoyaltyWallet` hay `LoyaltyTier`; mọi biến động điểm và phát quà đều đi qua service interface của `Loyalty`. |
