import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

const apiBaseUrl = "http://127.0.0.1:5081";
const adminCredentials = {
  username: "e2e-admin",
  password: "e2e-test-password-that-is-long",
};

async function createStaffAccount(request, username) {
  const loginResponse = await request.post(`${apiBaseUrl}/api/admin/auth/token`, {
    data: adminCredentials,
  });
  expect(loginResponse.status()).toBe(200);
  const { accessToken } = await loginResponse.json();

  const createResponse = await request.post(`${apiBaseUrl}/api/admin/accounts`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    data: {
      username,
      password: "temporary-password-123",
      role: "Staff",
    },
  });
  expect(createResponse.status()).toBe(201);
}

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => route.abort());
});

test("admin signs in and creates a real staff account", async ({ page }) => {
  const username = `evening-${randomUUID().slice(0, 8)}`;
  const menuResponsePromise = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/menu",
  );
  await page.goto("/");
  const menuResponse = await menuResponsePromise;
  expect(menuResponse.status()).toBe(200);
  expect(await menuResponse.json()).not.toHaveLength(0);

  await page.getByRole("link", { name: "Staff", exact: true }).click();
  await page.getByLabel("Username").fill(adminCredentials.username);
  await page.getByLabel("Password").fill(adminCredentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();

  await page.getByRole("button", { name: "accounts" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Temporary password").fill("temporary-password-123");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByRole("heading", { name: username })).toBeVisible();
  await expect(page.getByText("Staff account created.")).toBeVisible();
});

test("staff accounts do not see admin-only tools", async ({ page, request }) => {
  const username = `staff-${randomUUID().slice(0, 8)}`;
  await createStaffAccount(request, username);

  await page.goto("/");
  await page.getByRole("link", { name: "Staff", exact: true }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill("temporary-password-123");
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page.getByRole("button", { name: "reservations" })).toBeVisible();
  await expect(page.getByRole("button", { name: "orders" })).toBeVisible();
  await expect(page.getByRole("button", { name: "menu" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "accounts" })).toHaveCount(0);
});
