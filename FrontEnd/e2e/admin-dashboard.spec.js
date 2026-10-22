import { expect, test } from "@playwright/test";

const adminAccount = {
  id: "admin-id",
  username: "restaurant-admin",
  role: "Admin",
  isActive: true,
  createdAtUtc: "2026-01-01T00:00:00Z",
};

async function installApiMocks(page, loginRole = "Admin") {
  const accounts = [adminAccount];

  await page.route("https://**/*", (route) => route.abort());
  await page.route("**/api/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    let status = 200;
    let result = {};

    if (url.pathname === "/api/menu") {
      result = [{
        id: "dish-id",
        name: "Charred sourdough",
        description: "Cultured butter",
        category: "start",
        price: 6,
        dietaryTags: ["V"],
        isAvailable: true,
      }];
    } else if (url.pathname === "/api/reservations/availability") {
      result = [{ time: "6:00 pm", available: true }];
    } else if (url.pathname === "/api/admin/auth/token" && method === "POST") {
      result = {
        accessToken: "browser-test-token",
        expiresAtUtc: new Date(Date.now() + 60_000).toISOString(),
        accountId: "admin-id",
        username: "restaurant-admin",
        role: loginRole,
      };
    } else if (url.pathname === "/api/admin/menu") {
      result = [];
    } else if (url.pathname === "/api/admin/reservations"
      || url.pathname === "/api/admin/orders") {
      result = [];
    } else if (url.pathname === "/api/admin/accounts" && method === "GET") {
      result = accounts;
    } else if (url.pathname === "/api/admin/accounts" && method === "POST") {
      const body = request.postDataJSON();
      const account = {
        ...body,
        id: "staff-id",
        isActive: true,
        createdAtUtc: "2026-01-01T00:00:00Z",
      };
      accounts.push(account);
      status = 201;
      result = account;
    } else {
      status = 204;
      result = undefined;
    }

    await route.fulfill({
      status,
      ...(result === undefined
        ? {}
        : { contentType: "application/json", body: JSON.stringify(result) }),
    });
  });
}

test("admin signs in and creates an individual staff account", async ({ page }) => {
  await installApiMocks(page);
  await page.goto("/");
  await page.getByRole("link", { name: "Staff", exact: true }).click();
  await page.getByLabel("Username").fill("restaurant-admin");
  await page.getByLabel("Password").fill("a-strong-test-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await page.getByRole("button", { name: "accounts" }).click();
  await page.getByLabel("Username").fill("evening-staff");
  await page.getByLabel("Temporary password").fill("temporary-password-123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: "evening-staff" })).toBeVisible();
  await expect(page.getByText("Staff account created.")).toBeVisible();
});

test("staff accounts do not see admin-only tools", async ({ page }) => {
  await installApiMocks(page, "Staff");
  await page.goto("/");
  await page.getByRole("link", { name: "Staff", exact: true }).click();
  await page.getByLabel("Username").fill("evening-staff");
  await page.getByLabel("Password").fill("a-strong-test-password");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("button", { name: "reservations" })).toBeVisible();
  await expect(page.getByRole("button", { name: "orders" })).toBeVisible();
  await expect(page.getByRole("button", { name: "menu" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "accounts" })).toHaveCount(0);
});
