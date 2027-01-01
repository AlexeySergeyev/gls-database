import { readFileSync } from "node:fs";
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

test("time delay page filters single delays and opens a lens", async ({ page }) => {
  await page.goto("/delays/");
  await expect(page.locator("#count")).toHaveText("73 lenses, 195 delays");
  await page.getByText("Error below 5%", { exact: true }).click();
  await expect(page.locator("#count")).toHaveText(/, 40 delays$/);
  await page.getByPlaceholder("Lens name").fill("q0957");
  await page.locator("[data-item]:visible").click();
  await expect(page.getByRole("row", { name: "A and B 417.0 2.0" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open full record" })).toHaveAttribute("href", "/lens/q0957p561/");
  await page.getByRole("link", { name: "Open full record" }).click();
  await expect(page.getByRole("link", { name: "Back to time delays" })).toHaveAttribute("href", /precise=1/);
});

test("a range selected on the statistics page gives the same lenses on the map", async ({ page }) => {
  await page.goto("/statistics/");
  await page.getByText("Quad", { exact: true }).click();
  await expect(page.locator("#count")).toHaveText("80 of 363 lenses");
  const chart = (await page.locator('[data-chart="zs"] .chart').boundingBox())!;
  await page.mouse.move(chart.x + chart.width * 0.3, chart.y + 50);
  await page.mouse.down();
  await page.mouse.move(chart.x + chart.width * 0.5, chart.y + 50, { steps: 4 });
  await page.mouse.up();
  await expect(page).toHaveURL(/zs_min=/);
  const count = (await page.locator("#count").textContent())!.split(" ")[0];
  expect(Number(count)).toBeLessThan(80);
  await page.getByRole("link", { name: "Show on the map" }).click();
  await expect(page.locator("#count")).toHaveText(`${count} lenses`);
});

test("references page finds a co-author and saves BibTeX", async ({ page }) => {
  await page.goto("/references/");
  await expect(page.locator("#count")).toHaveText("218 papers");
  await page.getByPlaceholder("Author, title or lens").fill("sergeyev");
  await expect(page.locator("#count")).toHaveText("5 papers");
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download .bib" }).click();
  const text = readFileSync(await (await saving).path(), "utf8");
  expect(text.match(/^@/gm)).toHaveLength(5);
  await page.locator("[data-item]:visible", { hasText: "J2305+3714" }).click();
  await page.getByRole("link", { name: "J2305+3714 time delay" }).click();
  await page.getByRole("link", { name: "Back to references" }).click();
  await expect(page.getByRole("heading", { name: /PS J2305\+3714/ })).toBeVisible();
});
