import { expect, test } from "@playwright/test";

test("filters update the table, the map and the URL", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Quad").check();
  await expect(page.locator("#count")).toHaveText("80 of 363 systems");
  await expect(page.locator("tbody tr:visible")).toHaveCount(80);
  await expect(page.locator("[data-point]:visible")).toHaveCount(80);
  await page.reload();
  await expect(page.locator("#count")).toHaveText("80 of 363 systems");
});

test("lens page shows data and references", async ({ page }) => {
  await page.goto("/lens/q0957p561/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Q0957+561");
  await expect(page.getByText("−417.0")).toBeVisible();
  await expect(page.getByRole("link", { name: "Walsh et al. 1979" })).toBeVisible();
});
