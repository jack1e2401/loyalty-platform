import type {
  LoyaltyConfigDto,
  MemberTier,
  MemberVoucherDto,
  OrderDto,
  WalletTransactionDto,
} from "./commerce-types";

export interface EnsureMembershipResponse {
  membership: {
    id: number;
    merchantId: number;
    memberId: number;
    tier: MemberTier;
    createdAt: string;
  };
  created: boolean;
}

export interface PaginationDto {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export type CustomerPurchaseStatus = "all" | "buyers" | "non_buyers";
export type CustomerAccountStatusFilter = "ACTIVE" | "SUSPENDED";
export type CustomerSortBy = "joinedAt" | "availablePoints" | "netSpendVnd" | "paidOrderCount" | "lastPurchaseAt";

export interface CustomerListQuery {
  q?: string;
  tier?: MemberTier | "";
  purchaseStatus?: CustomerPurchaseStatus;
  accountStatus?: CustomerAccountStatusFilter;
  page?: number;
  limit?: number;
  sortBy?: CustomerSortBy;
  sortOrder?: "asc" | "desc";
}

export interface CustomerSummaryDto {
  memberId: number;
  email: string;
  name: string | null;
  phone: string | null;
  accountStatus: "ACTIVE" | "SUSPENDED" | "PENDING_APPROVAL" | "REJECTED" | "BANNED";
  joinedAt: string;
  tier: MemberTier;
  availablePoints: number;
  exactBalance: string;
  fractionalCarry: string;
  netLifetimeEarned: string;
  pointDebt: string;
  paidOrderCount: number;
  refundPendingOrderCount: number;
  refundPendingSpendVnd: string;
  netSpendVnd: string;
  lastPurchaseAt: string | null;
}

export interface CustomerListResponse {
  items: CustomerSummaryDto[];
  pagination: PaginationDto;
  tiers: { level: string; name: string; color?: string | null }[];
}

export interface CustomerStatsDto {
  totalOrders: number;
  paidOrderCount: number;
  refundPendingOrderCount: number;
  refundedOrderCount: number;
  netSpendVnd: string;
  refundPendingSpendVnd: string;
  averageOrderValueVnd: string;
  lastPurchaseAt: string | null;
}

export interface CustomerDetailDto {
  pagination?: Record<"orders" | "pointLedger" | "vouchers", PaginationDto>;
  member: {
    id: number;
    email: string;
    name: string | null;
    phone: string | null;
    address: string | null;
    birthDate: string | null;
    accountStatus: "ACTIVE" | "SUSPENDED" | "PENDING_APPROVAL" | "REJECTED" | "BANNED";
    joinedAt: string;
  };
  stats: CustomerStatsDto;
  wallet: {
    merchantId: number;
    policy: LoyaltyConfigDto;
    exactBalance: string;
    availablePoints: number;
    fractionalCarry: string;
    pointDebt: string;
    netLifetimeEarned: string;
    lifetimeEarnedPoints: number;
    tier: MemberTier;
  };
  pointLedger: WalletTransactionDto[];
  vouchers: MemberVoucherDto[];
  orders: OrderDto[];
}

export interface CustomerDetailResponse {
  customer: CustomerDetailDto;
}

export type AnalyticsGranularity = "day" | "month";

export interface MerchantAnalyticsQuery {
  from?: string;
  to?: string;
  granularity?: AnalyticsGranularity;
}

export interface AnalyticsKpisDto {
  qualifyingOrderRevenueVnd: string;
  paidOnlyRevenueVnd: string;
  refundPendingRevenueVnd: string;
  refundedRevenueVnd: string;
  paidOrderCount: number;
  refundPendingOrderCount: number;
  refundedOrderCount: number;
  averageOrderValueVnd: string;
  totalMembers: number;
  newMembers: number;
  returningCustomers: number;
  pointsIssuedInRange?: string;
  pointsRedeemedInRange?: string;
  vouchersUsedInRange?: number;
}

export interface MerchantOverviewResponse {
  merchant: { id: number; name: string; slug: string | null; isActive: boolean };
  actionQueue: {
    pendingOrdersCount: number;
    pendingRefundsCount: number;
    pendingRewardsCount: number;
    lowStockCount: number;
  };
  recentOrders: OrderDto[];
  orderStatusCounts: {
    PENDING: number;
    PAID: number;
    REFUND_PENDING: number;
    REFUNDED: number;
    CANCELLED: number;
  };
}

export interface RevenueSeriesPointDto {
  bucket: string;
  label: string;
  revenueVnd: string;
  orderCount: number;
}

export interface TopProductDto {
  productId: number;
  productName: string;
  sku: string | null;
  unitsSold: number;
  revenueVnd: string;
}

export interface SlowMovingProductDto {
  productId: number;
  productName: string;
  sku: string | null;
  unitsSold: number;
  revenueVnd: string;
  availableQuantity: number;
}

export interface NoSalesProductDto {
  productId: number;
  productName: string;
  sku: string | null;
  availableQuantity: number;
  lastSoldAt: string | null;
}

export interface LowStockProductDto {
  productId: number;
  productName: string;
  sku: string | null;
  availableQuantity: number;
  lowStockThreshold: number;
}

export interface MerchantAnalyticsResponse {
  range: {
    from: string;
    to: string;
    granularity: AnalyticsGranularity;
    timezone: "Asia/Ho_Chi_Minh";
  };
  kpis: AnalyticsKpisDto;
  revenueSeries: RevenueSeriesPointDto[];
  topProducts: TopProductDto[];
  slowMovingProducts: SlowMovingProductDto[];
  noSales90DaysProducts: NoSalesProductDto[];
  lowStockProducts: LowStockProductDto[];
}


export interface AnalyticsProductRow {
  productId: number;
  productName: string;
  sku: string | null;
  unitsSold: number;
  revenueVnd: string;
  availableQuantity: number;
  lowStockThreshold: number;
  lastSoldAt: string | null;
}
