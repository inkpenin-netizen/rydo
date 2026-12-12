import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { newToken } from "../../src/security.js";
import { seedWorkspace } from "../../src/demo/seed.js";
import type { Prisma } from "@prisma/client";
const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL }),
  }),
  suffix = newToken().slice(0, 8).toLowerCase(),
  email = `demo-browser-${suffix}@example.test`,
  password = newToken();
test.beforeAll(async () => {
  await db.admin.create({
    data: {
      email,
      name: "Demo Browser Admin",
      superAdmin: true,
      passwordHash: await bcrypt.hash(password, 4),
    },
  });
  const data = seedWorkspace() as unknown as Prisma.InputJsonValue;
  await db.demoWorkspace.upsert({
    where: { id: "sandbox" },
    create: { id: "sandbox", data },
    update: { data },
  });
});
test.afterAll(async () => {
  await db.$disconnect();
});
async function login(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Your operations, at a glance" }),
  ).toBeVisible();
}
test("demo dashboard, every module, pricing, persistence, search and mobile navigation", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await login(page);
  await expect(page.getByText("DEMO MODE", { exact: true })).toBeVisible();
  await expect(page.locator(".metric-card").first()).toBeVisible();
  await expect(page.locator(".recharts-surface").first()).toBeVisible();
  await page.screenshot({
    path: "test-results/demo-dashboard-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.getByLabel("Analytics city").selectOption("Chennai");
  await expect(page.getByLabel("Analytics city")).toHaveValue("Chennai");
  await page.getByLabel("Global search").fill("CPT-1001");
  await page.locator(".search-results").getByRole("link").first().click();
  await expect(
    page.getByRole("heading", { name: "Arun Kumar (Demo)" }),
  ).toBeVisible();
  await page.getByRole("tab", { name: "Delivery history" }).click();
  await expect(page.getByRole("tabpanel").locator("table")).toBeVisible();
  for (const module of [
    "captains",
    "kyc",
    "shops",
    "orders",
    "failed-deliveries",
    "returns",
    "zones",
    "earnings",
    "payments",
    "cod",
    "settlements",
    "incentives",
    "notifications",
    "support",
    "sos",
    "app-config",
    "legal",
    "integrations",
    "health",
    "settings",
    "dashboard-config",
    "analytics",
    "reports",
    "audit",
    "dispatch",
    "tracking",
  ]) {
    await page.goto(`/demo/${module}`);
    await expect(page.locator("main.content h1")).toBeVisible();
    await expect(
      page.getByText("Module unavailable", { exact: true }),
    ).toHaveCount(0);
    await expect(page.locator("main.content .error")).toHaveCount(0);
  }
  await page.goto("/demo/pricing");
  await page.getByLabel("Distance (km)", { exact: true }).fill("5");
  await page.getByRole("button", { name: "Calculate quote" }).click();
  await expect(page.locator(".quote-total strong")).toHaveText("₹60.00");
  await page.goto("/demo/support");
  await page.getByRole("button", { name: "Add support ticket" }).click();
  await page
    .getByLabel("Subject", { exact: true })
    .fill(`Browser demo issue ${suffix}`);
  await page
    .getByLabel("Description", { exact: true })
    .fill("A fictional issue created in the browser test.");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page
    .getByLabel("Search support tickets")
    .fill(`Browser demo issue ${suffix}`);
  await page
    .getByRole("link", { name: `Browser demo issue ${suffix}` })
    .click();
  await expect(
    page.getByRole("heading", { name: `Browser demo issue ${suffix}` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reply", exact: true }).click();
  await page
    .getByLabel("Reply message")
    .fill("We are reviewing your fictional ticket.");
  await page.getByRole("button", { name: "Confirm reply" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await page.getByRole("tab", { name: "Conversation" }).click();
  await expect(
    page.getByText("We are reviewing your fictional ticket.", { exact: true }),
  ).toBeVisible();
  await page.goto("/demo/orders");
  await page.getByRole("button", { name: "Filters", exact: true }).click();
  await page.locator(".filter-options select").nth(1).selectOption("NEW");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  expect((await download).suggestedFilename()).toBe("pickus-demo-orders.csv");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Your operations, at a glance" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("link", { name: "Dispatch centre", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Dispatch centre" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/demo-mobile.png",
    fullPage: true,
  });
  expect(errors).toEqual([]);
});
