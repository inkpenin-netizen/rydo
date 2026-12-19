import "dotenv/config";
import { defineConfig } from "@playwright/test";
import { newToken } from "./src/security.js";
const url = process.env.TEST_DATABASE_URL;
if (!url || !new URL(url).pathname.endsWith("_test"))
  throw new Error("E2E requires an isolated TEST_DATABASE_URL ending in _test");
export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "admin.spec.ts",
  workers: 1,
  timeout: 30000,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "node dist/index.js",
      url: "http://localhost:4100/health",
      timeout: 30000,
      env: {
        DATABASE_URL: url,
        JWT_SECRET: newToken(),
        ADMIN_ORIGIN: "http://localhost:3000",
        NODE_ENV: "test",
        PORT: "4100",
        FIREBASE_ENABLED: "false",
        DEMO_MODE: "false",
      },
    },
    {
      command: "npm.cmd start -- --hostname localhost --port 3000",
      cwd: "../admin/admin-frontend",
      env: { NODE_ENV: "production", PORT: "3000", API_PROXY_TARGET: "http://localhost:4100" },
      url: "http://localhost:3000/login",
      timeout: 60000,
    },
  ],
});
