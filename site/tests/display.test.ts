import { expect, it } from "vitest";
import { adsObject, adsPaper } from "../src/lib/links";
import { hammer } from "../src/lib/skymap";

it("encodes ADS links", () => {
  expect(adsPaper("2012A&A...538A..99S")).toBe("https://ui.adsabs.harvard.edu/abs/2012A%26A...538A..99S/abstract");
  expect(decodeURIComponent(adsObject(10, -0.5))).toContain('object:"10.00000 -0.50000:0.0028"');
});

it("projects the sky with longitude growing to the left", () => {
  expect(hammer(90, 0).x).toBeLessThan(0);
  expect(hammer(0, 90).y).toBeCloseTo(-Math.SQRT2);
  expect(hammer(180, 0).x).toBeCloseTo(2 * Math.SQRT2);
});
