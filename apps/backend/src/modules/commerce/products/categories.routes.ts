import { Router } from "express";
import { authenticate, requirePermission, requireRole } from "../../../middleware/auth.js";
import { createCategory, deleteCategory, listOwnCategories, reorderCategories, updateCategory } from "./categories.controller.js";

export const merchantCategoryRoutes = Router();
merchantCategoryRoutes.use(authenticate, requireRole("MERCHANT"));
merchantCategoryRoutes.get("/", requirePermission("catalog.view", "catalog.write"), listOwnCategories);
merchantCategoryRoutes.post("/", requirePermission("catalog.write"), createCategory);
merchantCategoryRoutes.patch("/reorder", requirePermission("catalog.write"), reorderCategories);
merchantCategoryRoutes.patch("/:categoryId", requirePermission("catalog.write"), updateCategory);
merchantCategoryRoutes.delete("/:categoryId", requirePermission("catalog.delete"), deleteCategory);
