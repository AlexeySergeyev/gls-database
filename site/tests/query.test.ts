import { expect, it } from "vitest";
import { defaultQuery, fromParams, matches, parsePosition, select, toParams } from "../src/lib/query";
import type { Summary } from "../src/lib/types";

const lens = (values: Partial<Summary> = {}): Summary => ({
  slug: "q0957p561", name: "Q0957+561", aliases: ["SBS0957"], ra: 150.33652, dec: 55.89711, l: 0, b: 0,
  ra_str: "", dec_str: "", type: "Double", separation: 6.17, z_source: 1.41, z_lens: [0.36, 0.5],
  delays: 1, gaia: true, discovery: "Walsh 1979", bibcode: "1979Natur.279..381W", ...values,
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
});

it("sorts missing values last in both directions", () => {
  const data = [lens({ slug: "a", z_source: null }), lens({ slug: "b", z_source: 1 }), lens({ slug: "c", z_source: 2 })];
  const order = (descending: boolean) => select(data, query({ sort: "z_source", descending })).map((l) => l.slug);
  expect(order(false)).toEqual(["b", "c", "a"]);
  expect(order(true)).toEqual(["c", "b", "a"]);
});

it("restores the query from the URL", () => {
  const q = query({ text: "J1", radius: 5, types: ["Quad"], zs: [1, 2.5], sep: [null, 3], delays: true, sort: "z_lens", descending: true });
  expect(fromParams(toParams(q))).toEqual(q);
});
