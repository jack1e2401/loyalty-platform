import { Prisma } from "../../../generated/prisma/client.js";
import { HttpError } from "../../../lib/http-error.js";
import { hashPassword } from "../../../lib/password.js";
import { prisma } from "../../../lib/prisma.js";
import { authRepository } from "../../platform/auth/auth.repository.js";
import { DEFAULT_ROLE_GROUPS, sanitizePermissions } from "./rbac.permissions.js";
import type { CreateStaffInput, RoleGroupInput, UpdateStaffInput } from "./rbac.validation.js";

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

async function resolveOwnedMerchant(ownerUserId: number) {
  const merchant = await prisma.merchant.findFirst({
    where: { ownerId: ownerUserId, isActive: true },
    select: { id: true, ownerId: true },
  });
  if (!merchant) throw new HttpError(403, "OWNER_REQUIRED");
  return merchant;
}

async function ensureDefaultRoleGroups(merchantId: number): Promise<void> {
  const count = await prisma.staffRoleGroup.count({ where: { merchantId } });
  if (count > 0) return;

  for (const template of DEFAULT_ROLE_GROUPS) {
    await prisma.staffRoleGroup.upsert({
      where: { merchantId_name: { merchantId, name: template.name } },
      create: {
        merchantId,
        name: template.name,
        description: template.description,
        isSystem: true,
        permissions: template.permissions as Prisma.InputJsonValue,
      },
      update: {},
    });
  }
}

async function assertValidBranchIds(merchantId: number, branchIds: number[]): Promise<void> {
  if (branchIds.length === 0) return;
  const found = await prisma.branch.count({
    where: { merchantId, id: { in: branchIds } },
  });
  if (found !== branchIds.length) throw new HttpError(400, "INVALID_BRANCH_ID");
}

function serializeRoleGroup(group: {
  id: number;
  name: string;
  description: string | null;
  isSystem: boolean;
  permissions: unknown;
  createdAt: Date;
  updatedAt: Date;
  _count?: { users: number };
}) {
  return {
    id: group.id,
    name: group.name,
    description: group.description,
    isSystem: group.isSystem,
    permissions: sanitizePermissions(group.permissions),
    staffCount: group._count?.users ?? 0,
    createdAt: group.createdAt.toISOString(),
    updatedAt: group.updatedAt.toISOString(),
  };
}

export const rbacService = {
  async listRoleGroups(ownerUserId: number) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    await ensureDefaultRoleGroups(merchant.id);
    const groups = await prisma.staffRoleGroup.findMany({
      where: { merchantId: merchant.id },
      orderBy: [{ isSystem: "desc" }, { id: "asc" }],
      include: { _count: { select: { users: true } } },
    });
    return groups.map(serializeRoleGroup);
  },

  async createRoleGroup(ownerUserId: number, input: RoleGroupInput) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    try {
      const group = await prisma.staffRoleGroup.create({
        data: {
          merchantId: merchant.id,
          name: input.name,
          description: input.description,
          isSystem: false,
          permissions: input.permissions as Prisma.InputJsonValue,
        },
        include: { _count: { select: { users: true } } },
      });
      return serializeRoleGroup(group);
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new HttpError(409, "ROLE_GROUP_NAME_TAKEN");
      throw error;
    }
  },

  async updateRoleGroup(ownerUserId: number, groupId: number, input: RoleGroupInput) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const existing = await prisma.staffRoleGroup.findFirst({
      where: { id: groupId, merchantId: merchant.id },
      select: { id: true },
    });
    if (!existing) throw new HttpError(404, "ROLE_GROUP_NOT_FOUND");

    try {
      const group = await prisma.staffRoleGroup.update({
        where: { id: groupId },
        data: {
          name: input.name,
          description: input.description,
          permissions: input.permissions as Prisma.InputJsonValue,
        },
        include: { _count: { select: { users: true } } },
      });
      return serializeRoleGroup(group);
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new HttpError(409, "ROLE_GROUP_NAME_TAKEN");
      throw error;
    }
  },

  async deleteRoleGroup(ownerUserId: number, groupId: number) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const existing = await prisma.staffRoleGroup.findFirst({
      where: { id: groupId, merchantId: merchant.id },
      include: { _count: { select: { users: true } } },
    });
    if (!existing) throw new HttpError(404, "ROLE_GROUP_NOT_FOUND");
    if (existing._count.users > 0) throw new HttpError(409, "ROLE_GROUP_IN_USE");

    await prisma.staffRoleGroup.delete({ where: { id: groupId } });
  },

  async listStaff(ownerUserId: number) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const users = await prisma.user.findMany({
      where: {
        role: "MERCHANT",
        OR: [{ id: merchant.ownerId }, { merchantId: merchant.id }],
      },
      orderBy: [{ id: "asc" }],
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        staffRole: true,
        accountStatus: true,
        createdAt: true,
        staffRoleGroup: { select: { id: true, name: true } },
        branchAssignments: {
          select: { branch: { select: { id: true, name: true, code: true, status: true } } },
          orderBy: { id: "asc" },
        },
      },
    });
    return users.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      phone: user.phone,
      staffRole: user.staffRole ?? (user.id === merchant.ownerId ? "OWNER" : "CASHIER"),
      isOwner: user.id === merchant.ownerId || user.staffRole === "OWNER",
      accountStatus: user.accountStatus,
      staffRoleGroup: user.staffRoleGroup,
      branches: user.branchAssignments.map((item) => item.branch),
      createdAt: user.createdAt.toISOString(),
    }));
  },

  async createStaff(ownerUserId: number, input: CreateStaffInput) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const roleGroup = await prisma.staffRoleGroup.findFirst({
      where: { id: input.staffRoleGroupId, merchantId: merchant.id },
      select: { id: true, name: true },
    });
    if (!roleGroup) throw new HttpError(400, "INVALID_ROLE_GROUP_ID");
    await assertValidBranchIds(merchant.id, input.branchIds);

    const passwordHash = await hashPassword(input.password);
    try {
      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: input.email,
            name: input.name,
            phone: input.phone,
            passwordHash,
            role: "MERCHANT",
            staffRole: input.staffRole,
            merchantId: merchant.id,
            staffRoleGroupId: roleGroup.id,
            accountStatus: "ACTIVE",
          },
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            staffRole: true,
            accountStatus: true,
            createdAt: true,
          },
        });
        if (input.branchIds.length > 0) {
          await tx.branchAssignment.createMany({
            data: input.branchIds.map((branchId) => ({ userId: user.id, branchId })),
          });
        }
        const assignments = await tx.branchAssignment.findMany({
          where: { userId: user.id },
          select: { branch: { select: { id: true, name: true, code: true, status: true } } },
        });
        return {
          ...user,
          isOwner: false,
          staffRoleGroup: roleGroup,
          branches: assignments.map((item) => item.branch),
          createdAt: user.createdAt.toISOString(),
        };
      });
      return created;
    } catch (error) {
      if (isUniqueConstraintError(error)) throw new HttpError(409, "EMAIL_TAKEN");
      throw error;
    }
  },

  async updateStaff(ownerUserId: number, staffId: number, input: UpdateStaffInput) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const existing = await prisma.user.findFirst({
      where: {
        id: staffId,
        role: "MERCHANT",
        OR: [{ id: merchant.ownerId }, { merchantId: merchant.id }],
      },
      select: { id: true, staffRole: true },
    });
    if (!existing) throw new HttpError(404, "STAFF_NOT_FOUND");
    if (existing.id === merchant.ownerId || existing.staffRole === "OWNER") {
      throw new HttpError(403, "CANNOT_MODIFY_OWNER");
    }

    if (input.staffRoleGroupId !== undefined) {
      const group = await prisma.staffRoleGroup.findFirst({
        where: { id: input.staffRoleGroupId, merchantId: merchant.id },
        select: { id: true },
      });
      if (!group) throw new HttpError(400, "INVALID_ROLE_GROUP_ID");
    }
    if (input.branchIds !== undefined) {
      await assertValidBranchIds(merchant.id, input.branchIds);
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: staffId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.staffRole !== undefined ? { staffRole: input.staffRole } : {}),
          ...(input.staffRoleGroupId !== undefined ? { staffRoleGroupId: input.staffRoleGroupId } : {}),
          ...(input.accountStatus !== undefined ? { accountStatus: input.accountStatus } : {}),
        },
      });
      if (input.branchIds !== undefined) {
        await tx.branchAssignment.deleteMany({ where: { userId: staffId } });
        if (input.branchIds.length > 0) {
          await tx.branchAssignment.createMany({
            data: input.branchIds.map((branchId) => ({ userId: staffId, branchId })),
          });
        }
      }
      return tx.user.findUniqueOrThrow({
        where: { id: staffId },
        select: {
          id: true,
          email: true,
          name: true,
          phone: true,
          staffRole: true,
          accountStatus: true,
          createdAt: true,
          staffRoleGroup: { select: { id: true, name: true } },
          branchAssignments: {
            select: { branch: { select: { id: true, name: true, code: true, status: true } } },
            orderBy: { id: "asc" },
          },
        },
      });
    });

    if (
      input.staffRoleGroupId !== undefined ||
      input.staffRole !== undefined ||
      input.accountStatus !== undefined
    ) {
      await authRepository.revokeUserRefreshSessions(staffId);
    }

    return {
      id: updated.id,
      email: updated.email,
      name: updated.name,
      phone: updated.phone,
      staffRole: updated.staffRole,
      isOwner: false,
      accountStatus: updated.accountStatus,
      staffRoleGroup: updated.staffRoleGroup,
      branches: updated.branchAssignments.map((item) => item.branch),
      createdAt: updated.createdAt.toISOString(),
    };
  },

  async resetStaffPassword(ownerUserId: number, staffId: number, newPassword: string) {
    const merchant = await resolveOwnedMerchant(ownerUserId);
    const existing = await prisma.user.findFirst({
      where: {
        id: staffId,
        role: "MERCHANT",
        OR: [{ id: merchant.ownerId }, { merchantId: merchant.id }],
      },
      select: { id: true, staffRole: true },
    });
    if (!existing) throw new HttpError(404, "STAFF_NOT_FOUND");
    if (existing.id === merchant.ownerId || existing.staffRole === "OWNER") {
      throw new HttpError(403, "CANNOT_MODIFY_OWNER");
    }
    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({ where: { id: staffId }, data: { passwordHash } });
    await authRepository.revokeUserRefreshSessions(staffId);
  },
};
