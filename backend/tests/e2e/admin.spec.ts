import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import bcrypt from "bcryptjs";
import { newToken } from "../../src/security.js";
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL }),
});
const suffix = newToken().slice(0, 8).toLowerCase(),
  email = `browser-${suffix}@example.com`,
  password = newToken();
test.beforeAll(async () => {
  await db.admin.create({
    data: {
      email,
      name: "Browser Test Admin",
      superAdmin: true,
      passwordHash: await bcrypt.hash(password, 4),
    },
  });
});
test.afterAll(async () => {
  await db.$disconnect();
});

test("unified captain pages load from the same authenticated API", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Operations overview" })).toBeVisible();
  for (const [route, heading, endpoint] of [
    ["/captains", "App riders", "/api/admin/captains"],
    ["/delivery", "Orders & deliveries", "/api/admin/delivery"],
    ["/captain-support", "App support", "/api/admin/captain-support"],
  ]) {
    const response = page.waitForResponse(r => new URL(r.url()).pathname === endpoint && r.request().method() === "GET");
    await page.goto(route);
    expect((await response).status()).toBe(200);
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    await expect(page.locator("main section [role=alert]")).toHaveCount(0);
  }
});
test("admin changes pickup radius and switches the distance filter off", async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Operations overview' })).toBeVisible();
  await page.goto('/delivery');
  await page.getByRole('button', { name: 'Pickup radius', exact: true }).click();
  const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Live deliveries', exact: true }) });
  await expect(form.getByLabel('live pickup radius in metres')).toHaveValue('5000');
  await form.getByLabel('live pickup radius in metres').fill('7000');
  await form.getByRole('button', { name: 'Save radius settings' }).click();
  await expect(form.getByRole('status')).toHaveText('Radius settings saved.');
  await page.reload();
  await page.getByRole('button', { name: 'Pickup radius', exact: true }).click();
  await expect(form.getByLabel('live pickup radius in metres')).toHaveValue('7000');
  await form.getByRole('checkbox').uncheck();
  await form.getByRole('button', { name: 'Save radius settings' }).click();
  await expect(form.getByText('Saved: Distance filter off', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Pickup radius', exact: true }).click();
  await expect(form.getByRole('checkbox')).not.toBeChecked();
  await form.getByRole('checkbox').check();
  await form.getByLabel('live pickup radius in metres').fill('5000');
  await form.getByRole('button', { name: 'Save radius settings' }).click();
  await expect(form.getByText('Saved: Within 5 km of pickup', { exact: true })).toBeVisible();
});

test("admin creates a role, a restricted account and a notification draft", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Operations overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Roles & permissions" }).click();
  await page.getByRole("button", { name: "Create role", exact: true }).click();
  await page.getByLabel("Role name").fill(`Browser Viewer ${suffix}`);
  await page.getByLabel("dashboard / view").check();
  await page.getByRole("button", { name: "Save role" }).click();
  await expect(
    page.getByRole("heading", { name: `Browser Viewer ${suffix}` }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Admin management" }).click();
  await page.getByRole("button", { name: "Add admin" }).click();
  await page.getByLabel("Full name").fill("Restricted Browser Viewer");
  await page.getByLabel("Email", { exact: true }).fill(`viewer-${email}`);
  await page.getByLabel("Temporary password").fill(password);
  await page.getByLabel(`Browser Viewer ${suffix}`).check();
  await page.getByRole("button", { name: "Create administrator" }).click();
  await expect(
    page.getByText(`viewer-${email}`, { exact: true }),
  ).toBeVisible();
  await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole("link", { name: "Notifications", exact: true }).click();
  await page.getByRole("link", { name: "Create campaign" }).click();
  await page
    .getByLabel("Internal campaign name")
    .fill(`Browser campaign ${suffix}`);
  await page.getByLabel("Notification title").fill("Training announcement");
  await page
    .getByLabel("Description", { exact: true })
    .fill("Review the updated package handling guidance.");
  await expect(
    page.getByText("Training announcement", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save draft" }).click();
  await expect(
    page.getByRole("heading", { name: `Browser campaign ${suffix}` }),
  ).toBeVisible();
  await expect(page.getByText("DRAFT", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Submit for approval" }).click();
  await expect(
    page.getByText("PENDING APPROVAL", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "Another authorized administrator must approve your campaign.",
    ),
  ).toBeVisible();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Cancel campaign" }).click();
  await expect(page.getByText("CANCELLED", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "test-results/notification-desktop.png",
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(
    page.getByRole("navigation", { name: "Admin navigation" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({
    path: "test-results/notification-mobile.png",
    fullPage: true,
  });
  await page.getByLabel("Account menu").click();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Email address").fill(`viewer-${email}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Operations overview" }),
  ).toBeVisible();
  await page.goto("/admins");
  await expect(
    page.getByRole("heading", { name: "Access denied" }),
  ).toBeVisible();
});
