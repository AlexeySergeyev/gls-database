import type { Component } from "./types";

export type Mark = Pick<Component, "label" | "kind" | "dx" | "dy">;

const text = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Component markers over a square image that is `fov` arcsec wide, as SVG. */
export function marks(components: Mark[], fov: number): string {
  // East is to the left, north is up.
  const points = components.map((c) => ({ ...c, x: 50 - (c.dx / fov) * 100, y: 50 - (c.dy / fov) * 100 }));
  const reach = Math.max(...points.map((p) => Math.hypot(p.x - 50, p.y - 50)));
  const body =
    reach < 5
      ? `<circle cx="50" cy="50" r="${(reach + 4).toFixed(1)}"/>` // too close to label one by one
      : points
          .map(({ label, kind, x, y }) => {
            const length = Math.hypot(x - 50, y - 50) || 1;
            // Labels point away from the centre, so they do not cover other components.
            const [u, v] = length < 1.5 ? [0, 1] : [(x - 50) / length, (y - 50) / length];
            const shape =
              kind === "galaxy"
                ? `<path d="M${x.toFixed(1)} ${(y - 2.4).toFixed(1)}l2.4 2.4l-2.4 2.4l-2.4-2.4Z"/>`
                : `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.2"/>`;
            return `${shape}<text x="${(x + u * 6).toFixed(1)}" y="${(y + v * 6 + 1.8).toFixed(1)}">${text(label)}</text>`;
          })
          .join("");
  return `<svg class="marks" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;
}
