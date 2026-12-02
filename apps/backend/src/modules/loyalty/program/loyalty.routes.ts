import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import {
  ensureStoreMembershipByMerchantId,
  ensureStoreMembershipBySlug,
  getLoyaltyConfig,
  listLoyaltyPolicyHistory,
  getMemberWallet,
  getMerchantMemberWallet,
  listMerchantMembers,
  listMerchantTransactions,
  previewMemberEarning,
  previewMerchantPolicy,
  putLoyaltyConfig,
  runLoyaltyTierReset,
  runManualLoyaltyTierReset,
} from "./loyalty.controller.js";

export const merchantLoyaltyRoutes = Router();
merchantLoyaltyRoutes.use(authenticate, requireRole("MERCHANT"));
merchantLoyaltyRoutes.get("/", requirePermission("loyalty.view", "loyalty.write", "loyalty.publish"), getLoyaltyConfig);
merchantLoyaltyRoutes.put("/", requirePermission("loyalty.write", "loyalty.publish"), putLoyaltyConfig);
merchantLoyaltyRoutes.post("/tier-reset/run", requirePermission("loyalty.tier_reset", "loyalty.publish"), runLoyaltyTierReset);
merchantLoyaltyRoutes.post("/tier-reset/manual", requirePermission("loyalty.tier_reset", "loyalty.publish"), runManualLoyaltyTierReset);
merchantLoyaltyRoutes.get("/history", requirePermission("loyalty.view", "loyalty.write", "loyalty.publish"), listLoyaltyPolicyHistory);
merchantLoyaltyRoutes.post("/preview", requirePermission("loyalty.view", "loyalty.write", "loyalty.publish"), previewMerchantPolicy);
merchantLoyaltyRoutes.get("/transactions", requirePermission("loyalty.view", "customers.view"), listMerchantTransactions);
merchantLoyaltyRoutes.get("/members", requirePermission("loyalty.view", "customers.view"), listMerchantMembers);
merchantLoyaltyRoutes.get("/members/:memberId/wallet", requirePermission("loyalty.view", "customers.view"), getMerchantMemberWallet);

export const memberLoyaltyRoutes = Router();
memberLoyaltyRoutes.post("/stores/:slug/membership", authenticate, requireRole("MEMBER"), ensureStoreMembershipBySlug);
memberLoyaltyRoutes.post("/merchants/:merchantId/membership", authenticate, requireRole("MEMBER"), ensureStoreMembershipByMerchantId);
memberLoyaltyRoutes.get("/merchants/:merchantId/wallet", authenticate, requireRole("MEMBER"), getMemberWallet);
memberLoyaltyRoutes.post("/merchants/:merchantId/loyalty/preview", authenticate, requireRole("MEMBER"), previewMemberEarning);
