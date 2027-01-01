import type { Mark } from "./marks";
import { boxFromText, boxToText, SHAPES, type Axis, type Box } from "./plots";
import { plain, TYPES } from "./query";
import type { Point } from "./skymap";
import type { Lens, LensType } from "./types";

export type DelayView = "precision" | "separation";
export type DelaySort = "longest" | "precise" | "ra" | "name";

/** A delay without its sign: GraL X does not define which image leads. */
export interface Delay {
  pair: string;
  days: number;
  error: number | null;
  separation: number | null; // between the two images, arcsec
}
export interface DelayLens extends Pick<Lens, "slug" | "name" | "aliases" | "ra" | "type" | "image"> {
  z_source: number | null;
  z_lens: number[];
  components: Mark[];
  delays: Delay[];
  paper: { bibcode: string; text: string } | null;
}

export interface DelayQuery {
  text: string;
  types: LensType[];
  precise: boolean;
  lensKnown: boolean;
  view: DelayView;
  box: Box<DelayView> | null;
  sort: DelaySort;
}

export const PRECISE = 5; // per cent

export function toDelays(lens: Lens): Delay[] {
  const at = (label: string) => lens.components.find((c) => c.label === label);
  return lens.delays.map(({ pair, value, error }) => {
    const [a, b] = [at(pair[0]), at(pair[1])];
    const separation = a && b ? Math.hypot(a.dx - b.dx, a.dy - b.dy) : null;
    return { pair, days: Math.abs(value), error, separation: separation && +separation.toFixed(3) };
  });
}

/** Error in per cent of the delay. */
export const relativeError = ({ days, error }: Delay): number | null => (error === null ? null : (100 * error) / days);
export const longest = (lens: DelayLens) => Math.max(...lens.delays.map((d) => d.days));
const best = (lens: DelayLens) => Math.min(...lens.delays.map((d) => relativeError(d) ?? Infinity));

const ticks = (values: number[], unit = "") => values.map((value) => ({ at: Math.log10(value), text: `${value}${unit}` }));
const DAYS: Axis = {
  title: "Time delay (days)",
  range: [-0.8, 3.55],
  ticks: [...ticks([1, 10, 100, 1000]), { at: Math.log10(365.25), text: "1 year", wideOnly: true }],
};

export const DELAY_PLOTS: Record<DelayView, { title: string; missing: string; axes: { x: Axis; y: Axis }; point: (d: Delay) => Point | null }> = {
  precision: {
    title: "Precision",
    missing: "without a published error",
    axes: {
      x: DAYS,
      y: { title: "Relative error", range: [-1.6, 3.5], ticks: ticks([0.1, 1, 10, 100, 1000], "%"), limits: ticks([PRECISE], "%") },
    },
    point: (d) => {
      const error = relativeError(d);
      return error ? { x: Math.log10(d.days), y: Math.log10(error) } : null;
    },
  },
  separation: {
    title: "Image separation",
    missing: "without separate image positions",
    axes: { x: DAYS, y: { title: "Separation of the two images (arcsec)", range: [-1, 1.6], ticks: ticks([0.1, 0.3, 1, 3, 10, 30]) } },
    point: (d) => (d.separation ? { x: Math.log10(d.days), y: Math.log10(d.separation) } : null),
  },
};
export const DELAY_VIEWS = Object.keys(DELAY_PLOTS) as DelayView[];

/** The delays of a lens that pass all filters. */
export function matchingDelays(lens: DelayLens, query: DelayQuery): Delay[] {
  if (query.types.length && !query.types.includes(lens.type)) return [];
  if (query.lensKnown && !lens.z_lens.length) return [];
  if (![lens.name, ...lens.aliases].some((name) => plain(name).includes(plain(query.text)))) return [];
  return lens.delays.filter((delay) => {
    if (query.precise && (relativeError(delay) ?? Infinity) >= PRECISE) return false;
    if (!query.box) return true;
    const { view, x, y } = query.box;
    const p = DELAY_PLOTS[view].point(delay);
    return p !== null && p.x >= x[0] && p.x <= x[1] && p.y >= y[0] && p.y <= y[1];
  });
}

const ORDER: Record<DelaySort, (a: DelayLens, b: DelayLens) => number> = {
  longest: (a, b) => longest(b) - longest(a),
  // Lenses without errors go last. Infinity - Infinity is not a number.
  precise: (a, b) => (best(a) === best(b) ? 0 : best(a) - best(b)),
  ra: (a, b) => a.ra - b.ra,
  name: (a, b) => a.name.localeCompare(b.name, "en"),
};
export const sortLenses = (lenses: DelayLens[], sort: DelaySort) => [...lenses].sort(ORDER[sort]);

export function delayParams(query: DelayQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.text.trim()) params.set("q", query.text.trim());
  if (query.types.length) params.set("type", query.types.join(","));
  if (query.precise) params.set("precise", "1");
  if (query.lensKnown) params.set("zl", "1");
  if (query.view !== "precision") params.set("view", query.view);
  if (query.box) params.set("box", boxToText(query.box));
  if (query.sort !== "longest") params.set("sort", query.sort);
  return params;
}

export function delayQuery(params: URLSearchParams): DelayQuery {
  const types = (params.get("type") ?? "").split(",");
  const sort = params.get("sort") ?? "";
  return {
    text: params.get("q") ?? "",
    types: TYPES.filter((type) => types.includes(type)),
    precise: params.get("precise") === "1",
    lensKnown: params.get("zl") === "1",
    view: DELAY_VIEWS.find((view) => view === params.get("view")) ?? "precision",
    box: boxFromText(params.get("box"), DELAY_VIEWS),
    sort: sort in ORDER ? (sort as DelaySort) : "longest",
  };
}

/** Days as published, with at least one decimal. */
export const daysText = (value: number) => (Number.isInteger(value) ? value.toFixed(1) : String(value));

export const percentText = (value: number | null) => (value === null ? "–" : `${value < 1 ? value.toFixed(2) : value.toFixed(0)}%`);

export function delaysCsv(rows: { lens: DelayLens; delay: Delay }[]): string {
  const lines = rows.map(({ lens, delay }) => [lens.name, delay.pair, delay.days, delay.error ?? "", lens.paper?.bibcode ?? ""].join(","));
  return ["name,pair,abs_delay_days,error_days,bibcode", ...lines].join("\n") + "\n";
}

// Small logarithmic scale from 0.2 to 3000 days

const WIDTH = 300;
const position = (days: number) => +(((Math.log10(Math.max(0.2, days)) + 0.7) / 4.2) * WIDTH).toFixed(1);
const SCALE = [1, 10, 100, 1000];

export const stripScale = () =>
  `<svg class="strip" viewBox="0 0 ${WIDTH} 20" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${SCALE.map(
    (days) => `<text x="${position(days)}" y="13" text-anchor="middle">${days}</text>`,
  ).join("")}</svg>`;

export function strip({ type, delays }: DelayLens): string {
  let labelled = -99;
  const marks = [...delays]
    .sort((a, b) => a.days - b.days)
    .map(({ pair, days, error }) => {
      const x = position(days);
      const fits = x - labelled > 17;
      if (fits) labelled = x;
      const bar = error ? `<path class="${type} error" d="M${position(days - error)} 21h${(position(days + error) - position(days - error)).toFixed(1)}v2H${position(days - error)}Z"/>` : "";
      const label = fits ? `<text x="${x}" y="11" text-anchor="middle">${pair}</text>` : "";
      return `<g data-pair="${pair}">${bar}<path class="${type}" transform="translate(${x} 22) scale(.75)" d="${SHAPES[type]}"/>${label}</g>`;
    });
  const scale = `<path class="axis" d="M0 22H${WIDTH}${SCALE.map((days) => `M${position(days)} 17v10`).join("")}"/>`;
  return `<svg class="strip" viewBox="0 0 ${WIDTH} 34" preserveAspectRatio="xMinYMid meet" aria-hidden="true">${scale}${marks.join("")}</svg>`;
}
