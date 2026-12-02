import { prisma } from "../../../lib/prisma.js";
import { PERMISSION_KEYS, sanitizePermissions } from "../../merchants/rbac/rbac.permissions.js";
import type { AuthenticatedUser, LoginIdentity, MerchantDto, UserDto } from "./auth.types.js";

const userSelection = {
  id: true,
  email: true,
  name: true,
  role: true,
  staffRole: true,
  merchantId: true,
  accountStatus: true,
  merchant: { select: { id: true, ownerId: true, name: true, slug: true, isActive: true } },
  staffMerchant: { select: { id: true, ownerId: true, name: true, slug: true, isActive: true } },
  staffRoleGroup: { select: { id: true, name: true, permissions: true } },
  branchAssignments: {
    select: { branch: { select: { id: true, name: true, code: true, status: true } } },
    orderBy: { id: "asc" as const },
  },
} as const;

type SelectedAuthUser = {
  id: number;
  email: string;
  name: string | null;
  role: UserDto["role"];
  staffRole: UserDto["staffRole"];
  merchantId: number | null;
  accountStatus: UserDto["accountStatus"];
  merchant: { id: number; ownerId: number; name: string; slug: string; isActive: boolean } | null;
  staffMerchant: { id: number; ownerId: number; name: string; slug: string; isActive: boolean } | null;
  staffRoleGroup: { id: number; name: string; permissions: unknown } | null;
  branchAssignments: Array<{ branch: { id: number; name: string; code: string; status: string } }>;
};

function resolveMerchant(user: SelectedAuthUser): (MerchantDto & { ownerId: number }) | null {
  return user.merchant ?? user.staffMerchant ?? null;
}

function toUserDto(user: SelectedAuthUser): UserDto {
  const merchant = resolveMerchant(user);
  const isMerchant = user.role === "MERCHANT";
  const isOwner = isMerchant && (merchant?.ownerId === user.id || user.staffRole === "OWNER");
  const permissions = isMerchant
    ? isOwner
      ? [...PERMISSION_KEYS]
      : sanitizePermissions(user.staffRoleGroup?.permissions)
    : [];

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    staffRole: user.staffRole,
    isOwner,
    permissions,
    staffRoleGroup: user.staffRoleGroup ? { id: user.staffRoleGroup.id, name: user.staffRoleGroup.name } : null,
    branches: user.branchAssignments
      .filter((item) => item.branch.status === "ACTIVE")
      .map((item) => ({ id: item.branch.id, name: item.branch.name, code: item.branch.code })),
    accountStatus: user.accountStatus,
    isActive: user.accountStatus === "ACTIVE",
  };
}

export const authRepository = {
  async createRefreshSession(input: { userId: number; familyId: string; tokenHash: string; expiresAt: Date }) {
    return prisma.refreshSession.create({ data: input, select: { id: true } });
  },

  async findRefreshSession(tokenHash: string) {
    return prisma.refreshSession.findUnique({
      where: { tokenHash },
      select: { id: true, userId: true, familyId: true, expiresAt: true, revokedAt: true },
    });
  },

  async rotateRefreshSession(input: {
    currentId: number;
    userId: number;
    familyId: string;
    tokenHash: string;
    expiresAt: Date;
    now: Date;
  }): Promise<boolean> {
    return prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshSession.updateMany({
        where: { id: input.currentId, revokedAt: null, expiresAt: { gt: input.now } },
        data: { revokedAt: input.now },
      });
      if (revoked.count !== 1) return false;

      const replacement = await tx.refreshSession.create({
        data: {
          userId: input.userId,
          familyId: input.familyId,
          tokenHash: input.tokenHash,
          expiresAt: input.expiresAt,
        },
        select: { id: true },
      });
      await tx.refreshSession.update({
        where: { id: input.currentId },
        data: { replacedById: replacement.id },
      });
      return true;
    }, { isolationLevel: "Serializable" });
  },

  async revokeRefreshFamily(familyId: string, now = new Date()): Promise<void> {
    await prisma.refreshSession.updateMany({ where: { familyId, revokedAt: null }, data: { revokedAt: now } });
  },

  async revokeUserRefreshSessions(userId: number, now = new Date()): Promise<void> {
    await prisma.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } });
  },

  async createMember(email: string, passwordHash: string): Promise<UserDto> {
    const user = await prisma.user.create({
      data: { email, passwordHash, role: "MEMBER", accountStatus: "ACTIVE" },
      select: userSelection,
    });
    return toUserDto(user);
  },

  async findByEmail(email: string): Promise<LoginIdentity | null> {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        ...userSelection,
        passwordHash: true,
      },
    });
    if (!user) return null;
    const merchant = resolveMerchant(user);
    return {
      user: toUserDto(user),
      passwordHash: user.passwordHash,
      merchant: merchant ? { id: merchant.id, name: merchant.name, slug: merchant.slug, isActive: merchant.isActive } : null,
    };
  },

  async findUser(userId: number): Promise<AuthenticatedUser | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: userSelection,
    });
    if (!user) return null;
    const merchant = resolveMerchant(user);
    return {
      ...toUserDto(user),
      merchantId: merchant?.id ?? user.merchantId ?? null,
      merchantIsActive: merchant?.isActive ?? null,
    };
  },
};
