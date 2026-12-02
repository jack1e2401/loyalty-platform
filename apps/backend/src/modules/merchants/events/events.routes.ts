import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import {
  createMerchantEvent,
  deleteMerchantEvent,
  getMerchantEvent,
  getPublicStoreEvent,
  listMerchantEvents,
  listPublicStoreEvents,
  publishMerchantEvent,
  unpublishMerchantEvent,
  updateMerchantEvent,
} from "./events.controller.js";

export const merchantEventRoutes = Router();
merchantEventRoutes.use(authenticate, requireRole("MERCHANT"));
merchantEventRoutes.get("/", requirePermission("storefront.view", "storefront.write"), listMerchantEvents);
merchantEventRoutes.post("/", requirePermission("storefront.write"), createMerchantEvent);
merchantEventRoutes.get("/:eventId", requirePermission("storefront.view", "storefront.write"), getMerchantEvent);
merchantEventRoutes.patch("/:eventId", requirePermission("storefront.write"), updateMerchantEvent);
merchantEventRoutes.post("/:eventId/publish", requirePermission("storefront.write"), publishMerchantEvent);
merchantEventRoutes.post("/:eventId/unpublish", requirePermission("storefront.write"), unpublishMerchantEvent);
merchantEventRoutes.delete("/:eventId", requirePermission("storefront.delete"), deleteMerchantEvent);

export const publicStoreEventRoutes = Router();
publicStoreEventRoutes.get("/:slug/events", listPublicStoreEvents);
publicStoreEventRoutes.get("/:slug/events/:eventSlug", getPublicStoreEvent);
