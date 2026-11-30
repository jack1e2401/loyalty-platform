import type { MemberRewardStatus, LoyaltyRewardType } from "../../../generated/prisma/client.js";
import type { describeWallet } from "../program/loyalty.balance.js";

export interface DefinitionInput {
  type: LoyaltyRewardType;
  title: string;
  pointsCost: number;
  discountAmount: string | null;
  rewardDescription: string | null;
  rewardProductId: number | null;
  initialQuantity?: number;
}
export type DefinitionPatch = Partial<Pick<DefinitionInput, "title" | "pointsCost" | "discountAmount" | "rewardDescription">> & { isActive?: boolean };
export interface DefinitionDto extends DefinitionInput {
  id: number;
  merchantId: number;
  isActive: boolean;
  availableQuantity: number | null;
  issuedQuantity: number | null;
  rewardProductName?: string | null;
}
export interface MemberVoucherDto {
  id: number;
  definitionId: number;
  merchantId: number;
  memberId: number;
  title: string;
  type: LoyaltyRewardType;
  status: MemberRewardStatus;
  reserved: boolean;
  pointsCost: number;
  discountAmount: string | null;
  rewardDescription: string | null;
  redeemedAt: string;
  usedAt: string | null;
}

export interface RewardItemDto extends MemberVoucherDto {
  memberVoucherId: number;
  memberEmail: string;
  memberName?: string | null;
  requestedAt: string;
  fulfilledAt: string | null;
  fulfilledById: number | null;
  note: string | null;
  cancelledAt: string | null;
  cancelledById: number | null;
  cancellationReason: string | null;
}

export interface CancelRewardResponseDto {
  reward: RewardItemDto;
  wallet: ReturnType<typeof describeWallet>;
  walletImpact: ReturnType<typeof describeWallet>;
}
