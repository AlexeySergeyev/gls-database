import type { Reference } from "./types";

export type Role = Reference["role"];
export const ROLES: [Role, string, string][] = [
  ["discovery", "Discovery", "discovery"],
  ["redshift", "Redshifts", "redshift"],
  ["delay", "Time delays", "time delay"],
];

export interface PaperItem {
  bibcode: string;
  short: string; // such as "Walsh et al. 1979"
  authors: string[];
  year: number;
  title: string;
  journal: string; // with volume and page
  bibtex: string;
  lenses: { slug: string; roles: Role[] }[];
}

export interface PaperQuery {
  text: string;
  roles: Role[];
  years: [number, number] | null; // both included
}

/** Small letters without accents, so that "Nunez" finds "Núñez". */
const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Everything that the search looks at. */
export const searchText = (paper: PaperItem, lensNames: string[]) =>
  plain([...paper.authors, paper.title, paper.short, paper.bibcode, ...lensNames].join(" "));

/** Lenses for which the paper gives data of the chosen kinds. */
export const lensesOf = (paper: PaperItem, roles: Role[]) =>
  roles.length ? paper.lenses.filter((lens) => lens.roles.some((role) => roles.includes(role))) : paper.lenses;

export const inYears = ({ year }: PaperItem, { years }: PaperQuery) => !years || (year >= years[0] && year <= years[1]);

/** All filters except the years. */
export const matchesPaper = (paper: PaperItem, found: string, { text, roles }: PaperQuery) =>
  lensesOf(paper, roles).length > 0 && plain(text).split(/\s+/).every((word) => found.includes(word));

export function paperQuery(params: URLSearchParams): PaperQuery {
  const chosen = (params.get("role") ?? "").split(",");
  const [from, to] = ["from", "to"].map((key) => Number(params.get(key)));
  return {
    text: params.get("q") ?? "",
    roles: ROLES.map(([role]) => role).filter((role) => chosen.includes(role)),
    years: from > 0 && to >= from ? [from, to] : null,
  };
}

export function paperParams({ text, roles, years }: PaperQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (text.trim()) params.set("q", text.trim());
  if (roles.length) params.set("role", roles.join(","));
  if (years) years.forEach((year, i) => params.set(["from", "to"][i], String(year)));
  return params;
}

export const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;
