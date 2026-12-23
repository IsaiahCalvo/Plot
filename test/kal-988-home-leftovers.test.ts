/** KAL-988: the Home list details that still differed from Survey's. */
import { expect, it } from "vitest";
import { renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";

const plots = [
  { path: "a.plt", name: "Alpha", modifiedAt: "2026-12-01T10:00:00Z" },
  { path: "b.plt", name: "Beta", modifiedAt: "2026-12-02T10:00:00Z" },
] as unknown as LandingPlot[];

it("keeps the column heads over a search that finds nothing", () => {
  const html = renderLandingResultsHtml(plots, { sort: "saved", query: "zzz" });
  expect(html).toContain("home-col-sort");
  expect(html).toContain("No documents match your search");
  expect(html).not.toContain("home-row-main");
});

it("sorts tiles by Pages too, between Last edited and Size", () => {
  const extras = { density: "tiles", selectMode: false, selected: new Set<string>(), columns: [], listWidth: 1200 } as never;
  const html = renderLandingResultsHtml(plots, { sort: "saved", query: "", extras });
  const keys = [...html.matchAll(/data-landing-sort-key="(\w+)"/g)].map((match) => match[1]);
  expect(keys).toEqual(["name", "opened", "created", "saved", "pages", "size"]);
});

it("counts the archived items the search finds", () => {
  const archive = { query: "alp", sort: "archived", selectMode: false, selected: new Set<string>(), picked: null, archivedAt: {} } as never;
  const html = renderLandingDeskHtml({ destination: "archive", plots, archive });
  expect(html).toMatch(/home-count[^>]*>[\s\S]{0,80}1[\s\S]{0,40}item\b/);
});

it("says New / Import opens a dialog, and what Export list gives", () => {
  const html = renderLandingDeskHtml({ destination: "documents", plots });
  expect(html).toMatch(/data-empty-create aria-haspopup="dialog"/);
  expect(html).toContain("Export the drawing list as a CSV");
});
