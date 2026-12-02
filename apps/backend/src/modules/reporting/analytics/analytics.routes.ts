import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { getAnalytics, getAnalyticsProductTable } from "./analytics.controller.js";

export const merchantAnalyticsRoutes = Router();
merchantAnalyticsRoutes.use(authenticate, requireRole("MERCHANT"), requirePermission("analytics.view"));
merchantAnalyticsRoutes.get("/", getAnalytics);
merchantAnalyticsRoutes.get("/products/:table", getAnalyticsProductTable);
