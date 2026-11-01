import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  await page.route("https://**/*", (route) => route.abort());
  await page.route("**/api/menu", (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify([
        {
          id: "dish-accessibility-test",
          name: "Ember beetroot",
          description: "Roasted beetroot with goat cheese",
          category: "start",
          price: 11,
          dietaryTags: ["V"],
        },
      ]),
    }),
  );
});

test("opens a dish dialog and restores focus after closing it", async ({
  page,
}, testInfo) => {
  const isMobile = testInfo.project.use.isMobile === true;
  await page.goto("/");
  const firstDish = page.locator(".gal-card").first();
  await expect(firstDish).toContainText("Ember beetroot");
  await expect(firstDish).toBeVisible();
  await firstDish.focus();
  await firstDish.click();

  const dialog = page.locator("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  if (isMobile) {
    await dialog.getByRole("button", { name: "Close" }).click();
  } else {
    await page.keyboard.press("Escape");
  }
  await expect(dialog).toBeHidden();
  if (!isMobile) await expect(firstDish).toBeFocused();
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
    () =>
      performance.getEntriesByType("navigation")[0]?.domContentLoadedEventEnd ?? 0,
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

test("has no serious or critical axe violations while the dish dialog is open", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator(".gal-card").first().click();
  await expect(page.locator("dialog")).toBeVisible();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(
    results.violations.filter((violation) =>
      ["critical", "serious"].includes(violation.impact),
    ),
  ).toEqual([]);
});
