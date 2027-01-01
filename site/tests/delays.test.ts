import { expect, it } from "vitest";
import { delayParams, delayQuery, matchingDelays, relativeError, sortLenses, toDelays, type DelayLens } from "../src/lib/delays";
import type { Lens } from "../src/lib/types";

const image = (label: string, dx: number, dy: number) => ({ label, kind: "image", dx, dy });
const delays = toDelays({
  components: [image("A", 0, 0), image("B", 3, 4)],
  delays: [{ pair: "AB", value: -40, error: 1 }, { pair: "AC", value: 8, error: null }],
} as unknown as Lens);
const lens = { slug: "x", name: "Q0957+561", aliases: [], ra: 1, type: "Quad", z_lens: [], delays } as unknown as DelayLens;
const query = (values = {}) => ({ ...delayQuery(new URLSearchParams()), ...values });
const pairs = (values: object) => matchingDelays(lens, query(values)).map((delay) => delay.pair);

it("drops the sign and measures the separation of the two images", () => {
  expect(delays[0]).toEqual({ pair: "AB", days: 40, error: 1, separation: 5 });
  expect(relativeError(delays[0])).toBe(2.5);
  expect(delays[1].separation).toBeNull();
});

it("filters single delays: one without an error is never precise", () => {
  expect(pairs({})).toEqual(["AB", "AC"]);
  expect(pairs({ precise: true })).toEqual(["AB"]);
  expect(pairs({ lensKnown: true })).toEqual([]);
  expect(pairs({ box: { view: "precision", x: [0, 3], y: [0, 1] } })).toEqual(["AB"]);
});

it("puts lenses without errors last when sorted by precision", () => {
  const unknown = { ...lens, slug: "y", delays: [delays[1]] };
  expect(sortLenses([unknown, unknown, lens], "precise")[0]).toBe(lens);
});

it("restores the query from the URL", () => {
  const q = query({ text: "J1", types: ["Quad"], precise: true, view: "separation", box: { view: "precision", x: [0, 1.5], y: [-1, 1] }, sort: "name" });
  expect(delayQuery(delayParams(q))).toEqual(q);
});
