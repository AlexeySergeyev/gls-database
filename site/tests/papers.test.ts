import { expect, it } from "vitest";
import { lensesOf, matchesPaper, paperParams, paperQuery, searchText, type PaperItem } from "../src/lib/papers";

const paper: PaperItem = {
  bibcode: "2026A&A...706L..12N", short: "Núñez-Pizarro et al. 2026", authors: ["Núñez-Pizarro, C.", "Motta, V."], year: 2026,
  title: "Time delays for a quad", journal: "", bibtex: "",
  lenses: [{ slug: "a", roles: ["delay"] }, { slug: "b", roles: ["discovery", "redshift"] }],
};
const query = (text: string) => paperQuery(new URLSearchParams(text));

it("finds authors without accents, and lens names", () => {
  const text = searchText(paper, ["GraLJ1651-0417"]);
  expect(matchesPaper(paper, text, query("q=nunez motta"))).toBe(true);
  expect(matchesPaper(paper, text, query("q=1651-0417&role=delay"))).toBe(true);
  expect(matchesPaper(paper, text, query("q=walsh"))).toBe(false);
});

it("counts only lenses with data of the chosen kind", () => {
  expect(lensesOf(paper, ["redshift"]).map((lens) => lens.slug)).toEqual(["b"]);
});

it("keeps the filters in the address", () => {
  const text = "q=motta&role=redshift%2Cdelay&from=2001&to=2010";
  expect(paperParams(query(text)).toString()).toBe(text);
});
