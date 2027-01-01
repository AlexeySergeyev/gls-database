import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { Lens, Paper, Summary } from "./types";

// Astro runs from the site/ folder.
const BUILD = resolve(process.cwd(), "../data/build");
const read = (file: string) => JSON.parse(readFileSync(resolve(BUILD, file), "utf8"));

export const systems: Summary[] = read("systems.json");
export const lenses: Lens[] = read("lenses.json");
export const papers: Record<string, Paper> = existsSync(resolve(BUILD, "references.json"))
  ? read("references.json")
  : {};
