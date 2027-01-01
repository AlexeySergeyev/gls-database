import { hammer, type Point } from "./skymap";
import type { LensType, Summary } from "./types";

export type View = "sky" | "zz" | "sz";

/** A selected area, in the units of its plot. */
export interface Box<V extends string = View> {
  view: V;
  x: [number, number];
  y: [number, number];
}

export interface Axis {
  title: string;
  range: [number, number];
  ticks: { at: number; text: string; wideOnly?: boolean }[];
  /** Dashed reference lines. */
  limits?: { at: number; text: string }[];
}
interface Plot {
  title: string;
  /** Said about lenses that have no point on this plot. */
  missing: string;
  point: (lens: Summary) => Point | null;
  /** The sky map has no axes. */
  axes?: { x: Axis; y: Axis };
}

const linear = (values: number[]) => values.map((at) => ({ at, text: String(at) }));
const logarithmic = (values: number[]) => values.map((value) => ({ at: Math.log10(value), text: String(value) }));
const SOURCE: Axis = { title: "Source redshift", range: [0, 7.5], ticks: linear([0, 1, 2, 3, 4, 5, 6, 7]) };

export const PLOTS: Record<View, Plot> = {
  sky: { title: "Sky", missing: "", point: (lens) => hammer(lens.l, lens.b) },
  zz: {
    title: "Source and lens redshift",
    missing: "without both redshifts",
    point: ({ z_source, z_lens }) => (z_source === null || !z_lens.length ? null : { x: z_source, y: z_lens[0] }),
    axes: { x: SOURCE, y: { title: "Lens redshift", range: [0, 2], ticks: linear([0, 0.5, 1, 1.5, 2]) } },
  },
  sz: {
    title: "Separation and redshift",
    missing: "without a redshift or separation",
    point: ({ z_source, separation }) =>
      z_source === null || !separation ? null : { x: z_source, y: Math.log10(separation) },
    axes: {
      x: SOURCE,
      y: {
        title: "Separation (arcsec)",
        range: [-1, Math.log10(80)],
        ticks: logarithmic([0.1, 0.3, 1, 3, 10, 30]),
      },
    },
  },
};
export const VIEWS = Object.keys(PLOTS) as View[];

export function inBox(lens: Summary, { view, x, y }: Box): boolean {
  const p = PLOTS[view].point(lens);
  return p !== null && p.x >= x[0] && p.x <= x[1] && p.y >= y[0] && p.y <= y[1];
}

export const boxToText = ({ view, x, y }: Box<string>) => [view, ...[...x, ...y].map((n) => +n.toFixed(3))].join(",");

export function boxFromText<V extends string>(text: string | null, views: V[]): Box<V> | null {
  const [view, ...rest] = (text ?? "").split(",");
  const n = rest.map(Number);
  if (!views.includes(view as V) || n.length !== 4 || !n.every(Number.isFinite)) return null;
  return { view: view as V, x: [n[0], n[1]], y: [n[2], n[3]] };
}

/** Marker outlines, about 10 units wide. */
export const SHAPES: Record<LensType, string> = {
  Double: "M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0Z",
  Triple: "M0-6.5L6 4.5L-6 4.5Z",
  Quad: "M0-6.8L6.8 0L0 6.8L-6.8 0Z",
};
