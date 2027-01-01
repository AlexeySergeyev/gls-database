import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Lens, Paper, Summary } from "./types";

/** Gaia magnitude of the brightest quasar image. */
function brightest({ components }: Lens): number | null {
  const values = components.flatMap((c) => (c.kind === "image" && c.g !== null ? [c.g] : []));
  return values.length ? +Math.min(...values).toFixed(2) : null;
}

// Astro runs from the site/ folder.
const BUILD = resolve(process.cwd(), "../data/build");
const read = (file: string) => JSON.parse(readFileSync(resolve(BUILD, file), "utf8"));

export const lenses: Lens[] = read("lenses.json");
const records = new Map(lenses.map((lens) => [lens.slug, lens]));
export const systems: Summary[] = read("systems.json").map((row: Omit<Summary, "year" | "g">) => {
  const lens = records.get(row.slug)!;
  return { ...row, year: lens.discovery[0].year, g: brightest(lens) };
});
export const papers: Record<string, Paper> = existsSync(resolve(BUILD, "references.json"))
  ? read("references.json")
  : {};
