import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { inventoryHandlers } from "./inventory.controller.js";

export const merchantInventoryRoutes = Router();
merchantInventoryRoutes.use(authenticate, requireRole("MERCHANT"));

const sale = inventoryHandlers("SALE_PRODUCT");
merchantInventoryRoutes.get("/products/:productId/stock/movements", requirePermission("inventory.view", "inventory.adjust"), sale.get);
merchantInventoryRoutes.post("/products/:productId/stock/in", requirePermission("inventory.adjust"), sale.stockIn);
merchantInventoryRoutes.post("/products/:productId/stock/out", requirePermission("inventory.adjust"), sale.stockOut);

const reward = inventoryHandlers("REWARD_PRODUCT");
merchantInventoryRoutes.get("/rewards/:productId/stock/movements", requirePermission("inventory.view", "inventory.adjust"), reward.get);
merchantInventoryRoutes.post("/rewards/:productId/stock/in", requirePermission("inventory.adjust"), reward.stockIn);
merchantInventoryRoutes.post("/rewards/:productId/stock/out", requirePermission("inventory.adjust"), reward.stockOut);

const voucher = inventoryHandlers("DISCOUNT_VOUCHER");
merchantInventoryRoutes.get("/vouchers/:definitionId/stock/movements", requirePermission("inventory.view", "inventory.adjust"), voucher.get);
merchantInventoryRoutes.post("/vouchers/:definitionId/stock/in", requirePermission("inventory.adjust"), voucher.stockIn);
merchantInventoryRoutes.post("/vouchers/:definitionId/stock/out", requirePermission("inventory.adjust"), voucher.stockOut);
