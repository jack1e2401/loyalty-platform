import { Prisma } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { prisma } from "../../../lib/prisma.js";
import type { CategoryReorderItem, ProductCategoryDto, ProductCategoryInput, ProductCategoryPatch } from "./categories.types.js";

const categorySelection = {
  id: true,
  merchantId: true,
  name: true,
  slug: true,
  description: true,
  sortOrder: true,
  _count: { select: { products: true } },
} as const;

type SelectedCategory = Prisma.ProductCategoryGetPayload<{ select: typeof categorySelection }>;

function toCategoryDto({ _count, ...row }: SelectedCategory): ProductCategoryDto {
  return { ...row, productCount: _count.products };
}

function buildCategoryWhere(merchantId: number, q?: string): Prisma.ProductCategoryWhereInput {
  const query = q?.trim();
  if (!query) return { merchantId };
  return {
    merchantId,
    OR: [
      { name: { contains: query } },
      { slug: { contains: query } },
      { description: { contains: query } },
    ],
  };
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

export const categoriesRepository = {
  async listByMerchant(merchantId: number, q?: string): Promise<ProductCategoryDto[]> {
    const rows = await prisma.productCategory.findMany({
      where: buildCategoryWhere(merchantId, q),
      select: categorySelection,
      orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    });
    return rows.map(toCategoryDto);
  },

  async listPage(merchantId: number, page: number, limit: number, q?: string) {
    const where = buildCategoryWhere(merchantId, q);
    const [rows, totalItems] = await prisma.$transaction([
      prisma.productCategory.findMany({
        where,
        select: categorySelection,
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.productCategory.count({ where }),
    ]);
    return {
      categories: rows.map(toCategoryDto),
      pagination: { page, limit, totalItems, totalPages: Math.ceil(totalItems / limit) },
    };
  },

  async findOwned(merchantId: number, categoryId: number): Promise<ProductCategoryDto | null> {
    const row = await prisma.productCategory.findFirst({
      where: { id: categoryId, merchantId },
      select: categorySelection,
    });
    return row ? toCategoryDto(row) : null;
  },

  async create(merchantId: number, input: ProductCategoryInput): Promise<ProductCategoryDto> {
    try {
      const row = await prisma.productCategory.create({
        data: {
          merchantId,
          name: input.name,
          slug: input.slug,
          description: input.description ?? null,
          sortOrder: input.sortOrder,
        },
        select: categorySelection,
      });
      return toCategoryDto(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HttpError(409, "CATEGORY_ALREADY_EXISTS");
      }
      throw error;
    }
  },

  async updateOwned(
    merchantId: number,
    categoryId: number,
    patch: ProductCategoryPatch,
  ): Promise<ProductCategoryDto | null> {
    const existing = await prisma.productCategory.findFirst({
      where: { id: categoryId, merchantId },
      select: { id: true },
    });
    if (!existing) return null;

    try {
      const row = await prisma.productCategory.update({
        where: { id: categoryId },
        data: {
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.slug !== undefined ? { slug: patch.slug } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.sortOrder !== undefined ? { sortOrder: patch.sortOrder } : {}),
        },
        select: categorySelection,
      });
      return toCategoryDto(row);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new HttpError(409, "CATEGORY_ALREADY_EXISTS");
      }
      throw error;
    }
  },

  async reorderOwned(merchantId: number, items: CategoryReorderItem[]): Promise<ProductCategoryDto[]> {
    return prisma.$transaction(async (tx) => {
      const ids = items.map((item) => item.id);
      const count = await tx.productCategory.count({
        where: { merchantId, id: { in: ids } },
      });
      if (count !== ids.length) {
        throw new HttpError(404, "CATEGORY_NOT_FOUND");
      }
      await Promise.all(
        items.map((item) =>
          tx.productCategory.update({
            where: { id: item.id },
            data: { sortOrder: item.sortOrder },
          }),
        ),
      );
      const rows = await tx.productCategory.findMany({
        where: { merchantId },
        select: categorySelection,
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      });
      return rows.map(toCategoryDto);
    });
  },

  async deleteOwned(merchantId: number, categoryId: number): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const existing = await tx.productCategory.findFirst({
        where: { id: categoryId, merchantId },
        select: { id: true },
      });
      if (!existing) return false;

      await tx.product.updateMany({
        where: { merchantId, categoryId },
        data: { categoryId: null },
      });
      await tx.productCategory.delete({
        where: { id: categoryId },
      });
      return true;
    });
  },
};
