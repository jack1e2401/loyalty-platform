import type {
  AppliedLoyaltyPolicySnapshot,
  MemberTier,
  TierLevel,
  WalletDto,
  WalletTransactionDto,
} from "./loyalty";

export type OrderStatus = "PENDING" | "PAID" | "FAILED" | "CANCELLED" | "REFUND_PENDING" | "REFUNDED";

export type RefundStatus = "PENDING_PROVIDER" | "COMPLETED" | "FAILED";
export type PaymentProvider = "UNKNOWN" | "MOCK" | "VNPAY";

export interface OrderItemDto {
  productId: number;
  productName: string;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
}

export interface OrderActionsDto {
  canCancel: boolean;
  canRefund: boolean;
  canRequestRefund?: boolean;
}

export interface OrderRefundRequestSummaryDto {
  id: number;
  status:
    | "PENDING_MERCHANT"
    | "REJECTED"
    | "APPROVED"
    | "PROCESSING"
    | "COMPLETED"
    | "FAILED";
  reason: string;
  merchantReviewedAt: string | null;
  merchantDecisionReason: string | null;
  requestedAt: string;
}

export interface OrderDto {
  id: number;
  merchantId: number;
  memberId: number;
  status: OrderStatus;
  paymentProvider?: PaymentProvider;
  paymentProviderReference?: string | null;
  paymentProviderTransactionNo?: string | null;
  subtotal: string;
  discountAmount: string;
  total: string;
  paidAt: string | null;
  stockReservedUntil?: string | null;
  appliedLoyaltyPolicy?: AppliedLoyaltyPolicySnapshot | null;
  items: OrderItemDto[];
  earnedPoints?: number | null;
  earnedPointsExact: string | null;
  promotedToTier?: TierLevel | null;
  refundStatus?: RefundStatus | string | null;
  refundRequest?: OrderRefundRequestSummaryDto | null;
  loyaltyEvents?: WalletTransactionDto[];
  actions?: OrderActionsDto;
}

export type OrdersResponse = { orders: OrderDto[] };

export type MerchantOrdersResponse = {
  orders: (OrderDto & { memberEmail?: string })[];
  statusCounts?: {
    PENDING: number;
    PAID: number;
    REFUND_PENDING: number;
    REFUNDED: number;
    CANCELLED: number;
  };
  pagination?: { page: number; limit: number; totalItems: number; totalPages: number };
};

interface OrderLineInput {
  productId: number;
  quantity: number;
}

export type CreateOrderInput = (OrderLineInput | { items: OrderLineInput[] }) & { voucherId?: number };

export type OrderResponse = { order: OrderDto; itemPagination?: { page: number; limit: number; totalItems: number; totalPages: number } };

export interface CancelOrderResponse {
  order: OrderDto;
  voucherReleased?: boolean;
  capacityReleasedExact?: string;
}

export interface RefundPreviewDto {
  orderId: number;
  refundAmountVnd: string;
  refundStatus: string | null;
  earningReversalExact: string;
  walletBefore: Partial<WalletDto>;
  walletAfter: Partial<WalletDto>;
  tierBefore: MemberTier;
  tierAfter: MemberTier;
  discountVoucherRestorable: boolean;
}

export interface RefundDto {
  id: number;
  status: string;
  amountVnd: string;
  reason: string;
  requestedById: number;
  requestedAt: string;
  completedAt: string | null;
  providerReference: string | null;
}

export interface RefundResponseDto {
  refund: RefundDto;
  order: OrderDto;
  walletImpact: unknown;
}
