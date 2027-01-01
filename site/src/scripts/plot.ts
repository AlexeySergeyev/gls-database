import type { Axis } from "../lib/plots";
import type { Point } from "../lib/skymap";
import type { Lens } from "../lib/types";

export interface Frame {
  grid: string; // SVG
  toPixels: (p: Point) => Point;
  toUnits: (p: Point) => Point;
}

/** Axes with grid lines that fill a plot of the given size. */
export function axesFrame(width: number, height: number, { x, y }: { x: Axis; y: Axis }): Frame {
  const edge = { left: 58, right: width - 12, top: 14, bottom: height - 42 };
  const kx = (edge.right - edge.left) / (x.range[1] - x.range[0]);
  const ky = (edge.bottom - edge.top) / (y.range[1] - y.range[0]);
  const toPixels = (p: Point) => ({ x: edge.left + (p.x - x.range[0]) * kx, y: edge.bottom - (p.y - y.range[0]) * ky });
  const toUnits = (p: Point) => ({ x: x.range[0] + (p.x - edge.left) / kx, y: y.range[0] + (edge.bottom - p.y) / ky });
  const columns = x.ticks
    .filter((tick) => width > 500 || !tick.wideOnly)
    .map(({ at, text }) => {
      const px = toPixels({ x: at, y: 0 }).x;
      return `<path class="axis" d="M${px} ${edge.top}V${edge.bottom}"/><text x="${px}" y="${edge.bottom + 18}" text-anchor="middle">${text}</text>`;
    });
  const rows = y.ticks.map(({ at, text }) => {
    const py = toPixels({ x: 0, y: at }).y;
    return `<path class="axis" d="M${edge.left} ${py}H${edge.right}"/><text x="${edge.left - 8}" y="${py + 4}" text-anchor="end">${text}</text>`;
  });
  const limits = (y.limits ?? []).map(({ at, text }) => {
    const py = toPixels({ x: 0, y: at }).y;
    return `<path class="limit" d="M${edge.left} ${py}H${edge.right}"/><text class="limit" x="${edge.left + 6}" y="${py - 6}">${text}</text>`;
  });
  const titles =
    `<text x="${(edge.left + edge.right) / 2}" y="${height - 5}" text-anchor="middle">${x.title}</text>` +
    `<text transform="translate(13 ${(edge.top + edge.bottom) / 2}) rotate(-90)" text-anchor="middle">${y.title}</text>`;
  return { grid: [...columns, ...rows, ...limits, titles].join(""), toPixels, toUnits };
}

export function drawBox(plot: Element, a: Point, b: Point): void {
  const box = plot.querySelector(".box")!;
  box.removeAttribute("hidden");
  box.setAttribute("x", String(Math.min(a.x, b.x)));
  box.setAttribute("y", String(Math.min(a.y, b.y)));
  box.setAttribute("width", String(Math.abs(a.x - b.x)));
  box.setAttribute("height", String(Math.abs(a.y - b.y)));
}

/** Two corners in plot units as increasing ranges. */
export function toRanges(a: Point, b: Point): { x: [number, number]; y: [number, number] } {
  const ordered = (p: number, q: number): [number, number] => (p < q ? [p, q] : [q, p]);
  return { x: ordered(a.x, b.x), y: ordered(a.y, b.y) };
}

interface Handlers {
  hover: (at: Point | null) => void; // mouse only
  /** While dragging. By default a box is drawn. */
  drag?: (from: Point, to: Point) => void;
  tap: (at: Point, touch: boolean) => void;
  select: (from: Point, to: Point) => void;
  cancel: () => void;
}

/** Tell hovering, tapping and dragging apart. */
export function trackPointer(plot: HTMLElement, { hover, tap, select, cancel, drag = (a, b) => drawBox(plot, a, b) }: Handlers): void {
  let start: Point | null = null;
  const position = (event: PointerEvent): Point => {
    const { left, top } = plot.getBoundingClientRect();
    return { x: event.clientX - left, y: event.clientY - top };
  };
  plot.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    start = position(event);
    plot.setPointerCapture(event.pointerId);
  });
  plot.addEventListener("pointermove", (event) => {
    const at = position(event);
    if (start) {
      hover(null);
      drag(start, at);
    } else if (event.pointerType === "mouse") {
      hover(at);
    }
  });
  plot.addEventListener("pointerleave", () => hover(null));
  plot.addEventListener("pointercancel", () => {
    start = null;
    cancel();
  });
  plot.addEventListener("pointerup", (event) => {
    if (!start) return;
    const from = start;
    const at = position(event);
    start = null;
    hover(null);
    if (Math.hypot(at.x - from.x, at.y - from.y) < 6) tap(at, event.pointerType !== "mouse");
    else select(from, at);
  });
}

export function picture(image: Lens["image"]): HTMLElement {
  const node = document.createElement("span");
  node.className = "picture";
  if (image) {
    const element = new Image(480, 480);
    element.src = `/images/${image.file}`;
    element.alt = "";
    node.append(element);
  }
  return node;
}

/** Show a thumbnail with a caption next to the pointer, or hide it. */
export function showTip(plot: HTMLElement, at: Point | null, image: Lens["image"] = null, name = "", text = ""): void {
  plot.querySelector(".tip")?.remove();
  plot.style.cursor = at ? "pointer" : "";
  if (!at) return;
  const tip = document.createElement("div");
  tip.className = "tip";
  const title = document.createElement("b");
  title.textContent = name;
  const note = document.createElement("small");
  note.textContent = text;
  tip.append(picture(image), title, note);
  plot.append(tip);
  const { offsetWidth, offsetHeight } = tip;
  const left = at.x + 16 + offsetWidth > plot.clientWidth ? at.x - 16 - offsetWidth : at.x + 16;
  tip.style.left = `${Math.max(0, left)}px`;
  tip.style.top = `${Math.max(0, Math.min(at.y - 60, plot.clientHeight - offsetHeight))}px`;
}

let note: HTMLElement | null = null;

/** Show a short text next to the pointer, in window coordinates, or hide it. */
export function showNote(at: Point | null, title = "", text = ""): void {
  note?.remove();
  note = null;
  if (!at) return;
  note = document.createElement("div");
  note.className = "note-tip";
  const head = document.createElement("b");
  head.textContent = title;
  note.append(head, text);
  document.body.append(note);
  const fits = at.x + note.offsetWidth + 22 < innerWidth;
  note.style.left = `${Math.max(8, fits ? at.x + 14 : at.x - note.offsetWidth - 14)}px`;
  note.style.top = `${Math.max(4, at.y - note.offsetHeight - 10)}px`;
}

/** Image credit. The Legacy Surveys require this exact wording and link. */
export function showCredit(node: HTMLElement, image: Lens["image"]): void {
  node.textContent = image ? `${image.survey}, ${image.fov}″ wide. ` : "No survey image available.";
  if (!image?.survey.startsWith("DESI")) return;
  const link = document.createElement("a");
  link.href = "https://www.legacysurvey.org/acknowledgment/";
  link.textContent = "Legacy Surveys / D. Lang (Perimeter Institute)";
  node.append("Image: ", link);
}

export function saveFile(text: string, file: string, type: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = file;
  link.click();
  URL.revokeObjectURL(link.href);
}
