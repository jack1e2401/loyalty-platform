import { HttpError } from "../../../lib/http-error.js";
import { merchantService } from "../../merchants/profile/merchant.service.js";
import { categoriesRepository } from "./categories.repository.js";
import type { CategoryReorderItem, ProductCategoryDto, ProductCategoryInput, ProductCategoryPatch } from "./categories.types.js";

export const categoriesService = {
  async listOwnCategories(ownerId: number, q?: string): Promise<ProductCategoryDto[]> {
    const merchant = await merchantService.getOwnStore(ownerId);
    return categoriesRepository.listByMerchant(merchant.id, q);
  },

  async listOwnCategoriesPage(ownerId: number, page: number, limit: number, q?: string) {
    const merchant = await merchantService.getOwnStore(ownerId);
    return categoriesRepository.listPage(merchant.id, page, limit, q);
  },

  async reorderCategories(ownerId: number, items: CategoryReorderItem[]): Promise<ProductCategoryDto[]> {
    const merchant = await merchantService.getOwnStore(ownerId);
    return categoriesRepository.reorderOwned(merchant.id, items);
  },

  async createCategory(ownerId: number, input: ProductCategoryInput): Promise<ProductCategoryDto> {
    const merchant = await merchantService.getOwnStore(ownerId);
    return categoriesRepository.create(merchant.id, input);
  },

  async updateCategory(
    ownerId: number,
    categoryId: number,
    patch: ProductCategoryPatch,
  ): Promise<ProductCategoryDto> {
    const merchant = await merchantService.getOwnStore(ownerId);
    const updated = await categoriesRepository.updateOwned(merchant.id, categoryId, patch);
    if (!updated) {
      throw new HttpError(404, "CATEGORY_NOT_FOUND");
    }
    return updated;
  },

  async deleteCategory(ownerId: number, categoryId: number): Promise<{ deleted: true }> {
    const merchant = await merchantService.getOwnStore(ownerId);
    const deleted = await categoriesRepository.deleteOwned(merchant.id, categoryId);
    if (!deleted) {
      throw new HttpError(404, "CATEGORY_NOT_FOUND");
    }
    return { deleted: true };
  },
};
