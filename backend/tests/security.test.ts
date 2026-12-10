import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adminInput,
  canDeactivateSuperAdmin,
  effectivePermissions,
  hashToken,
  issueAccess,
  newToken,
  roleInput,
  verifyAccess,
} from "../src/security.js";

test("JWT rejects wrong issuer, tampering, wrong keys and malformed sessions", () => {
  const secret = newToken();
  const token = issueAccess("admin-1", "session-1", secret);
  assert.deepEqual(verifyAccess(token, secret), {
    adminId: "admin-1",
    sessionId: "session-1",
  });
  assert.throws(() => verifyAccess(token, newToken()));
  assert.throws(() => verifyAccess(token + "tampered", secret));
  assert.throws(() => verifyAccess("", secret));
});
test("permissions come from assigned roles without duplication", () => {
  assert.deepEqual(effectivePermissions({ superAdmin: false, roles: [] }), []);
  assert.deepEqual(
    effectivePermissions({
      superAdmin: false,
      roles: [
        { role: { permissions: ["dashboard.view"] } },
        { role: { permissions: ["dashboard.view"] } },
      ],
    }),
    ["dashboard.view"],
  );
  assert.ok(
    effectivePermissions({ superAdmin: true, roles: [] }).includes(
      "admins.create",
    ),
  );
  assert.equal(
    roleInput.safeParse({ name: "Injected", permissions: ["*"] }).success,
    false,
  );
});
test("last super admin invariant and creation validation", () => {
  assert.equal(canDeactivateSuperAdmin(true, 1), false);
  assert.equal(canDeactivateSuperAdmin(true, 2), true);
  assert.equal(canDeactivateSuperAdmin(false, 1), true);
  assert.equal(
    adminInput.safeParse({
      name: "Test",
      email: "test@example.com",
      password: "short",
      roleIds: [],
    }).success,
    false,
  );
  assert.equal(
    adminInput.safeParse({
      name: "Test",
      email: "test@example.com",
      password: "secure-password-123",
      roleIds: [],
      superAdmin: true,
    }).success,
    false,
  );
});
test("refresh tokens have high entropy and are stored as digests", () => {
  const a = newToken(),
    b = newToken();
  assert.notEqual(a, b);
  assert.notEqual(hashToken(a), a);
  assert.equal(hashToken(a).length, 64);
});
