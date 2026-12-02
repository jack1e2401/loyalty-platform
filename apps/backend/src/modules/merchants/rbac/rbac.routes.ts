import { Router } from "express";
import { authenticate, requireOwner, requireRole } from "../../../middleware/auth.js";
import {
  createRoleGroup,
  createStaff,
  deleteRoleGroup,
  getPermissionMatrix,
  listRoleGroups,
  listStaff,
  resetStaffPassword,
  updateRoleGroup,
  updateStaff,
} from "./rbac.controller.js";

export const merchantRbacRoutes = Router();
merchantRbacRoutes.use(authenticate, requireRole("MERCHANT"), requireOwner());
merchantRbacRoutes.get("/permissions", getPermissionMatrix);
merchantRbacRoutes.get("/role-groups", listRoleGroups);
merchantRbacRoutes.post("/role-groups", createRoleGroup);
merchantRbacRoutes.patch("/role-groups/:groupId", updateRoleGroup);
merchantRbacRoutes.delete("/role-groups/:groupId", deleteRoleGroup);
merchantRbacRoutes.get("/staff", listStaff);
merchantRbacRoutes.post("/staff", createStaff);
merchantRbacRoutes.patch("/staff/:staffId", updateStaff);
merchantRbacRoutes.post("/staff/:staffId/reset-password", resetStaffPassword);
