import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import {
  createBranch,
  listMerchantBranches,
  listPublicBranches,
  updateBranch,
} from "./branches.controller.js";

export const merchantBranchRoutes = Router();
merchantBranchRoutes.use(authenticate, requireRole("MERCHANT"));
merchantBranchRoutes.get("/", requirePermission("branches.view", "branches.write"), listMerchantBranches);
merchantBranchRoutes.post("/", requirePermission("branches.write"), createBranch);
merchantBranchRoutes.patch("/:branchId", requirePermission("branches.write"), updateBranch);

export const publicBranchRoutes = Router();
publicBranchRoutes.get("/:slug/branches", listPublicBranches);
