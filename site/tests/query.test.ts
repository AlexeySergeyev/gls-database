import { expect, it } from "vitest";
import { defaultQuery, fromParams, matches, parsePosition, select, toParams } from "../src/lib/query";
import { fromStops, histogram, rangeText, toStops } from "../src/lib/ranges";
import type { Summary } from "../src/lib/types";

const lens = (values: Partial<Summary> = {}): Summary => ({
  slug: "q0957p561", name: "Q0957+561", aliases: ["SBS0957"], ra: 150.33652, dec: 55.89711, l: 0, b: 0,
  ra_str: "", dec_str: "", type: "Double", separation: 6.17, z_source: 1.41, z_lens: [0.36, 0.5],
  delays: 1, gaia: true, discovery: "Walsh 1979", bibcode: "1979Natur.279..381W",
  year: 1979, g: 16.87, ...values,
});
const query = (values = {}) => ({ ...defaultQuery(), ...values });

it("tells positions from names", () => {
  expect(parsePosition("150.5, -0.5")).toEqual({ ra: 150.5, dec: -0.5 });
  expect(parsePosition("10:01:20.7 -00:30:00")!.dec).toBeCloseTo(-0.5, 8);
  expect(parsePosition("0957+561")).toBeNull();
});

it("finds lenses by name, alias and position", () => {
  expect(matches(lens(), query({ text: "q0957 +561" }))).toBe(true);
  expect(matches(lens(), query({ text: "sbs" }))).toBe(true);
  expect(matches(lens(), query({ text: "150.337 55.897" }))).toBe(true);
  expect(matches(lens(), query({ text: "150.337 56.0" }))).toBe(false);
});

it("filters by range: any lens redshift may match, unknown values never do", () => {
  expect(matches(lens(), query({ zl: [0.45, 0.6] }))).toBe(true);
  expect(matches(lens({ z_source: null }), query({ zs: [0, null] }))).toBe(false);
  expect(matches(lens({ g: null }), query({ g: [null, 20] }))).toBe(false);
});

it("leaves out the end of a range, so that neighbouring bins do not overlap", () => {
  expect(matches(lens({ z_source: 1.5 }), query({ zs: [1.25, 1.5] }))).toBe(false);
  expect(matches(lens({ z_source: 1.5 }), query({ zs: [1.5, 1.75] }))).toBe(true);
  expect(rangeText("year", [2016, 2025])).toBe("2016 to 2024");
});

it("sorts missing values last in both directions", () => {
  const data = [lens({ slug: "a", z_source: null }), lens({ slug: "b", z_source: 1 }), lens({ slug: "c", z_source: 2 })];
  const order = (descending: boolean) => select(data, query({ sort: "z_source", descending })).map((l) => l.slug);
  expect(order(false)).toEqual(["b", "c", "a"]);
  expect(order(true)).toEqual(["c", "b", "a"]);
});

it("restores the query from the URL", () => {
  const q = query({ text: "J1", radius: 5, types: ["Quad"], zs: [1, 2.5], sep: [null, 3], year: [2016, 2025], g: [null, 19], delays: true, sort: "z_lens", descending: true,
    view: "zz", box: { view: "sky", x: [-1.5, 0], y: [0.25, 1] } });
  expect(fromParams(toParams(q))).toEqual(q);
});

it("selects by an area of a plot and leaves out lenses without a point there", () => {
  const box = { view: "zz", x: [1, 2], y: [0, 0.5] } as const;
  expect(matches(lens(), query({ box }))).toBe(true);
  expect(matches(lens({ z_source: 2.5 }), query({ box }))).toBe(false);
  expect(matches(lens({ z_lens: [] }), query({ box }))).toBe(false);
});

it("counts a histogram without its own range, and treats the end stops as no limit", () => {
  const counts = histogram([lens(), lens({ z_source: 1.45 }), lens({ type: "Quad" })], query({ types: ["Double"], zs: [3, 4] }), "zs");
  expect(counts[5]).toBe(2); // from 1.25 to 1.5
  expect(fromStops("zs", 0, 30)).toEqual([null, null]);
  expect(fromStops("zs", ...toStops("zs", [1, 2.5]))).toEqual([1, 2.5]);
});
