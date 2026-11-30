import type { OrderDto, RefundDto, RefundPreviewDto } from "./contracts/orders";
import type { ChallengeRewardGrantStatus, ChallengeRewardState, ChallengeType } from "./challenges-types";

export type RefundRequestStatus =
  | "PENDING_MERCHANT"
  | "REJECTED"
  | "APPROVED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

export interface ChallengeRefundImpactDto {
  challengeId: number;
  title: string;
  type: ChallengeType;
  targetValue: string;
  currentValueBefore: string;
  currentValueAfter: string;
  rewardStateBefore: ChallengeRewardState;
  rewardStateAfter: ChallengeRewardState;
  grantStatusBefore: ChallengeRewardGrantStatus | null;
  grantStatusAfter: ChallengeRewardGrantStatus | null;
  pointsToReverseExact: string;
  budgetSpentBefore: string;
  budgetSpentAfter: string;
}

export interface ExtendedRefundPreviewDto extends RefundPreviewDto {
  challenges?: ChallengeRefundImpactDto[];
  challengePagination?: RefundRequestPaginationDto;
}

export interface RefundRequestDto {
  id: number;
  orderId: number;
  memberId: number;
  merchantId: number;
  reason: string;
  status: RefundRequestStatus;
  requestedAt: string;
  merchantReviewedById: number | null;
  merchantReviewedByEmail?: string | null;
  merchantReviewedByName?: string | null;
  merchantReviewedAt: string | null;
  merchantDecisionReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RefundRequestListItemDto extends RefundRequestDto {
  orderTotalVnd: string;
  orderStatus: OrderDto["status"];
  memberEmail: string;
  merchantName?: string;
  merchantSlug?: string;
}

export interface RefundRequestPaginationDto {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface RefundRequestListResponse {
  items: RefundRequestListItemDto[];
  statusCounts?: {
    PENDING_MERCHANT: number;
    COMPLETED: number;
    REJECTED: number;
  };
  pagination: RefundRequestPaginationDto;
}

export interface RefundRequestDetailResponse {
  itemPagination?: RefundRequestPaginationDto;
  refundRequest: RefundRequestDto;
  order: OrderDto;
  merchant?: { id: number; name: string; slug: string };
  member?: { id: number; email: string };
  preview: ExtendedRefundPreviewDto;
  settlement?: Pick<RefundDto, "status" | "amountVnd" | "completedAt"> | null;
}

export interface MockMerchantApproveRefundResponse {
  refundRequest: RefundRequestDto;
  refund: RefundDto;
  order: OrderDto;
  walletImpact: unknown;
  challengeReversals: number;
}

export type MerchantApproveRefundResponse = MockMerchantApproveRefundResponse;

export interface ListRefundRequestsParams {
  status?: RefundRequestStatus | "";
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}
