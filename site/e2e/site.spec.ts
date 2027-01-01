import { expect, test } from "@playwright/test";

test("filters update the gallery, the map and the URL", async ({ page }) => {
  await page.goto("/");
  await page.getByText("Quad", { exact: true }).click();
  await expect(page.locator("#count")).toHaveText("80 lenses");
  await expect(page.locator("[data-tile]:visible")).toHaveCount(60);
  await expect(page.locator("[data-point]:not(.faded)")).toHaveCount(80);
  await page.reload();
  await expect(page.locator("#count")).toHaveText("80 lenses");
});

test("dragging on a chart selects lenses, and a thumbnail opens its details", async ({ page }) => {
  await page.goto("/?view=zz");
  const plot = (await page.locator("#plot").boundingBox())!;
  await page.mouse.move(plot.x + plot.width * 0.4, plot.y + plot.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(plot.x + plot.width * 0.7, plot.y + plot.height * 0.6, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator("#count")).toHaveText(/^\d+ lenses selected$/);
  await expect(page).toHaveURL(/box=zz/);
  const tile = page.locator("[data-tile]:visible").first();
  const slug = await tile.getAttribute("data-tile");
  await tile.click();
  await expect(page.getByRole("link", { name: "Open full record" })).toHaveAttribute("href", `/lens/${slug}/`);
});

test("night light is kept on other pages", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Night light" }).click();
  await page.goto("/about/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "night");
});

test("lens page shows data and references", async ({ page }) => {
  await page.goto("/lens/q0957p561/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Q0957+561");
  await expect(page.getByText("−417.0")).toBeVisible();
  await expect(page.getByRole("link", { name: "Walsh et al. 1979" })).toBeVisible();
});
