import assert from "node:assert/strict";

import { adminAccountControlsEnabled, isAccountManagementAllowed } from "../src/lib/admin-account-controls";

const keys = ["NODE_ENV", "STRIPE_SECRET_KEY", "PREMIUM_GIFTS_ENABLED", "ADMIN_ACCOUNT_CONTROLS_ENABLED", "ADMIN_ACCOUNT_ALLOW_ALL_TEST_MODE", "ADMIN_ACCOUNT_TEST_USER_IDS"] as const;
const original = new Map(keys.map((key) => [key, process.env[key]]));
try {
  Object.assign(process.env, {
    NODE_ENV: "development", STRIPE_SECRET_KEY: "sk_test_example", PREMIUM_GIFTS_ENABLED: "true",
    ADMIN_ACCOUNT_CONTROLS_ENABLED: "true", ADMIN_ACCOUNT_ALLOW_ALL_TEST_MODE: "false",
    ADMIN_ACCOUNT_TEST_USER_IDS: "test-user",
  });
  assert.equal(adminAccountControlsEnabled(), true);
  assert.equal(isAccountManagementAllowed("test-user"), true);
  assert.equal(isAccountManagementAllowed("other-user"), false);
  process.env.ADMIN_ACCOUNT_ALLOW_ALL_TEST_MODE = "true";
  assert.equal(isAccountManagementAllowed("other-user"), true);
  process.env.STRIPE_SECRET_KEY = "sk_live_example";
  assert.equal(isAccountManagementAllowed("other-user"), false);
  Object.assign(process.env, { NODE_ENV: "production", STRIPE_SECRET_KEY: "sk_test_example" });
  assert.equal(isAccountManagementAllowed("other-user"), false);
  console.log("Gestión de cuentas: banderas de prueba y acceso limitado comprobados.");
} finally {
  for (const [key, value] of original) {
    if (value === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: value });
  }
}
