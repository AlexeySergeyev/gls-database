import { boxFromText, boxToText, inBox, VIEWS, type Box, type View } from "./plots";
import type { LensType, Summary } from "./types";

/** From the first value up to, but not including, the second. */
export type Range = [number | null, number | null];
export type SortKey = "name" | "ra" | "dec" | "type" | "separation" | "z_source" | "z_lens" | "delays" | "discovery";

export interface Query {
  text: string;
  radius: number; // arcmin, used when the text is a position
  types: LensType[];
  zs: Range;
  zl: Range;
  sep: Range;
  year: Range;
  g: Range;
  delays: boolean;
  gaia: boolean;
  sort: SortKey;
  descending: boolean;
  view: View;
  box: Box | null;
}

export const TYPES: LensType[] = ["Double", "Triple", "Quad"];
const SORT_KEYS: SortKey[] = ["name", "ra", "dec", "type", "separation", "z_source", "z_lens", "delays", "discovery"];

export const defaultQuery = (): Query => ({
  text: "",
  radius: 1,
  types: [],
  zs: [null, null],
  zl: [null, null],
  sep: [null, null],
  year: [null, null],
  g: [null, null],
  delays: false,
  gaia: false,
  sort: "ra",
  descending: false,
  view: "sky",
  box: null,
});

/** Read "150.33 55.89" or "10:01:20.7 +55:53:56" as degrees. */
export function parsePosition(text: string): { ra: number; dec: number } | null {
  const parts = text.trim().replace(/−/g, "-").split(/[\s,:]+/);
  if (!parts.every((part) => /^[+-]?\d+(\.\d+)?$/.test(part))) return null;
  const n = parts.map(Number);
  let ra: number;
  let dec: number;
  if (parts.length === 2) {
    [ra, dec] = n;
  } else if (parts.length === 6) {
    ra = 15 * (n[0] + n[1] / 60 + n[2] / 3600);
    dec = (Math.abs(n[3]) + n[4] / 60 + n[5] / 3600) * (parts[3].startsWith("-") ? -1 : 1);
  } else {
    return null;
  }
  return ra >= 0 && ra < 360 && Math.abs(dec) <= 90 ? { ra, dec } : null;
}

/** Great-circle distance in arcmin. */
export function distance(a: { ra: number; dec: number }, b: { ra: number; dec: number }): number {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.dec - a.dec) * rad) / 2) ** 2 +
    Math.cos(a.dec * rad) * Math.cos(b.dec * rad) * Math.sin(((b.ra - a.ra) * rad) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h))) * 60) / rad;
}

export const plain = (text: string) => text.toLowerCase().replace(/−/g, "-").replace(/\s+/g, "");
const isSet = ([low, high]: Range) => low !== null || high !== null;
const inside = (value: number, [low, high]: Range) =>
  (low === null || value >= low) && (high === null || value < high);

export function matches(lens: Summary, query: Query): boolean {
  const text = query.text.trim();
  if (text) {
    const position = parsePosition(text);
    const found = position
      ? distance(position, lens) <= query.radius
      : [lens.name, ...lens.aliases].some((name) => plain(name).includes(plain(text)));
    if (!found) return false;
  }
  if (query.types.length && !query.types.includes(lens.type)) return false;
  if (isSet(query.zs) && (lens.z_source === null || !inside(lens.z_source, query.zs))) return false;
  if (isSet(query.zl) && !lens.z_lens.some((z) => inside(z, query.zl))) return false;
  if (isSet(query.sep) && (lens.separation === null || !inside(lens.separation, query.sep))) return false;
  if (!inside(lens.year, query.year)) return false;
  if (isSet(query.g) && (lens.g === null || !inside(lens.g, query.g))) return false;
  if (query.delays && lens.delays === 0) return false;
  if (query.gaia && !lens.gaia) return false;
  return !query.box || inBox(lens, query.box);
}

const sortValue = (lens: Summary, key: SortKey): string | number | null =>
  key === "z_lens" ? (lens.z_lens[0] ?? null) : lens[key];

/** Filter and sort. Missing values always go last. */
export function select(lenses: Summary[], query: Query): Summary[] {
  const direction = query.descending ? -1 : 1;
  return lenses
    .filter((lens) => matches(lens, query))
    .sort((a, b) => {
      const x = sortValue(a, query.sort);
      const y = sortValue(b, query.sort);
      if (x === null || y === null) return Number(x === null) - Number(y === null);
      const order = typeof x === "string" ? x.localeCompare(String(y), "en") : x - Number(y);
      return direction * order;
    });
}

const RANGES = ["zs", "zl", "sep", "year", "g"] as const;

/** URL parameters for the settings that differ from the defaults. */
export function toParams(query: Query): URLSearchParams {
  const params = new URLSearchParams();
  const initial = defaultQuery();
  if (query.text.trim()) params.set("q", query.text.trim());
  if (query.radius !== initial.radius) params.set("r", String(query.radius));
  if (query.types.length) params.set("type", query.types.join(","));
  for (const key of RANGES) {
    const [low, high] = query[key];
    if (low !== null) params.set(`${key}_min`, String(low));
    if (high !== null) params.set(`${key}_max`, String(high));
  }
  if (query.delays) params.set("delays", "1");
  if (query.gaia) params.set("gaia", "1");
  if (query.sort !== initial.sort || query.descending) {
    params.set("sort", (query.descending ? "-" : "") + query.sort);
  }
  if (query.view !== initial.view) params.set("view", query.view);
  if (query.box) params.set("box", boxToText(query.box));
  return params;
}

const numberOrNull = (text: string | null): number | null =>
  text === null || text.trim() === "" || !Number.isFinite(Number(text)) ? null : Number(text);

export function fromParams(params: URLSearchParams): Query {
  const query = defaultQuery();
  query.text = params.get("q") ?? "";
  const radius = numberOrNull(params.get("r"));
  if (radius !== null && radius > 0) query.radius = radius;
  const types = (params.get("type") ?? "").split(",");
  query.types = TYPES.filter((type) => types.includes(type));
  for (const key of RANGES) {
    query[key] = [numberOrNull(params.get(`${key}_min`)), numberOrNull(params.get(`${key}_max`))];
  }
  query.delays = params.get("delays") === "1";
  query.gaia = params.get("gaia") === "1";
  const sort = params.get("sort") ?? "";
  const key = SORT_KEYS.find((name) => name === sort.replace(/^-/, ""));
  if (key) {
    query.sort = key;
    query.descending = sort.startsWith("-");
  }
  query.view = VIEWS.find((view) => view === params.get("view")) ?? query.view;
  query.box = boxFromText(params.get("box"), VIEWS);
  return query;
}

const CSV_COLUMNS = ["name", "ra", "dec", "type", "separation", "z_source", "z_lens", "delays", "bibcode"] as const;

export function toCsv(lenses: Summary[]): string {
  const cell = (value: unknown) => {
    const text = value === null ? "" : Array.isArray(value) ? value.join(";") : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const rows = lenses.map((lens) => CSV_COLUMNS.map((key) => cell(lens[key])).join(","));
  return [CSV_COLUMNS.join(","), ...rows].join("\n") + "\n";
}
