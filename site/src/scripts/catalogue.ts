import { EMPTY, fixed, redshift } from "../lib/format";
import { adsPaper } from "../lib/links";
import { marks, type Mark } from "../lib/marks";
import { PLOTS, SHAPES, type View } from "../lib/plots";
import { defaultQuery, fromParams, matches, parsePosition, select, toCsv, toParams, type Query } from "../lib/query";
import { fromStops, histogram, RANGE_KEYS, rangeText, SCALES, toStops } from "../lib/ranges";
import { graticule, hammer, type Point } from "../lib/skymap";
import type { Lens, Summary } from "../lib/types";

export interface Item extends Summary {
  image: Lens["image"];
  components: Mark[];
}

const PAGE = 60; // thumbnails shown at once
const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const systems: Item[] = JSON.parse(element("#systems").textContent!);
const bySlug = new Map(systems.map((lens) => [lens.slug, lens]));
const form = element<HTMLFormElement>("#filters");
const plot = element<HTMLDivElement>("#plot");
const side = element<HTMLElement>(".side");
const tiles = new Map([...document.querySelectorAll<HTMLElement>("[data-tile]")].map((tile) => [tile.dataset.tile!, tile]));
const sort = element<HTMLSelectElement>("#sort");

let query = fromParams(new URLSearchParams(location.search));
let selection: Item[] = systems;
let current: Item | null = null;
let shown = PAGE;

// Filters

/** The form uses the same names as the URL, so both are read by fromParams. */
function readForm(): Query {
  const params = new URLSearchParams();
  const data = new FormData(form);
  for (const key of new Set(data.keys())) params.set(key, data.getAll(key).join(","));
  const { text, radius, types, delays, gaia } = fromParams(params);
  return { ...query, text, radius, types, delays, gaia };
}

function fillForm(): void {
  const params = toParams(query);
  for (const input of form.querySelectorAll("input")) {
    const value = params.get(input.name);
    if (input.type === "checkbox") input.checked = (value ?? "").split(",").includes(input.value);
    else input.value = value ?? "";
  }
  (form.elements.namedItem("r") as HTMLInputElement).value = String(query.radius);
}

function renderRanges(): void {
  for (const key of RANGE_KEYS) {
    const node = element(`[data-range="${key}"]`);
    const [low, high] = toStops(key, query[key]);
    const [from, to] = node.querySelectorAll("input");
    from.value = String(low);
    to.value = String(high);
    // At the right end the lower handle must stay reachable.
    from.style.zIndex = low > SCALES[key].stops.length / 2 ? "1" : "";
    node.querySelector("span")!.textContent = rangeText(key, query[key]);
    const counts = histogram(systems, query, key);
    const highest = Math.max(1, ...counts);
    node.querySelectorAll<HTMLElement>(".bins i").forEach((bar, i) => {
      bar.style.height = counts[i] ? `${Math.max(5, (100 * counts[i]) / highest)}%` : "0";
      bar.classList.toggle("on", i >= low && i < high);
    });
  }
}

// Plot

let toPixels: (p: Point) => Point = (p) => p;
let toUnits: (p: Point) => Point = (p) => p;

function renderPlot(): void {
  const { point, axes, missing } = PLOTS[query.view];
  const width = plot.clientWidth;
  const height = plot.clientHeight;
  let grid: string;
  if (axes) {
    const edge = { left: 52, right: width - 12, top: 14, bottom: height - 42 };
    const { x, y } = axes;
    const kx = (edge.right - edge.left) / (x.range[1] - x.range[0]);
    const ky = (edge.bottom - edge.top) / (y.range[1] - y.range[0]);
    toPixels = (p) => ({ x: edge.left + (p.x - x.range[0]) * kx, y: edge.bottom - (p.y - y.range[0]) * ky });
    toUnits = (p) => ({ x: x.range[0] + (p.x - edge.left) / kx, y: y.range[0] + (edge.bottom - p.y) / ky });
    grid =
      x.ticks
        .map(({ at, text }) => {
          const px = toPixels({ x: at, y: 0 }).x;
          return `<path class="axis" d="M${px} ${edge.top}V${edge.bottom}"/><text x="${px}" y="${edge.bottom + 18}" text-anchor="middle">${text}</text>`;
        })
        .join("") +
      y.ticks
        .map(({ at, text }) => {
          const py = toPixels({ x: 0, y: at }).y;
          return `<path class="axis" d="M${edge.left} ${py}H${edge.right}"/><text x="${edge.left - 8}" y="${py + 4}" text-anchor="end">${text}</text>`;
        })
        .join("") +
      `<text x="${(edge.left + edge.right) / 2}" y="${height - 5}" text-anchor="middle">${x.title}</text>` +
      `<text transform="translate(13 ${(edge.top + edge.bottom) / 2}) rotate(-90)" text-anchor="middle">${y.title}</text>`;
  } else {
    const scale = Math.min((width - 16) / 5.7, (height - 16) / 2.87);
    toPixels = (p) => ({ x: width / 2 + p.x * scale, y: height / 2 + p.y * scale });
    toUnits = (p) => ({ x: (p.x - width / 2) / scale, y: (p.y - height / 2) / scale });
    grid =
      `<g transform="translate(${width / 2} ${height / 2}) scale(${scale})">${graticule()
        .map((d) => `<path class="axis" d="${d}" vector-effect="non-scaling-stroke"/>`)
        .join("")}</g>` +
      [[120, "l = 120°"], [0, "0°"], [240, "240°"]]
        .map(([l, text]) => {
          const p = toPixels(hammer(Number(l), 0));
          return `<text x="${p.x + 5}" y="${p.y - 5}">${text}</text>`;
        })
        .join("");
  }
  const visible = new Set(selection);
  const placed = systems.flatMap((lens) => {
    const p = point(lens);
    return p ? [{ lens, ...toPixels(p) }] : [];
  });
  // Matching lenses are drawn over the faded ones.
  placed.sort((a, b) => Number(visible.has(a.lens)) - Number(visible.has(b.lens)));
  const size = width < 500 ? 0.75 : 1;
  const points = placed.map(({ lens, x, y }) => {
    const state = `${visible.has(lens) ? "" : " faded"}${lens === current ? " current" : ""}`;
    return `<path class="${lens.type}${state}" data-point="${lens.slug}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})" d="${SHAPES[lens.type]}"/>`;
  });
  plot.innerHTML = `<svg role="img" aria-label="${PLOTS[query.view].title}: ${selection.length} lenses match">${grid}${points.join("")}<rect class="box" hidden/></svg>`;
  if (query.box?.view === query.view) {
    const { x, y } = query.box;
    drawBox(toPixels({ x: x[0], y: y[0] }), toPixels({ x: x[1], y: y[1] }));
  }
  const absent = systems.length - placed.length;
  element("#hint").textContent = absent ? `Drag to select. Not shown: ${absent} ${missing}` : "Drag to select an area";
}

function drawBox(a: Point, b: Point): void {
  const box = element("#plot .box");
  box.removeAttribute("hidden");
  box.setAttribute("x", String(Math.min(a.x, b.x)));
  box.setAttribute("y", String(Math.min(a.y, b.y)));
  box.setAttribute("width", String(Math.abs(a.x - b.x)));
  box.setAttribute("height", String(Math.abs(a.y - b.y)));
}

const pointer = (event: PointerEvent): Point => {
  const { left, top } = plot.getBoundingClientRect();
  return { x: event.clientX - left, y: event.clientY - top };
};

/** The closest lens within reach of the pointer. Matching lenses win over faded ones. */
function nearest(at: Point, reach: number): Item | null {
  const close = (lenses: Item[]) => {
    let best: Item | null = null;
    let distance = reach;
    for (const lens of lenses) {
      const unit = PLOTS[query.view].point(lens);
      if (!unit) continue;
      const p = toPixels(unit);
      const d = Math.hypot(p.x - at.x, p.y - at.y);
      if (d < distance) [best, distance] = [lens, d];
    }
    return best;
  };
  return close(selection) ?? close(systems);
}

let start: Point | null = null;
let tip: HTMLElement | null = null;

function showTip(lens: Item | null, at: Point): void {
  tip?.remove();
  tip = null;
  plot.style.cursor = lens ? "pointer" : "";
  if (!lens) return;
  tip = document.createElement("div");
  tip.className = "tip";
  const name = document.createElement("b");
  name.textContent = lens.name;
  tip.append(picture(lens), name);
  tip.style.left = `${Math.min(at.x + 14, plot.clientWidth - 136)}px`;
  tip.style.top = `${Math.max(0, Math.min(at.y - 60, plot.clientHeight - 165))}px`;
  plot.append(tip);
}

plot.addEventListener("pointerdown", (event) => {
  if (event.button !== 0) return;
  start = pointer(event);
  plot.setPointerCapture(event.pointerId);
});
plot.addEventListener("pointermove", (event) => {
  const at = pointer(event);
  if (start) {
    showTip(null, at);
    drawBox(start, at);
  } else if (event.pointerType === "mouse") {
    showTip(nearest(at, 9), at);
  }
});
plot.addEventListener("pointerleave", (event) => showTip(null, pointer(event)));
plot.addEventListener("pointercancel", () => {
  start = null;
  renderPlot();
});
plot.addEventListener("pointerup", (event) => {
  if (!start) return;
  const from = start;
  const at = pointer(event);
  start = null;
  showTip(null, at);
  if (Math.hypot(at.x - from.x, at.y - from.y) < 6) {
    const lens = nearest(at, event.pointerType === "mouse" ? 9 : 18);
    if (lens) open(lens);
    else renderPlot();
    return;
  }
  const a = toUnits(from);
  const b = toUnits(at);
  const ordered = (p: number, q: number): [number, number] => (p < q ? [p, q] : [q, p]);
  update({ box: { view: query.view, x: ordered(a.x, b.x), y: ordered(a.y, b.y) } });
});

// Gallery and the selected lens

function picture(lens: Item): HTMLElement {
  const node = document.createElement("span");
  node.className = "picture";
  if (lens.image) {
    const image = new Image(480, 480);
    image.src = `/images/${lens.image.file}`;
    image.alt = "";
    node.append(image);
  }
  return node;
}

function renderGallery(): void {
  const visible = new Set(selection.slice(0, shown).map((lens) => lens.slug));
  for (const [slug, tile] of tiles) tile.hidden = !visible.has(slug);
  element("#tiles").append(...selection.map((lens) => tiles.get(lens.slug)!));
  const count = selection.length;
  element("#count").textContent = `${count} ${count === 1 ? "lens" : "lenses"}${query.box ? " selected" : ""}`;
  element("#clear").toggleAttribute("hidden", !query.box);
  element("#empty").toggleAttribute("hidden", count > 0);
  element<HTMLButtonElement>("#download").disabled = count === 0;
  const rest = count - shown;
  const more = element("#more");
  more.toggleAttribute("hidden", rest <= 0);
  more.textContent = `Show ${Math.min(rest, PAGE)} more`;
}

function renderDetail(): void {
  element("#gallery").toggleAttribute("hidden", current !== null);
  element("#detail").toggleAttribute("hidden", current === null);
  if (!current) return;
  const lens = current;
  const field = (name: string) => element<HTMLElement>(`[data-field="${name}"]`);
  const view = picture(lens);
  if (lens.image) view.insertAdjacentHTML("beforeend", marks(lens.components, lens.image.fov));
  field("picture").replaceChildren(...view.childNodes);
  const credit = field("credit");
  credit.textContent = lens.image ? `${lens.image.survey}, ${lens.image.fov}″ wide. ` : "No survey image available.";
  if (lens.image?.survey.startsWith("DESI")) {
    const link = document.createElement("a");
    link.href = "https://www.legacysurvey.org/acknowledgment/";
    link.textContent = "Legacy Surveys / D. Lang (Perimeter Institute)";
    credit.append("Image: ", link);
  }
  field("name").textContent = lens.name;
  field("position").textContent = `${lens.ra_str} ${lens.dec_str}`;
  field("type").textContent = lens.type;
  field("separation").textContent = lens.separation === null ? EMPTY : `${fixed(lens.separation, 2)}″`;
  field("zs").textContent = redshift(lens.z_source);
  field("zl").textContent = lens.z_lens.map(redshift).join(", ") || EMPTY;
  field("delays").textContent = lens.delays ? String(lens.delays) : EMPTY;
  (field("page") as HTMLAnchorElement).href = `/lens/${lens.slug}/`;
  const paper = field("paper") as HTMLAnchorElement;
  paper.href = adsPaper(lens.bibcode);
  paper.textContent = lens.discovery;
  const place = selection.indexOf(lens);
  element<HTMLButtonElement>('[data-step="-1"]').disabled = place <= 0;
  element<HTMLButtonElement>('[data-step="1"]').disabled = place < 0 || place === selection.length - 1;
}

let galleryScroll = 0;

function open(lens: Item): void {
  const first = !current;
  if (first) galleryScroll = side.scrollTop;
  current = lens;
  renderDetail();
  renderPlot();
  side.scrollTop = 0;
  if (first) {
    element<HTMLElement>('[data-field="name"]').focus({ preventScroll: true });
    // On a phone the panel is below the map.
    if (side.getBoundingClientRect().top > innerHeight / 2) side.scrollIntoView({ block: "start" });
  }
}

function close(): void {
  const lens = current;
  current = null;
  renderDetail();
  renderPlot();
  side.scrollTop = galleryScroll;
  if (lens) tiles.get(lens.slug)?.focus({ preventScroll: true });
}

function step(by: number): void {
  const lens = current && selection[selection.indexOf(current) + by];
  if (lens && selection.includes(current!)) open(lens);
}

// Updates

function update(changes: Partial<Query>): void {
  query = { ...query, ...changes };
  selection = select(systems, query) as Item[];
  shown = PAGE;
  if (current && (changes.box || !matches(current, query))) current = null;
  render();
}

function render(): void {
  renderRanges();
  renderGallery();
  renderDetail();
  renderPlot();
  element("#radius").toggleAttribute("hidden", !parsePosition(query.text));
  for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) {
    tab.ariaPressed = String(tab.dataset.view === query.view);
  }
  const order = (query.descending ? "-" : "") + query.sort;
  sort.value = order;
  const params = toParams(query).toString();
  const { view, sort: key, descending } = query;
  element<HTMLButtonElement>("#reset").disabled = params === toParams({ ...defaultQuery(), view, sort: key, descending }).toString();
  history.replaceState(null, "", params ? `?${params}` : location.pathname);
}

form.addEventListener("input", () => update(readForm()));
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  const { view, sort: key, descending } = query;
  query = { ...defaultQuery(), view, sort: key, descending };
  fillForm();
  update({});
});
for (const key of RANGE_KEYS) {
  const inputs = element(`[data-range="${key}"]`).querySelectorAll("input");
  const [from, to] = inputs;
  for (const input of inputs) {
    input.addEventListener("input", () => {
      // The handles may not cross or meet: an empty range finds nothing.
      if (input === from) from.value = String(Math.min(+from.value, +to.value - 1));
      else to.value = String(Math.max(+to.value, +from.value + 1));
      update({ [key]: fromStops(key, +from.value, +to.value) });
    });
  }
}
for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) {
  tab.addEventListener("click", () => {
    query.view = tab.dataset.view as View;
    render();
  });
}
sort.addEventListener("change", () => {
  update({ sort: sort.value.replace("-", "") as Query["sort"], descending: sort.value.startsWith("-") });
});
element("#tiles").addEventListener("click", (event) => {
  const tile = (event.target as Element).closest<HTMLElement>("[data-tile]");
  const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
  if (!tile || ctrlKey || metaKey || shiftKey) return; // the browser opens the lens page
  event.preventDefault();
  open(bySlug.get(tile.dataset.tile!)!);
});
element("#clear").addEventListener("click", () => update({ box: null }));
element("#more").addEventListener("click", () => {
  shown += PAGE;
  renderGallery();
});
element("#close").addEventListener("click", close);
for (const button of document.querySelectorAll<HTMLElement>("[data-step]")) {
  button.addEventListener("click", () => step(Number(button.dataset.step)));
}
document.addEventListener("keydown", (event) => {
  if (!current || (event.target as Element).matches("input, select")) return;
  if (event.key === "Escape") close();
  if (event.key === "ArrowLeft") step(-1);
  if (event.key === "ArrowRight") step(1);
});
element("#download").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toCsv(selection)], { type: "text/csv" }));
  link.download = "gls_selection.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});
new ResizeObserver(() => renderPlot()).observe(plot);

fillForm();
update({});
