import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { uploadMerchantMedia } from "./media.controller.js";

export const merchantMediaRoutes = Router();
merchantMediaRoutes.use(
  authenticate,
  requireRole("MERCHANT"),
  requirePermission("storefront.write", "catalog.write", "engagement.write", "vouchers.write"),
);
merchantMediaRoutes.post("/upload", uploadMerchantMedia);
