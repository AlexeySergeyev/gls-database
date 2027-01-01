import { adsPaper } from "../lib/links";
import {
  inYears, lensesOf, matchesPaper, paperParams, paperQuery, plural, ROLES, searchText, type PaperItem, type PaperQuery,
} from "../lib/papers";
import type { Point } from "../lib/skymap";
import type { Lens } from "../lib/types";
import { copyText } from "./copy";
import { drawBox, picture, saveFile, showNote, trackPointer } from "./plot";

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const { items, names }: { items: PaperItem[]; names: Record<string, Pick<Lens, "name" | "aliases" | "image">> } = JSON.parse(
  element("#papers").textContent!,
);
const search = new Map(
  items.map((paper) => [paper, searchText(paper, paper.lenses.flatMap(({ slug }) => [names[slug].name, ...names[slug].aliases]))]),
);
const rows = new Map([...document.querySelectorAll<HTMLElement>("[data-item]")].map((row) => [row.dataset.item!, row]));
const byCode = new Map(items.map((paper) => [paper.bibcode, paper]));
const form = element<HTMLFormElement>("#filters");
const plot = element<HTMLDivElement>("#plot");
const side = element<HTMLElement>(".side");
const field = (name: string) => element<HTMLElement>(`[data-field="${name}"]`);

const start = new URLSearchParams(location.search);
let query = paperQuery(start);
let selection: PaperItem[] = [];
let current: PaperItem | null = byCode.get(start.get("paper") ?? "") ?? null;

// Chart: every square is a paper

const FIRST = Math.min(...items.map((paper) => paper.year));
const LAST = Math.max(...items.map((paper) => paper.year));
const EDGE = 8;
const AXIS = 24; // height of the labels
const tallest = Math.max(...[...Map.groupBy(items, (paper) => paper.year).values()].map((papers) => papers.length));
let columns = new Map<number, PaperItem[]>(); // from the bottom up

const size = () => {
  const width = (plot.clientWidth - 2 * EDGE) / (LAST - FIRST + 1);
  const bottom = plot.clientHeight - AXIS;
  return { width, bottom, height: Math.min(width, (bottom - EDGE) / tallest) };
};
const count = (paper: PaperItem) => lensesOf(paper, query.roles).length;
const level = (number: number) => (number > 9 ? "many" : number > 1 ? "some" : "few");

function renderPlot(): void {
  const { width, bottom, height } = size();
  const fits = new Set(items.filter((paper) => matchesPaper(paper, search.get(paper)!, query)));
  columns = Map.groupBy(
    [...items].sort((a, b) => Number(fits.has(b)) - Number(fits.has(a)) || count(b) - count(a)),
    (paper) => paper.year,
  );
  const cells = [...columns].flatMap(([year, papers]) =>
    papers.map((paper, i) => {
      const kept = fits.has(paper) && inYears(paper, query);
      const x = EDGE + (year - FIRST) * width + 1;
      const y = bottom - (i + 1) * height + 1;
      return `<rect class="${kept ? level(count(paper)) : "out"}${paper === current ? " current" : ""}" x="${x}" y="${y}" width="${width - 2}" height="${height - 2}" rx="2"/>`;
    }),
  );
  const labels = [1980, 1990, 2000, 2010, 2020].map(
    (year) => `<text x="${EDGE + (year - FIRST + 0.5) * width}" y="${bottom + 18}" text-anchor="middle">${year}</text>`,
  );
  plot.innerHTML = `<svg role="img" aria-label="Papers by year: ${selection.length} selected">${cells.join("")}<path class="axis" d="M${EDGE} ${bottom}H${plot.clientWidth - EDGE}"/>${labels.join("")}<rect class="box" hidden/></svg>`;
  if (!query.years) return;
  const [from, to] = query.years.map((year) => EDGE + (year - FIRST) * width);
  drawBox(plot, { x: from, y: 2 }, { x: to + width, y: bottom });
}

const yearAt = ({ x }: Point) => Math.max(FIRST, Math.min(LAST, FIRST + Math.floor((x - EDGE) / size().width)));
const paperAt = (at: Point) => {
  const { bottom, height } = size();
  return columns.get(yearAt(at))?.[Math.floor((bottom - at.y) / height)];
};
const selectYears = (from: Point, to: Point) => {
  const years = [yearAt(from), yearAt(to)].sort((a, b) => a - b);
  update({ years: [years[0], years[1]] });
};

trackPointer(plot, {
  hover: (at) => {
    const paper = at && paperAt(at);
    plot.style.cursor = paper ? "pointer" : "";
    if (!paper) return showNote(null);
    const { left, top } = plot.getBoundingClientRect();
    showNote({ x: left + at.x, y: top + at.y }, `${paper.short}, ${plural(count(paper) || paper.lenses.length, "lens", "lenses")}`, paper.title);
  },
  drag: selectYears,
  select: selectYears,
  tap: (at) => {
    const paper = paperAt(at);
    if (paper) open(paper);
    else selectYears(at, at);
  },
  cancel: renderPlot,
});

// List and the selected paper

function renderList(): void {
  const shown = new Set(selection);
  for (const paper of items) {
    const row = rows.get(paper.bibcode)!;
    row.hidden = !shown.has(paper);
    row.querySelector("[data-number]")!.textContent = plural(count(paper), "lens", "lenses");
  }
  element("#count").textContent = plural(selection.length, "paper");
  element("#clear").toggleAttribute("hidden", !query.years);
  element("#empty").toggleAttribute("hidden", selection.length > 0);
  element<HTMLButtonElement>("#download").disabled = !selection.length;
  element("#hint").textContent = query.years ? [...new Set(query.years)].join(" to ") : "Drag to select years";

  const top = [...selection].sort((a, b) => count(b) - count(a)).slice(0, 6);
  element("#top").replaceChildren(
    ...top.map((paper) => {
      const button = document.createElement("button");
      button.type = "button";
      const name = document.createElement("span");
      name.textContent = paper.short;
      const bar = document.createElement("i");
      bar.style.width = `${(100 * count(paper)) / count(top[0])}%`;
      const number = document.createElement("b");
      number.textContent = String(count(paper));
      button.append(name, bar, number);
      button.addEventListener("click", () => open(paper));
      return button;
    }),
  );
}

function renderDetail(): void {
  element("#gallery").toggleAttribute("hidden", current !== null);
  element("#detail").toggleAttribute("hidden", current === null);
  if (!current) return;
  const { title, authors, year, journal, bibcode, lenses } = current;
  field("title").textContent = title;
  field("authors").textContent = authors.join("; ");
  field("journal").textContent = `${year}, ${journal}`;
  (field("ads") as HTMLAnchorElement).href = adsPaper(bibcode);
  field("number").textContent = `${plural(lenses.length, "lens", "lenses")} in this catalogue`;
  field("lenses").replaceChildren(
    ...lenses.map(({ slug, roles }) => {
      const link = document.createElement("a");
      link.className = "picture";
      link.href = `/lens/${slug}/`;
      const image = picture(names[slug].image).firstElementChild as HTMLImageElement | null;
      if (image) image.loading = "lazy";
      const text = document.createElement("span");
      const about = document.createElement("small");
      about.textContent = ROLES.flatMap(([role, , name]) => (roles.includes(role) ? [name] : [])).join(", ");
      text.append(names[slug].name, about);
      link.append(...(image ? [image] : []), text);
      return link;
    }),
  );
  const place = selection.indexOf(current);
  element<HTMLButtonElement>('[data-step="-1"]').disabled = place <= 0;
  element<HTMLButtonElement>('[data-step="1"]').disabled = place < 0 || place === selection.length - 1;
}

/** The address keeps the filters and the open paper, so a lens page can lead back here. */
function saveAddress(): void {
  const params = paperParams(query);
  if (current) params.set("paper", current.bibcode);
  const text = params.toString();
  history.replaceState(null, "", text ? `?${text}` : location.pathname);
}

let listScroll = 0;

function open(paper: PaperItem): void {
  const first = !current;
  if (first) listScroll = side.scrollTop;
  current = paper;
  renderDetail();
  renderPlot();
  saveAddress();
  side.scrollTop = 0;
  if (first) field("title").focus({ preventScroll: true });
  // On a phone the panel is below the chart.
  if (side.getBoundingClientRect().top > innerHeight / 2) side.scrollIntoView({ block: "start" });
}

function close(): void {
  const paper = current;
  current = null;
  renderDetail();
  renderPlot();
  saveAddress();
  side.scrollTop = listScroll;
  if (paper) rows.get(paper.bibcode)?.focus({ preventScroll: true });
}

function step(by: number): void {
  const place = current ? selection.indexOf(current) : -1;
  if (place >= 0 && selection[place + by]) open(selection[place + by]);
}

// Updates

function update(changes: Partial<PaperQuery>): void {
  query = { ...query, ...changes };
  selection = items.filter((paper) => inYears(paper, query) && matchesPaper(paper, search.get(paper)!, query));
  if (current && !selection.includes(current)) current = null;
  renderList();
  renderDetail();
  renderPlot();
  saveAddress();
  element<HTMLButtonElement>("#reset").disabled = !paperParams(query).size;
}

function fillForm(): void {
  for (const input of form.querySelectorAll("input")) {
    if (input.type === "checkbox") input.checked = query.roles.some((role) => role === input.value);
    else input.value = query.text;
  }
}

form.addEventListener("input", () => {
  const data = new FormData(form);
  current = null;
  const chosen = data.getAll("role");
  update({ text: String(data.get("q")), roles: ROLES.map(([role]) => role).filter((role) => chosen.includes(role)) });
});
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  update({ text: "", roles: [], years: null });
  fillForm();
});
element("#clear").addEventListener("click", () => update({ years: null }));
element("#close").addEventListener("click", close);
for (const button of document.querySelectorAll<HTMLElement>("[data-step]")) {
  button.addEventListener("click", () => step(Number(button.dataset.step)));
}
element("#items").addEventListener("click", (event) => {
  const code = (event.target as Element).closest<HTMLElement>("[data-item]")?.dataset.item;
  const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
  if (!code || ctrlKey || metaKey || shiftKey) return; // the browser opens ADS
  event.preventDefault();
  open(byCode.get(code)!);
});
document.addEventListener("keydown", (event) => {
  if (!current || (event.target as Element).matches("input")) return;
  if (event.key === "Escape") close();
  if (event.key === "ArrowLeft") step(-1);
  if (event.key === "ArrowRight") step(1);
});
element("#copy").addEventListener("click", (event) => current && copyText(event.currentTarget as HTMLElement, current.bibtex));
element("#download").addEventListener("click", () =>
  saveFile(`${selection.map((paper) => paper.bibtex).join("\n\n")}\n`, "gls_references.bib", "application/x-bibtex"),
);
new ResizeObserver(renderPlot).observe(plot);

fillForm();
update({});
