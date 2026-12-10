import { defineConfig } from "@playwright/test";
import base from "./playwright.config.js";
const servers = base.webServer as {
  command: string;
  url: string;
  timeout: number;
  env?: Record<string, string>;
  cwd?: string;
}[];
export default defineConfig({
  ...base,
  testMatch: "demo.spec.ts",
  timeout: 60000,
  webServer: servers.map((server, i) =>
    i === 0 ? { ...server, env: { ...server.env, DEMO_MODE: "true" } } : server,
  ),
});
