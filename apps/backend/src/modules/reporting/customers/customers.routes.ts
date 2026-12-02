import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { getCustomerDetail, listCustomers, updateCustomerStatus } from "./customers.controller.js";

export const merchantCustomerRoutes = Router();
merchantCustomerRoutes.use(authenticate, requireRole("MERCHANT"));
merchantCustomerRoutes.get("/", requirePermission("customers.view", "customers.manage"), listCustomers);
merchantCustomerRoutes.get("/:memberId", requirePermission("customers.view", "customers.manage"), getCustomerDetail);
merchantCustomerRoutes.patch("/:memberId/status", requirePermission("customers.manage"), updateCustomerStatus);
