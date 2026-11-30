import { Prisma } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { moveInventory } from "../../commerce/inventory/inventory.persistence.js";
import { availableRewardProduct } from "./vouchers.read.repository.js";
import { snapshotVoucherTerms } from "./vouchers.snapshot.js";

export interface IssuePrizeRewardInput {
  membershipId: number;
  merchantId: number;
  loyaltyRewardId: number;
  memberId: number;
  eventRef: string;
}

/**
 * Domain service owned by Loyalty Vouchers for issuing a zero-point-cost MemberReward
 * won from a Gamification campaign while reserving real LoyaltyReward / Product inventory.
 */
export async function issuePrizeReward(
  tx: Prisma.TransactionClient,
  input: IssuePrizeRewardInput,
) {
  const definition = await tx.loyaltyReward.findFirst({
    where: {
      id: input.loyaltyRewardId,
      merchantId: input.merchantId,
      isActive: true,
      ...availableRewardProduct,
    },
  });

  if (!definition) {
    throw new HttpError(409, "GAME_PRIZE_REWARD_UNAVAILABLE");
  }

  const memberReward = await tx.memberReward.create({
    data: {
      membershipId: input.membershipId,
      rewardId: definition.id,
      status: definition.type === "REWARD" ? "PENDING_FULFILLMENT" : "AVAILABLE",
      rewardProductIdSnapshot:
        definition.type === "REWARD" ? definition.rewardProductId : null,
      rewardInventoryReserved: definition.type === "REWARD",
      ...snapshotVoucherTerms({
        type: definition.type,
        title: definition.title,
        pointsCost: 0,
        discountAmount: definition.discountAmount?.toFixed(0) ?? null,
        rewardDescription: definition.rewardDescription,
      }),
      snapshotDiscountAmount: definition.discountAmount,
    },
  });

  try {
    if (definition.type === "DISCOUNT") {
      await moveInventory(tx, {
        merchantId: input.merchantId,
        ownerType: "DISCOUNT_VOUCHER",
        loyaltyRewardId: definition.id,
        movementType: "VOUCHER_REDEMPTION_OUT",
        quantity: 1,
        reason: `Issued game prize voucher to member #${input.memberId}`,
        eventRef: `${input.eventRef}-voucher-${memberReward.id}`,
        memberRewardId: memberReward.id,
        actorId: input.memberId,
      });
    } else if (definition.rewardProductId !== null) {
      await moveInventory(tx, {
        merchantId: input.merchantId,
        ownerType: "REWARD_PRODUCT",
        productId: definition.rewardProductId,
        movementType: "REWARD_RESERVE",
        quantity: 1,
        reason: `Reserved game prize reward #${memberReward.id}`,
        eventRef: `${input.eventRef}-reward-${memberReward.id}`,
        memberRewardId: memberReward.id,
        actorId: input.memberId,
      });
    }
  } catch (error) {
    if (error instanceof Error && error.message === "Insufficient available inventory") {
      throw new HttpError(409, "GAME_PRIZE_OUT_OF_STOCK");
    }
    throw error;
  }

  return memberReward;
}
