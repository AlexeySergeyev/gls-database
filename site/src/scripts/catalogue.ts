import { defaultQuery, fromParams, select, toCsv, toParams, type Query, type SortKey } from "../lib/query";
import type { Summary } from "../lib/types";

const element = <T extends Element>(selector: string) => document.querySelector<T>(selector)!;
const systems: Summary[] = JSON.parse(element("#systems").textContent!);
const form = element<HTMLFormElement>("#filters");
const body = element<HTMLTableSectionElement>("#catalogue tbody");
const indexBy = (attribute: string) =>
  new Map([...document.querySelectorAll(`[${attribute}]`)].map((node) => [node.getAttribute(attribute)!, node]));
const rows = indexBy("data-row");
const points = indexBy("data-point");

let query = fromParams(new URLSearchParams(location.search));
let selection = systems;

const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

/** The form uses the same names as the URL, so both are read by fromParams. */
function readForm(): Query {
  const params = new URLSearchParams();
  const data = new FormData(form);
  for (const key of new Set(data.keys())) params.set(key, data.getAll(key).join(","));
  return { ...fromParams(params), sort: query.sort, descending: query.descending };
}

function fillForm(): void {
  const params = toParams(query);
  for (const input of form.querySelectorAll("input")) {
    const value = params.get(input.name);
    if (input.type === "checkbox") input.checked = (value ?? "").split(",").includes(input.value);
    else input.value = value ?? "";
  }
  field("r").value = String(query.radius);
}

function render(): void {
  selection = select(systems, query);
  const visible = new Set(selection.map((lens) => lens.slug));
  for (const [slug, row] of rows) row.toggleAttribute("hidden", !visible.has(slug));
  for (const [slug, point] of points) point.toggleAttribute("hidden", !visible.has(slug));
  body.append(...selection.map((lens) => rows.get(lens.slug)!));
  element("#count").textContent = `${selection.length} of ${systems.length} systems`;
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-sort]")) {
    const active = button.dataset.sort === query.sort;
    button.closest("th")!.ariaSort = active ? (query.descending ? "descending" : "ascending") : "none";
  }
  const params = toParams(query).toString();
  history.replaceState(null, "", params ? `?${params}` : location.pathname);
}

form.addEventListener("input", () => {
  query = readForm();
  render();
});
form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("reset", (event) => {
  event.preventDefault();
  query = defaultQuery();
  fillForm();
  render();
});
element("#catalogue thead").addEventListener("click", (event) => {
  const key = (event.target as Element).closest<HTMLButtonElement>("[data-sort]")?.dataset.sort as SortKey | undefined;
  if (!key) return;
  query.descending = query.sort === key && !query.descending;
  query.sort = key;
  render();
});
element("#download").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([toCsv(selection)], { type: "text/csv" }));
  link.download = "gls_selection.csv";
  link.click();
  URL.revokeObjectURL(link.href);
});

fillForm();
render();
