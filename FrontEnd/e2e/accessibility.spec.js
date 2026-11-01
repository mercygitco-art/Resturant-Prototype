import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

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

test("has no serious or critical axe violations on the public landing page", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Tonight's menu" })).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact),
    ),
  ).toEqual([]);
});
