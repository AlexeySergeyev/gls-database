import { expect, it } from "vitest";
import { SCALES, type RangeKey } from "../src/lib/ranges";
import { cumulative, TICKS, topPapers } from "../src/lib/stats";
import type { Summary } from "../src/lib/types";

it("adds up the lenses known by each year", () => {
  expect(cumulative([1, 0, 2])).toEqual([1, 1, 3]);
});

it("orders discovery papers by the number of lenses", () => {
  const lenses = ["a", "b", "b"].map((bibcode) => ({ bibcode }) as Summary);
  expect(topPapers(lenses, 1).map(([code, found]) => [code, found.length])).toEqual([["b", 2]]);
});

it("puts every axis label on a stop of its scale", () => {
  for (const [key, ticks] of Object.entries(TICKS)) {
    expect(SCALES[key as RangeKey].stops).toEqual(expect.arrayContaining(ticks));
  }
});
