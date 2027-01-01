import {
  DELAY_PLOTS, delayParams, delayQuery, delaysCsv, daysText, matchingDelays, percentText, relativeError, sortLenses,
  type Delay, type DelayLens, type DelayQuery, type DelaySort, type DelayView,
} from "../lib/delays";
import { redshift } from "../lib/format";
import { adsPaper } from "../lib/links";
import { marks } from "../lib/marks";
import { SHAPES } from "../lib/plots";
import type { Point } from "../lib/skymap";
import { axesFrame, drawBox, picture, saveFile, showCredit, showTip, toRanges, trackPointer, type Frame } from "./plot";

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const lenses: DelayLens[] = JSON.parse(element("#lenses").textContent!);
const form = element<HTMLFormElement>("#filters");
const plot = element<HTMLDivElement>("#plot");
const side = element<HTMLElement>(".side");
const sort = element<HTMLSelectElement>("#sort");
const rows = new Map([...document.querySelectorAll<HTMLElement>("[data-item]")].map((row) => [row.dataset.item!, row]));
const total = lenses.reduce((sum, lens) => sum + lens.delays.length, 0);

let query = delayQuery(new URLSearchParams(location.search));
/** Lenses in the list, in order, with the delays that pass the filters. */
let selection = new Map<DelayLens, Delay[]>();
let current: DelayLens | null = null;
let hovered: DelayLens | null = null;
let frame: Frame;

const field = (name: string) => element<HTMLElement>(`[data-field="${name}"]`);

function fillForm(): void {
  const params = delayParams(query);
  for (const input of form.querySelectorAll("input")) {
    const value = params.get(input.name) ?? "";
    if (input.type === "checkbox") input.checked = value.split(",").includes(input.value);
    else input.value = value;
  }
}

function readForm(): Partial<DelayQuery> {
  const params = new URLSearchParams();
  const data = new FormData(form);
  for (const key of new Set(data.keys())) params.set(key, data.getAll(key).join(","));
  const { text, types, precise, lensKnown } = delayQuery(params);
  return { text, types, precise, lensKnown };
}

// Plot

function renderPlot(): void {
  const { axes, point, missing, title } = DELAY_PLOTS[query.view];
  frame = axesFrame(plot.clientWidth, plot.clientHeight, axes);
  const size = plot.clientWidth < 500 ? 0.75 : 1;
  const placed = lenses.flatMap((lens) =>
    lens.delays.flatMap((delay) => {
      const p = point(delay);
      return p ? [{ lens, kept: selection.get(lens)?.includes(delay) ?? false, ...frame.toPixels(p) }] : [];
    }),
  );
  const shape = ({ lens, kept, x, y }: (typeof placed)[number], state = kept ? "" : " faded") =>
    `<path class="${lens.type}${state}" data-point="${lens.slug}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${size})" d="${SHAPES[lens.type]}"/>`;
  // All delays of the lens in focus are joined and drawn last.
  const focus = hovered ?? current;
  const own = placed.filter((p) => p.lens === focus).sort((a, b) => a.x - b.x);
  const others = placed.filter((p) => p.lens !== focus).sort((a, b) => Number(a.kept) - Number(b.kept));
  const line = own.length > 1 ? `<path class="join" d="M${own.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}"/>` : "";
  const shown = placed.filter((p) => p.kept).length;
  plot.querySelector("svg")?.remove();
  plot.insertAdjacentHTML(
    "afterbegin",
    `<svg role="img" aria-label="${title}: ${shown} delays match">${frame.grid}${others.map((p) => shape(p)).join("")}${line}${own.map((p) => shape(p, " current")).join("")}<rect class="box" hidden/></svg>`,
  );
  if (query.box?.view === query.view) {
    const { x, y } = query.box;
    drawBox(plot, frame.toPixels({ x: x[0], y: y[0] }), frame.toPixels({ x: x[1], y: y[1] }));
  }
  const absent = total - placed.length;
  element("#hint").textContent = absent ? `Drag to select. Not shown: ${absent} ${missing}` : "Drag to select an area";
}

/** The closest delay that passes the filters. */
function nearest(at: Point, reach: number): { lens: DelayLens; delay: Delay } | null {
  let best: { lens: DelayLens; delay: Delay } | null = null;
  for (const [lens, delays] of selection) {
    for (const delay of delays) {
      const unit = DELAY_PLOTS[query.view].point(delay);
      if (!unit) continue;
      const p = frame.toPixels(unit);
      const distance = Math.hypot(p.x - at.x, p.y - at.y);
      if (distance < reach) [best, reach] = [{ lens, delay }, distance];
    }
  }
  return best;
}

function focusOn(lens: DelayLens | null): void {
  if (lens === hovered) return;
  hovered = lens;
  renderPlot();
}

trackPointer(plot, {
  hover: (at) => {
    const found = at && nearest(at, 10);
    focusOn(found?.lens ?? null);
    if (!found) return showTip(plot, null);
    const { pair, days, error } = found.delay;
    const text = `${pair[0]} and ${pair[1]}: ${daysText(days)}${error === null ? "" : ` ± ${daysText(error)}`} days`;
    showTip(plot, at, found.lens.image, found.lens.name, text);
  },
  tap: (at, touch) => {
    const found = nearest(at, touch ? 18 : 10);
    if (found) open(found.lens);
    else renderPlot();
  },
  select: (from, to) => update({ box: { view: query.view, ...toRanges(frame.toUnits(from), frame.toUnits(to)) } }),
  cancel: renderPlot,
});

// List and the selected lens

function renderList(): void {
  for (const row of rows.values()) row.hidden = true;
  let count = 0;
  for (const [lens, delays] of selection) {
    const row = rows.get(lens.slug)!;
    row.hidden = false;
    count += delays.length;
    const kept = new Set(delays.map((delay) => delay.pair));
    for (const mark of row.querySelectorAll<SVGElement>("[data-pair]")) mark.classList.toggle("out", !kept.has(mark.dataset.pair!));
    element("#items").append(row);
  }
  element("#count").textContent =
    `${selection.size} ${selection.size === 1 ? "lens" : "lenses"}, ${count} ${count === 1 ? "delay" : "delays"}`;
  element("#clear").toggleAttribute("hidden", !query.box);
  element("#empty").toggleAttribute("hidden", count > 0);
  element<HTMLButtonElement>("#download").disabled = count === 0;
}

function renderDetail(): void {
  element("#gallery").toggleAttribute("hidden", current !== null);
  element("#detail").toggleAttribute("hidden", current === null);
  if (!current) return;
  const lens = current;
  const view = picture(lens.image);
  if (lens.image) view.insertAdjacentHTML("beforeend", marks(lens.components, lens.image.fov));
  field("picture").replaceChildren(...view.childNodes);
  showCredit(field("credit"), lens.image);
  field("name").textContent = lens.name;
  field("about").textContent = `${lens.type}. Source z ${redshift(lens.z_source)}, lens z ${lens.z_lens.map(redshift).join(", ") || "unknown"}`;
  field("delays").replaceChildren(
    ...lens.delays.map((delay) => {
      const row = document.createElement("tr");
      const { pair, days, error } = delay;
      for (const text of [`${pair[0]} and ${pair[1]}`, daysText(days), error === null ? "–" : daysText(error), percentText(relativeError(delay))]) {
        const cell = row.insertCell();
        cell.textContent = text;
        if (row.cells.length > 1) cell.className = "num";
      }
      return row;
    }),
  );
  const paper = field("paper") as HTMLAnchorElement;
  paper.parentElement!.hidden = !lens.paper;
  if (lens.paper) {
    paper.href = adsPaper(lens.paper.bibcode);
    paper.textContent = lens.paper.text;
  }
  (field("page") as HTMLAnchorElement).href = `/lens/${lens.slug}/`;
  const order = [...selection.keys()];
  const place = order.indexOf(lens);
  element<HTMLButtonElement>('[data-step="-1"]').disabled = place <= 0;
  element<HTMLButtonElement>('[data-step="1"]').disabled = place < 0 || place === order.length - 1;
}

let listScroll = 0;

function open(lens: DelayLens): void {
  const first = !current;
  if (first) listScroll = side.scrollTop;
  current = lens;
  hovered = null;
  renderDetail();
  renderPlot();
  side.scrollTop = 0;
  if (first) {
    field("name").focus({ preventScroll: true });
    // On a phone the panel is below the chart.
    if (side.getBoundingClientRect().top > innerHeight / 2) side.scrollIntoView({ block: "start" });
  }
}

function close(): void {
  const lens = current;
  current = null;
  renderDetail();
  renderPlot();
  side.scrollTop = listScroll;
  if (lens) rows.get(lens.slug)?.focus({ preventScroll: true });
}

function step(by: number): void {
  const order = [...selection.keys()];
  const place = current ? order.indexOf(current) : -1;
  if (place >= 0 && order[place + by]) open(order[place + by]);
}

// Updates

function update(changes: Partial<DelayQuery>): void {
  query = { ...query, ...changes };
  selection = new Map();
  for (const lens of sortLenses(lenses, query.sort)) {
    const delays = matchingDelays(lens, query);
    if (delays.length) selection.set(lens, delays);
  }
  hovered = null;
  if (current && (changes.box || !selection.has(current))) current = null;
  renderList();
  renderDetail();
  renderPlot();
  sort.value = query.sort;
  for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) tab.ariaPressed = String(tab.dataset.view === query.view);
  const { text, types, precise, lensKnown, box } = query;
  element<HTMLButtonElement>("#reset").disabled = !(text.trim() || types.length || precise || lensKnown || box);
  const params = delayParams(query).toString();
  history.replaceState(null, "", params ? `?${params}` : location.pathname);
}

form.addEventListener("input", () => update(readForm()));
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  update({ text: "", types: [], precise: false, lensKnown: false, box: null });
  fillForm();
});
for (const tab of document.querySelectorAll<HTMLElement>("[data-view]")) {
  tab.addEventListener("click", () => update({ view: tab.dataset.view as DelayView }));
}
sort.addEventListener("change", () => update({ sort: sort.value as DelaySort }));
element("#clear").addEventListener("click", () => update({ box: null }));
element("#close").addEventListener("click", close);
for (const button of document.querySelectorAll<HTMLElement>("[data-step]")) {
  button.addEventListener("click", () => step(Number(button.dataset.step)));
}
const rowLens = (event: Event) => {
  const slug = (event.target as Element).closest<HTMLElement>("[data-item]")?.dataset.item;
  return lenses.find((lens) => lens.slug === slug) ?? null;
};
element("#items").addEventListener("pointerover", (event) => focusOn(rowLens(event)));
element("#items").addEventListener("pointerleave", () => focusOn(null));
element("#items").addEventListener("click", (event) => {
  const lens = rowLens(event);
  const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
  if (!lens || ctrlKey || metaKey || shiftKey) return; // the browser opens the lens page
  event.preventDefault();
  open(lens);
});
document.addEventListener("keydown", (event) => {
  if (!current || (event.target as Element).matches("input, select")) return;
  if (event.key === "Escape") close();
  if (event.key === "ArrowLeft") step(-1);
  if (event.key === "ArrowRight") step(1);
});
element("#download").addEventListener("click", () => {
  const selected = [...selection].flatMap(([lens, delays]) => delays.map((delay) => ({ lens, delay })));
  saveFile(delaysCsv(selected), "gls_time_delays_selection.csv", "text/csv");
});
new ResizeObserver(() => renderPlot()).observe(plot);

fillForm();
update({});
