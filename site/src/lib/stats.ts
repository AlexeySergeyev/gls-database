import { PRECISE, relativeError, toDelays } from "./delays";
import type { RangeKey } from "./ranges";
import type { Lens, Summary } from "./types";

export interface StatLens extends Summary {
  image: Lens["image"];
  allInGaia: boolean;
  precise: boolean; // has a delay with a small error
}

export function toStatLens(summary: Summary, lens: Lens): StatLens {
  const images = lens.components.filter((c) => c.kind === "image");
  return {
    ...summary,
    image: lens.image,
    allInGaia: images.length > 0 && images.every((c) => c.gaia_dr3 !== null),
    precise: toDelays(lens).some((delay) => (relativeError(delay) ?? Infinity) < PRECISE),
  };
}

/** Labels under the histograms. */
export const TICKS: Record<RangeKey, number[]> = {
  year: [1980, 1990, 2000, 2010, 2020],
  zs: [0, 1, 2, 3, 4, 5, 6, 7],
  zl: [0, 0.5, 1, 1.5, 2],
  sep: [0.1, 0.5, 1, 2, 5, 10, 50],
  g: [16, 17, 18, 19, 20, 21, 22],
};

const bothRedshifts = (lens: StatLens) => lens.z_source !== null && lens.z_lens.length > 0;

export const KNOWN: [string, (lens: StatLens) => boolean][] = [
  ["Source redshift known", (lens) => lens.z_source !== null],
  ["Lens redshift known", (lens) => lens.z_lens.length > 0],
  ["All images in Gaia DR3", (lens) => lens.allInGaia],
  ["Time delay measured", (lens) => lens.delays > 0],
  [`Redshifts and delay within ${PRECISE}%`, (lens) => bothRedshifts(lens) && lens.precise],
];

/** Discovery papers with the number of lenses, largest first. */
export function topPapers<T extends Summary>(lenses: T[], count: number): [string, T[]][] {
  const papers = new Map<string, T[]>();
  for (const lens of lenses) papers.set(lens.bibcode, [...(papers.get(lens.bibcode) ?? []), lens]);
  return [...papers].sort((a, b) => b[1].length - a[1].length).slice(0, count);
}

/** A round axis maximum with a round half. */
export const axisMaximum = (value: number) => [2, 4, 6, 10, 20, 40, 60, 80, 100, 200, 300, 400].find((top) => top >= value) ?? value;

/** Running totals. */
export function cumulative(values: number[]): number[] {
  let sum = 0;
  return values.map((value) => (sum += value));
}

export const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);
