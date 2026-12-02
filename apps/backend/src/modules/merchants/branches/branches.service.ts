import { HttpError } from "../../../lib/http-error.js";
import { prisma } from "../../../lib/prisma.js";
import { merchantRepository } from "../profile/merchant.repository.js";
import type { BranchCreateInput, BranchUpdateInput } from "./branches.validation.js";

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function resolveMerchantIdForUser(userId: number): Promise<number> {
  const merchant = await merchantRepository.findActiveStoreByOwner(userId);
  if (!merchant) throw new HttpError(404, "MERCHANT_NOT_FOUND");
  return merchant.id;
}

export const branchesService = {
  async listMerchantBranches(userId: number) {
    const merchantId = await resolveMerchantIdForUser(userId);
    const branches = await prisma.branch.findMany({
      where: { merchantId },
      orderBy: [{ status: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        code: true,
        address: true,
        phone: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        _count: { select: { staffAssignments: true } },
      },
    });
    return branches.map(({ _count, ...branch }) => ({
      ...branch,
      staffCount: _count.staffAssignments,
    }));
  },

  async createBranch(userId: number, input: BranchCreateInput) {
    const merchantId = await resolveMerchantIdForUser(userId);
    try {
      const branch = await prisma.branch.create({
        data: { merchantId, ...input },
        select: {
          id: true,
          name: true,
          code: true,
          address: true,
          phone: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      return { ...branch, staffCount: 0 };
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new HttpError(409, "BRANCH_CODE_TAKEN");
      throw error;
    }
  },

  async updateBranch(userId: number, branchId: number, input: BranchUpdateInput) {
    const merchantId = await resolveMerchantIdForUser(userId);
    const existing = await prisma.branch.findFirst({
      where: { id: branchId, merchantId },
      select: { id: true },
    });
    if (!existing) throw new HttpError(404, "BRANCH_NOT_FOUND");

    try {
      const branch = await prisma.branch.update({
        where: { id: branchId },
        data: input,
        select: {
          id: true,
          name: true,
          code: true,
          address: true,
          phone: true,
          status: true,
          createdAt: true,
          updatedAt: true,
          _count: { select: { staffAssignments: true } },
        },
      });
      const { _count, ...rest } = branch;
      return { ...rest, staffCount: _count.staffAssignments };
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new HttpError(409, "BRANCH_CODE_TAKEN");
      throw error;
    }
  },

  async listPublicBranches(slug: string) {
    const merchant = await prisma.merchant.findFirst({
      where: { slug, isActive: true },
      select: { id: true },
    });
    if (!merchant) throw new HttpError(404, "MERCHANT_NOT_FOUND");
    return prisma.branch.findMany({
      where: { merchantId: merchant.id, status: "ACTIVE" },
      orderBy: { id: "asc" },
      select: { id: true, name: true, code: true, address: true, phone: true },
    });
  },
};
