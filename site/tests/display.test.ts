import { expect, it } from "vitest";
import { adsMentions, adsPaper } from "../src/lib/links";
import { hammer } from "../src/lib/skymap";

it("encodes ADS links", () => {
  expect(adsPaper("2012A&A...538A..99S")).toBe("https://ui.adsabs.harvard.edu/abs/2012A%26A...538A..99S/abstract");
  expect(decodeURIComponent(adsMentions(["HE0435-1223", "J0435-1223", "SDSSJ0248+1913"]))).toContain(
    'full:("HE0435-1223" OR "J0435-1223" OR "SDSSJ0248+1913" OR "HE 0435-1223" OR "SDSS J0248+1913")',
  );
});

it("projects the sky with longitude growing to the left", () => {
  expect(hammer(90, 0).x).toBeLessThan(0);
  expect(hammer(0, 90).y).toBeCloseTo(-Math.SQRT2);
  expect(hammer(180, 0).x).toBeCloseTo(2 * Math.SQRT2);
});
