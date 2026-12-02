import type { RequestHandler } from "express";
import { readAccessToken } from "../lib/access-token.js";
import { HttpError } from "../lib/http-error.js";
import type { PermissionKey } from "../modules/merchants/rbac/rbac.permissions.js";
import { authRepository } from "../modules/platform/auth/auth.repository.js";
import type { AuthenticatedUser, UserDto } from "../modules/platform/auth/auth.types.js";

declare global {
  namespace Express {
    interface Locals {
      user: AuthenticatedUser;
    }
  }
}

export const authenticate: RequestHandler = async (request, response, next) => {
  const authorization = request.header("authorization");
  if (!authorization?.startsWith("Bearer ")) throw new HttpError(401, "UNAUTHORIZED");
  let userId: number;
  try {
    userId = await readAccessToken(authorization.slice(7));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(401, "UNAUTHORIZED");
  }

  const user = await authRepository.findUser(userId);
  if (!user) throw new HttpError(401, "UNAUTHORIZED");
  if (user.accountStatus === "SUSPENDED") throw new HttpError(403, "ACCOUNT_SUSPENDED");
  if (user.accountStatus === "BANNED") throw new HttpError(403, "ACCOUNT_BANNED");
  if (user.accountStatus === "PENDING_APPROVAL") throw new HttpError(403, "MERCHANT_PENDING");
  if (user.accountStatus === "REJECTED") throw new HttpError(403, "MERCHANT_REJECTED");
  if (!user.isActive) throw new HttpError(403, "ACCOUNT_INACTIVE");
  if (user.role === "MERCHANT" && user.merchantIsActive !== true) {
    throw new HttpError(403, "MERCHANT_NOT_ACTIVE");
  }
  response.locals.user = user;
  next();
};

export function requireRole(role: UserDto["role"]): RequestHandler {
  return (_request, response, next) => {
    if (response.locals.user?.role !== role) throw new HttpError(403, "FORBIDDEN");
    next();
  };
}

export function requireOwner(): RequestHandler {
  return (_request, response, next) => {
    const user = response.locals.user;
    if (user?.role !== "MERCHANT" || user.isOwner !== true) {
      throw new HttpError(403, "OWNER_REQUIRED");
    }
    next();
  };
}

export function requirePermission(...anyOf: PermissionKey[]): RequestHandler {
  return (_request, response, next) => {
    const user = response.locals.user;
    if (user?.role !== "MERCHANT") throw new HttpError(403, "FORBIDDEN");
    if (user.isOwner === true) return next();
    const granted = user.permissions ?? [];
    if (anyOf.some((key) => granted.includes(key))) return next();
    throw new HttpError(403, "PERMISSION_DENIED");
  };
}
