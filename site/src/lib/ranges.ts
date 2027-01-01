import { matches, type Query, type Range } from "./query";
import type { Summary } from "./types";

export type RangeKey = "zs" | "zl" | "sep";

const even = (step: number, count: number) => Array.from({ length: count + 1 }, (_, i) => +(i * step).toFixed(2));

/** Slider stops. The first and the last stop mean "no limit". */
export const SCALES: Record<RangeKey, { title: string; unit: string; stops: number[]; values: (lens: Summary) => number[] }> = {
  zs: { title: "Source redshift", unit: "", stops: even(0.25, 30), values: (lens) => (lens.z_source === null ? [] : [lens.z_source]) },
  zl: { title: "Lens redshift", unit: "", stops: even(0.05, 40), values: (lens) => lens.z_lens },
  sep: {
    title: "Separation",
    unit: "″",
    stops: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 15, 20, 30, 60],
    values: (lens) => (lens.separation === null ? [] : [lens.separation]),
  },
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
  const { unit } = SCALES[key];
  if (low === null && high === null) return "any";
  if (low === null) return `up to ${high}${unit}`;
  return high === null ? `from ${low}${unit}` : `${low}${unit} to ${high}${unit}`;
}
