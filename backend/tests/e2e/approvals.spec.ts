import { test, expect } from "@playwright/test";

test("admin reviews a pending captain and restricted admins cannot review", async ({
  page,
}) => {
  let approved = false;
  let canReview = true;
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/api/**", async (route) => {
    const url = new URL(route.request().url());
    let body: unknown = {};
    if (url.pathname === "/api/auth/me")
      body = {
        id: "admin-test",
        name: "Reviewer",
        email: "reviewer@example.test",
        active: true,
        superAdmin: false,
        roles: [],
        permissions: canReview
          ? ["captains.view", "captains.approve"]
          : ["captains.view"],
      };
    if (url.pathname === "/api/demo/status") body = { enabled: false };
    if (url.pathname === "/api/captains")
      body =
        approved && url.searchParams.get("status") === "pending"
          ? []
          : [
              {
                id: "c6ba7dcc-5ac6-4e57-966b-247ba9ee1429",
                name: "Test Captain",
                phone: "9876500011",
                city: "Chennai",
                vehicle: { plate: "TEST" },
                approval: {
                  status: approved ? "approved" : "pending",
                  version: approved ? 1 : 0,
                },
              },
            ];
    if (url.pathname.endsWith("/review")) {
      expect(route.request().postDataJSON()).toEqual({
        status: "approved",
        version: 0,
        reason: "Registration verified",
      });
      approved = true;
    }
    await route.fulfill({ json: body });
  });
  await page.goto("/captains");
  await expect(
    page.getByRole("heading", { name: "Captain approvals" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Review captain", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Approve", exact: true }),
  ).toBeDisabled();
  await page.getByLabel("Review reason").fill("Registration verified");
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(page.getByText("No captains in this status.")).toBeVisible();
  await page.getByLabel("Status", { exact: true }).selectOption("approved");
  await expect(page.getByText("Approval approved")).toBeVisible();
  canReview = false;
  approved = false;
  await page.reload();
  await page.getByLabel("Status", { exact: true }).selectOption("pending");
  await expect(
    page.getByRole("heading", { name: "Test Captain" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Review captain", exact: true }),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
