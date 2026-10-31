import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => route.abort());
});

test("supports keyboard navigation and restores focus after closing a dish dialog", async ({
  page,
}) => {
  await page.goto("/");
  const firstDish = page.locator(".gal-card").first();
  await expect(firstDish).toBeVisible();
  await firstDish.focus();
  await page.keyboard.press("Enter");

  const dialog = page.locator("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(firstDish).toBeFocused();
});

test("renders the menu and order controls on a mobile viewport", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tonight's menu" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Order ahead/ })).toBeVisible();
  await expect(page.locator("body")).not.toHaveCSS("overflow-x", "visible");
});

test("keeps the initial page load within the interaction budget", async ({ page }) => {
  await page.goto("/");
  const loadDuration = await page.evaluate(
    () => performance.getEntriesByType("navigation")[0]?.duration ?? 0,
  );
  expect(loadDuration).toBeLessThan(5000);
});
