import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_ROLE_GROUPS,
  PERMISSION_KEYS,
  PERMISSION_MATRIX,
  isValidPermissionKey,
  sanitizePermissions,
} from "../../../apps/backend/src/modules/merchants/rbac/rbac.permissions.js";

test("PERMISSION_MATRIX covers valid PERMISSION_KEYS without unknown keys", () => {
  const matrixKeys = new Set<string>();
  for (const row of PERMISSION_MATRIX) {
    for (const keys of Object.values(row.actions)) {
      for (const key of keys ?? []) {
        assert.equal(isValidPermissionKey(key), true, `Unknown key in matrix: ${key}`);
        matrixKeys.add(key);
      }
    }
  }
  assert.equal(matrixKeys.size, PERMISSION_KEYS.length);
});

test("sanitizePermissions filters invalid entries and deduplicates keys", () => {
  const result = sanitizePermissions([
    "orders.view",
    "orders.view",
    "rbac.manage",
    123,
    null,
    "refunds.review",
  ]);
  assert.deepEqual(result, ["orders.view", "refunds.review"]);
});

test("DEFAULT_ROLE_GROUPS contain only valid permissions", () => {
  assert.equal(DEFAULT_ROLE_GROUPS.length >= 2, true);
  for (const group of DEFAULT_ROLE_GROUPS) {
    assert.equal(group.permissions.length > 0, true);
    for (const key of group.permissions) {
      assert.equal(isValidPermissionKey(key), true);
    }
  }
});
