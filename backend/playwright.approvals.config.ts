import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  testMatch: "approvals.spec.ts",
  workers: 1,
  use: { baseURL: "http://localhost:3100", channel: "chrome" },
  webServer: {
    command: `${process.platform === "win32" ? "npm.cmd" : "npm"} start -- --hostname localhost --port 3100`,
    cwd: "../admin/admin-frontend",
    url: "http://localhost:3100/login",
    timeout: 60000,
  },
});
