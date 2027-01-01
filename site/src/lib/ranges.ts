import { SITE } from "../config";
import { matches, type Query, type Range } from "./query";
import type { Summary } from "./types";

export type RangeKey = "zs" | "zl" | "sep" | "year" | "g";

const even = (start: number, step: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => +(start + i * step).toFixed(2));
/** Ten steps per factor of ten, from 0.1 to 63. */
const logarithmic = Array.from({ length: 29 }, (_, i) => +(10 ** (i / 10 - 1)).toPrecision(2));
const FIRST_YEAR = 1979;

/** Slider stops. The first and the last stop mean "no limit". */
export const SCALES: Record<RangeKey, { title: string; unit: string; stops: number[]; values: (lens: Summary) => number[] }> = {
  zs: { title: "Source redshift", unit: "", stops: even(0, 0.25, 30), values: (lens) => (lens.z_source === null ? [] : [lens.z_source]) },
  zl: { title: "Lens redshift", unit: "", stops: even(0, 0.05, 40), values: (lens) => lens.z_lens },
  sep: {
    title: "Separation",
    unit: "″",
    stops: logarithmic,
    values: (lens) => (lens.separation === null ? [] : [lens.separation]),
  },
  year: {
    title: "Discovery year",
    unit: "",
    stops: even(FIRST_YEAR, 1, Number(SITE.dataDate.slice(0, 4)) - FIRST_YEAR),
    values: (lens) => [lens.year],
  },
  g: { title: "Brightest image, G", unit: " mag", stops: even(15.5, 0.5, 13), values: (lens) => (lens.g === null ? [] : [lens.g]) },
};
export const RANGE_KEYS = Object.keys(SCALES) as RangeKey[];

/** Positions of the two slider handles for a range. */
export function toStops(key: RangeKey, [low, high]: Range): [number, number] {
  const { stops } = SCALES[key];
  const nearest = (value: number) =>
    stops.reduce((best, stop, i) => (Math.abs(stop - value) < Math.abs(stops[best] - value) ? i : best), 0);
  return [low === null ? 0 : nearest(low), high === null ? stops.length - 1 : nearest(high)];
}

export function fromStops(key: RangeKey, low: number, high: number): Range {
  const { stops } = SCALES[key];
  return [low <= 0 ? null : stops[low], high >= stops.length - 1 ? null : stops[high]];
}

/** Lenses between neighbouring stops, with all filters applied except this range. */
export function histogram(lenses: Summary[], query: Query, key: RangeKey): number[] {
  const { stops, values } = SCALES[key];
  const counts = Array<number>(stops.length - 1).fill(0);
  const others = { ...query, [key]: [null, null] };
  for (const lens of lenses) {
    if (!matches(lens, others)) continue;
    for (const value of values(lens)) {
      const next = stops.findIndex((stop) => stop > value);
      counts[next < 0 ? counts.length - 1 : Math.max(0, next - 1)] += 1;
    }
  }
  return counts;
}

export function rangeText(key: RangeKey, [low, high]: Range): string {
  // The end of a range of years is the first year after it.
  if (key === "year" && high !== null) return rangeText("zs", [low, high - 1]);
  const { unit } = SCALES[key];
  if (low === null && high === null) return "any";
  if (low === null) return `up to ${high}${unit}`;
  return high === null ? `from ${low}${unit}` : `${low}${unit} to ${high}${unit}`;
}
