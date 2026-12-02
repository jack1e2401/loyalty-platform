import { describe, expect, it } from "vitest";
import { hasMerchantPermission, isMerchantOwner } from "../../../../apps/frontend/src/features/auth/RequireRole";
import type { BackendUserDto } from "../../../../apps/frontend/src/api/contracts/auth";

describe("Frontend RBAC permission helpers", () => {
  it("treats owner and legacy merchant users without permissions array as owner", () => {
    const owner: BackendUserDto = {
      id: 1,
      email: "owner@store.vn",
      role: "MERCHANT",
      staffRole: "OWNER",
      isOwner: true,
      permissions: ["orders.view"],
      isActive: true,
    };
    const legacy: BackendUserDto = {
      id: 2,
      email: "legacy@store.vn",
      role: "MERCHANT",
      isActive: true,
    };
    expect(isMerchantOwner(owner)).toBe(true);
    expect(hasMerchantPermission(owner, "loyalty.publish")).toBe(true);
    expect(isMerchantOwner(legacy)).toBe(true);
    expect(hasMerchantPermission(legacy, "analytics.view")).toBe(true);
  });

  it("enforces granted permissions for staff accounts", () => {
    const cashier: BackendUserDto = {
      id: 3,
      email: "cashier@store.vn",
      role: "MERCHANT",
      staffRole: "CASHIER",
      isOwner: false,
      permissions: ["orders.view", "orders.fulfill_reward"],
      isActive: true,
    };
    expect(isMerchantOwner(cashier)).toBe(false);
    expect(hasMerchantPermission(cashier, "orders.view")).toBe(true);
    expect(hasMerchantPermission(cashier, "refunds.review", "orders.fulfill_reward")).toBe(true);
    expect(hasMerchantPermission(cashier, "loyalty.publish")).toBe(false);
  });

  it("denies member users from merchant permissions", () => {
    const member: BackendUserDto = {
      id: 4,
      email: "member@store.vn",
      role: "MEMBER",
      isActive: true,
    };
    expect(isMerchantOwner(member)).toBe(false);
    expect(hasMerchantPermission(member, "orders.view")).toBe(false);
  });
});
