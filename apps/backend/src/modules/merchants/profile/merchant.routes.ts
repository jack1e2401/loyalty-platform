import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { getOverview, getOwnStore } from "./merchant.controller.js";

export const merchantRoutes = Router();
merchantRoutes.get("/me", authenticate, requireRole("MERCHANT"), getOwnStore);
merchantRoutes.get("/overview", authenticate, requireRole("MERCHANT"), requirePermission("analytics.view"), getOverview);
