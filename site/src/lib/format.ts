import type { Paper } from "./types";

export const EMPTY = "–";

/** Fixed number of decimals, or a dash for a missing value. */
export const fixed = (value: number | null | undefined, digits: number): string =>
  value === null || value === undefined ? EMPTY : value.toFixed(digits).replace("-", "−");

/** A redshift with at least two and at most four decimals. */
export const redshift = (value: number | null): string =>
  value === null ? EMPTY : value.toFixed(4).replace(/0{1,2}$/, "");

/** Short citation such as "Walsh et al. 1979". */
export function citation(paper: Paper | undefined, bibcode: string): string {
  if (!paper || paper.authors.length === 0) return bibcode;
  const names = paper.authors.map((author) => author.split(",")[0]);
  const who = names.length > 2 ? `${names[0]} et al.` : names.join(" & ");
  return `${who} ${paper.year}`;
}

export function originLabel(source: string): string {
  if (source === "gral-x") return "GraL X";
  if (source === "cambridge") return "Cambridge list";
  return "Corrected from paper";
}
