import { defaultQuery, fromParams, matches, toParams, TYPES } from "../lib/query";
import { fromStops, histogram, RANGE_KEYS, rangeText, SCALES, toStops, type RangeKey } from "../lib/ranges";
import type { Point } from "../lib/skymap";
import { axisMaximum, cumulative, KNOWN, percent, TICKS, topPapers, type StatLens } from "../lib/stats";
import { picture, trackPointer } from "./plot";

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const { items, sources }: { items: StatLens[]; sources: Record<string, { url: string; text: string; title: string }> } = JSON.parse(
  element("#lenses").textContent!,
);
const form = element<HTMLFormElement>("#filters");
const growth = element<HTMLElement>("#growth");
const FILM = 40; // images shown at once
const MARGIN = { left: 30, right: 6, top: 10, bottom: 22 };

let query = fromParams(new URLSearchParams(location.search));

// Histograms

const chart = (key: RangeKey) => element<HTMLElement>(`[data-chart="${key}"] .chart`);
/** Lenses of each type between neighbouring stops, without the range of this chart. */
const countTypes = (key: RangeKey) => TYPES.map((type) => histogram(items.filter((lens) => lens.type === type), query, key));
const binWidth = (key: RangeKey, node = chart(key)) =>
  (node.clientWidth - MARGIN.left - MARGIN.right) / (SCALES[key].stops.length - 1);

/** Horizontal lines at a half and at the top, and labels below. */
function axes(key: RangeKey, node: HTMLElement, top: number, toY: (value: number) => number): string {
  const end = node.clientWidth - MARGIN.right;
  const rows = [top / 2, top].map(
    (value) =>
      `<path class="axis" d="M${MARGIN.left} ${toY(value)}H${end}"/><text x="${MARGIN.left - 5}" y="${toY(value) + 4}" text-anchor="end">${value}</text>`,
  );
  const labels = TICKS[key].map((value) => {
    const x = MARGIN.left + (SCALES[key].stops.indexOf(value) + (key === "year" ? 0.5 : 0)) * binWidth(key, node);
    return `<text x="${x}" y="${node.clientHeight - 5}" text-anchor="middle">${value}</text>`;
  });
  return `${rows.join("")}<path class="axis" d="M${MARGIN.left} ${toY(0)}H${end}"/>${labels.join("")}`;
}

const isSelected = (key: RangeKey) => query[key].some((limit) => limit !== null);

function rangeBox(key: RangeKey, node: HTMLElement): string {
  if (!isSelected(key)) return "";
  const [low, high] = toStops(key, query[key]);
  const bin = binWidth(key, node);
  const height = node.clientHeight - MARGIN.bottom - MARGIN.top + 6;
  return `<rect class="range" x="${MARGIN.left + low * bin}" y="${MARGIN.top - 6}" width="${(high - low) * bin}" height="${height}"/>`;
}

const svg = (node: HTMLElement, label: string, content: string) =>
  `<svg width="${node.clientWidth}" height="${node.clientHeight}" role="img" aria-label="${label}">${content}</svg>`;

function renderChart(key: RangeKey): void {
  const node = chart(key);
  const { stops, values, title } = SCALES[key];
  const counts = countTypes(key);
  const totals = stops.slice(1).map((_, i) => counts.reduce((sum, type) => sum + type[i], 0));
  const bin = binWidth(key);
  const bottom = node.clientHeight - MARGIN.bottom;
  const top = axisMaximum(Math.max(...totals));
  const unit = (bottom - MARGIN.top) / top;
  const [low, high] = toStops(key, query[key]);
  const bars = totals.map((total, i) => {
    if (!total) return "";
    const x = MARGIN.left + i * bin + Math.min(1, bin / 6);
    const w = bin - 2 * Math.min(1, bin / 6);
    let y = bottom;
    const parts = TYPES.map((type, t) => {
      const size = counts[t][i] * unit;
      if (!size) return "";
      y -= size;
      // A thin gap separates the types.
      return `<rect class="${type}" x="${x}" y="${y}" width="${w}" height="${Math.max(1, size - 1)}"/>`;
    });
    return `<g${i < low || i >= high ? ' class="out"' : ""}>${parts.join("")}</g>`;
  });
  const label = `${title}: histogram of ${totals.reduce((a, b) => a + b, 0)} values`;
  node.innerHTML = svg(node, label, axes(key, node, top, (value) => bottom - value * unit) + bars.join("") + rangeBox(key, node));

  const selected = isSelected(key);
  const head = node.parentElement!;
  const unknown = items.filter((lens) => !values(lens).length && matches(lens, { ...query, [key]: [null, null] })).length;
  head.querySelector("small")!.textContent = selected ? rangeText(key, query[key]) : unknown ? `${unknown} unknown` : "";
  head.querySelector("button")!.hidden = !selected;
}

/** Number of known lenses at the end of each year, one type on top of another. */
function renderGrowth(): void {
  const counts = countTypes("year").map(cumulative);
  const years = counts[0].map((_, i) => i);
  const levels = [years.map(() => 0)]; // edges of the areas
  for (const type of counts) levels.push(type.map((n, i) => n + levels.at(-1)![i]));
  const totals = levels.at(-1)!;
  const top = axisMaximum(totals.at(-1)!);
  const bottom = growth.clientHeight - MARGIN.bottom;
  const toY = (value: number) => bottom - (value * (bottom - MARGIN.top)) / top;
  const bin = binWidth("year", growth);
  const edge = (level: number[]) => years.map((i) => `${MARGIN.left + (i + 0.5) * bin} ${toY(level[i])}`);
  const areas = TYPES.map((type, t) =>
    counts[t].at(-1) ? `<path class="area ${type}" d="M${[...edge(levels[t + 1]), ...edge(levels[t]).reverse()].join("L")}Z"/>` : "",
  );
  const content = `${axes("year", growth, top, toY)}${areas.join("")}${rangeBox("year", growth)}<path class="cross"/>`;
  growth.innerHTML = svg(growth, `Number of known lenses by year, ${totals.at(-1)} at the end`, content);
}

const binAt = (key: RangeKey, { x }: Point, node: HTMLElement) =>
  Math.max(0, Math.min(SCALES[key].stops.length - 2, Math.floor((x - MARGIN.left) / binWidth(key, node))));

const typeLines = (numbers: number[]) => TYPES.flatMap((type, t) => (numbers[t] ? [`${type}: ${numbers[t]}`] : []));

/** Select a range by dragging, and describe the bin under the mouse. */
function connect(key: RangeKey, node: HTMLElement, describe: (bin: number | null) => [string, string]): void {
  const select = (final: boolean) => (from: Point, to: Point) => {
    const [a, b] = [binAt(key, from, node), binAt(key, to, node)];
    query[key] = fromStops(key, Math.min(a, b), Math.max(a, b) + 1);
    render(final);
  };
  trackPointer(node, {
    hover: (at) => {
      const text = describe(at && binAt(key, at, node));
      if (!at) return showNote(null);
      const { left, top } = node.getBoundingClientRect();
      showNote({ x: left + at.x, y: top + at.y }, ...text);
    },
    drag: select(false),
    tap: (at) => select(true)(at, at),
    select: select(true),
    cancel: () => render(true),
  });
}

for (const key of RANGE_KEYS) {
  const { stops } = SCALES[key];
  connect(key, chart(key), (bin) => {
    if (bin === null) return ["", ""];
    const lines = typeLines(countTypes(key).map((type) => type[bin]));
    return [rangeText(key, [stops[bin], stops[bin + 1]]), lines.join("\n") || "No lenses"];
  });
  chart(key).parentElement!.querySelector("button")!.addEventListener("click", () => {
    query[key] = [null, null];
    render(true);
  });
}

connect("year", growth, (bin) => {
  const x = MARGIN.left + ((bin ?? 0) + 0.5) * binWidth("year", growth);
  growth.querySelector(".cross")!.setAttribute("d", bin === null ? "" : `M${x} ${MARGIN.top}V${growth.clientHeight - MARGIN.bottom}`);
  if (bin === null) return ["", ""];
  const counts = countTypes("year");
  const known = counts.map((type) => cumulative(type)[bin]);
  const sum = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0);
  const year = SCALES.year.stops[bin];
  return [`By the end of ${year}: ${sum(known)}`, [...typeLines(known), `Found in ${year}: ${sum(counts.map((type) => type[bin]))}`].join("\n")];
});

// Note next to the pointer

let note: HTMLElement | null = null;

function showNote(at: Point | null, title = "", text = ""): void {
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

// Bars

function bar(label: Node | string, part: StatLens[], whole: number, number: string, noteTitle: string): HTMLElement {
  const row = document.createElement("div");
  const name = document.createElement("span");
  name.append(label);
  const track = document.createElement("span");
  track.className = "track";
  const counts = TYPES.map((type) => part.filter((lens) => lens.type === type).length);
  TYPES.forEach((type, t) => {
    if (!counts[t]) return;
    const piece = document.createElement("i");
    piece.className = type;
    piece.style.width = `${(100 * counts[t]) / whole}%`;
    track.append(piece);
  });
  const text = TYPES.flatMap((type, t) => (counts[t] ? [`${type}: ${counts[t]}`] : [])).join("\n") || "No lenses";
  track.addEventListener("pointermove", (event) => showNote({ x: event.clientX, y: event.clientY }, noteTitle, text));
  track.addEventListener("pointerleave", () => showNote(null));
  const value = document.createElement("span");
  value.className = "number";
  value.textContent = number;
  row.append(name, track, value);
  return row;
}

function renderBars(selection: StatLens[]): void {
  element("#known").replaceChildren(
    ...KNOWN.map(([title, test]) => {
      const part = selection.filter(test);
      return bar(title, part, selection.length, `${part.length} of ${selection.length} (${percent(part.length, selection.length)}%)`, title);
    }),
  );
  const papers = topPapers(selection, KNOWN.length);
  element("#papers").replaceChildren(
    ...papers.map(([code, lenses]) => {
      const link = document.createElement("a");
      link.href = sources[code].url;
      link.textContent = sources[code].text;
      return bar(link, lenses, papers[0][1].length, String(lenses.length), sources[code].title);
    }),
  );
}

function renderFilm(selection: StatLens[]): void {
  const film = element("#film");
  film.replaceChildren(
    ...selection.slice(0, FILM).map((lens) => {
      const link = document.createElement("a");
      link.className = "picture";
      link.href = `/lens/${lens.slug}/`;
      const name = document.createElement("span");
      name.textContent = lens.name;
      const image = picture(lens.image).firstElementChild as HTMLImageElement | null;
      if (image) image.loading = "lazy";
      link.append(...(image ? [image] : []), name);
      return link;
    }),
  );
  if (!selection.length) film.textContent = "No lens fits this selection. Press Reset.";
  film.scrollLeft = 0;
}

// Updates

function renderCharts(): void {
  for (const key of RANGE_KEYS) renderChart(key);
  renderGrowth();
}

/** While a range is being dragged the images and the address stay as they are. */
function render(final: boolean): void {
  const selection = items.filter((lens) => matches(lens, query));
  renderCharts();
  renderBars(selection);
  element("#count").textContent = `${selection.length} of ${items.length} lenses`;
  if (!final) return;
  renderFilm(selection);
  const params = toParams(query).toString();
  element<HTMLAnchorElement>("#map").href = params ? `/?${params}` : "/";
  element<HTMLButtonElement>("#reset").disabled = !params;
  history.replaceState(null, "", params ? `?${params}` : location.pathname);
}

const fillForm = () => {
  for (const input of form.querySelectorAll("input")) input.checked = query.types.some((type) => type === input.value);
};
form.addEventListener("input", () => {
  const chosen = new FormData(form).getAll("type");
  query.types = TYPES.filter((type) => chosen.includes(type));
  render(true);
});
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  query = defaultQuery();
  fillForm();
  render(true);
});
new ResizeObserver(renderCharts).observe(element(".panels"));

fillForm();
render(true);
