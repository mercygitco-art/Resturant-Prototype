import { expect, test } from "@playwright/test";

test("renders the menu and opens a dish dialog", async ({ page }) => {
  await page.route("https://**/*", (route) => route.abort());
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Tonight's menu" })).toBeVisible();
  await page.locator(".gal-card").first().click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.locator("dialog").getByRole("button", { name: "Close" })).toBeVisible();
});
