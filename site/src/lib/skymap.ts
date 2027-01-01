export interface Point {
  x: number;
  y: number;
}

const RAD = Math.PI / 180;

/** Hammer projection. The map spans ±2√2 by ±√2; longitude grows to the left. */
export function hammer(l: number, b: number): Point {
  const lon = ((((l + 180) % 360) + 360) % 360 - 180) * RAD;
  const lat = b * RAD;
  const scale = Math.sqrt(2 / (1 + Math.cos(lat) * Math.cos(lon / 2)));
  return { x: -2 * scale * Math.cos(lat) * Math.sin(lon / 2), y: -scale * Math.sin(lat) };
}

const path = (points: Point[]) =>
  "M" + points.map(({ x, y }) => `${x.toFixed(3)} ${y.toFixed(3)}`).join("L");

const steps = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Meridians every 60° and parallels every 30°. */
export function graticule(): string[] {
  const meridians = [-179.999, -120, -60, 0, 60, 120, 179.999].map((l) =>
    path(steps(-90, 90, 5).map((b) => hammer(l, b))),
  );
  const parallels = [-60, -30, 0, 30, 60].map((b) =>
    path(steps(-179.999, 179.999, 359.998 / 72).map((l) => hammer(l, b))),
  );
  return [...meridians, ...parallels];
}
