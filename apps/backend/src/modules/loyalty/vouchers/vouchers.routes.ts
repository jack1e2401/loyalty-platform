import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { createDefinition, listMerchantDefinitions, listPublicDefinitions, updateDefinition, listOwnedVouchers, redeemVoucher, listRewardFulfillments, fulfillReward, cancelReward } from "./vouchers.controller.js";

export const merchantVoucherRoutes = Router();
merchantVoucherRoutes.use(authenticate, requireRole("MERCHANT"));
merchantVoucherRoutes.get("/", requirePermission("vouchers.view", "vouchers.write"), listMerchantDefinitions);
merchantVoucherRoutes.post("/", requirePermission("vouchers.write"), createDefinition);
merchantVoucherRoutes.patch("/:id", requirePermission("vouchers.write"), updateDefinition);

export const merchantRewardRoutes = Router();
merchantRewardRoutes.use(authenticate, requireRole("MERCHANT"));
merchantRewardRoutes.get("/", requirePermission("orders.view", "orders.fulfill_reward"), listRewardFulfillments);
merchantRewardRoutes.post("/:memberVoucherId/fulfill", requirePermission("orders.fulfill_reward"), fulfillReward);
merchantRewardRoutes.post("/:memberVoucherId/cancel", requirePermission("orders.fulfill_reward"), cancelReward);

export const publicVoucherRoutes = Router();
publicVoucherRoutes.get("/:merchantId/vouchers", listPublicDefinitions);

export const memberVoucherRoutes = Router();
memberVoucherRoutes.use(authenticate, requireRole("MEMBER"));
memberVoucherRoutes.get("/:merchantId/vouchers", listOwnedVouchers);

export const memberRedemptionRoutes = Router();
memberRedemptionRoutes.use(authenticate, requireRole("MEMBER"));
memberRedemptionRoutes.post("/:definitionId/redeem", redeemVoucher);
