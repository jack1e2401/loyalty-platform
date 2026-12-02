import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { getMerchantStorefront, saveMerchantStorefront, getMerchantStoreProfile, saveMerchantStoreProfile, getPublicStorefrontBySlug } from "./storefront.controller.js";

export const merchantStorefrontRoutes = Router();
merchantStorefrontRoutes.use(authenticate, requireRole("MERCHANT"));
merchantStorefrontRoutes.get("/", requirePermission("storefront.view", "storefront.write"), getMerchantStorefront);
merchantStorefrontRoutes.put("/", requirePermission("storefront.write"), saveMerchantStorefront);
merchantStorefrontRoutes.get("/profile", requirePermission("settings.view", "settings.write", "storefront.view"), getMerchantStoreProfile);
merchantStorefrontRoutes.put("/profile", requirePermission("settings.write", "storefront.write"), saveMerchantStoreProfile);
export const publicStorefrontRoutes = Router();
publicStorefrontRoutes.get("/stores/:slug", getPublicStorefrontBySlug);
