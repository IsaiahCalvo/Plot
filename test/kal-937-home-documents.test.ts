import { expect, it } from "vitest";
import { documentListCsv, renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";

const plots = [
  { name: 'Hall, "1".plt', path: "/private/Hall.plt", projectLabel: "School", bytes: 0 },
  { name: "=SUM(1).plt", path: "/private/Formula.plt", projectLabel: "School" },
  { name: "Lobby.plt", path: "/private/Lobby.plt", projectLabel: "Clinic" },
];
it("puts Export list between Documents search and New / Import and keeps Open available", () => {
  const html = renderLandingDeskHtml({ plots });
  const header = html.slice(html.indexOf('<header class="home-head">'), html.indexOf("</header>"));
  expect(header).toMatch(/data-landing-search[^]*data-export-list[^]*data-empty-create/);
  expect(header).toContain("data-empty-open");
  expect(header).toContain('<span class="sr-only">Search Documents</span>');
  expect(header).toMatch(/class="home-search-key"[^>]*>(⌘K|Ctrl K)<\/kbd>/);
  expect(header).toContain("Export list (CSV)");
  expect(header).toContain('data-phone-sort="saved" data-label="Last edited">Last edited ↓');
  expect(renderLandingDeskHtml({ plots: [] })).toMatch(/data-export-list[^>]*disabled/);
});
it("exports the filtered list, with no paths, quoted commas and safe spreadsheet cells", () => {
  const csv = documentListCsv(plots, { sort: "size", dir: "desc", query: "school" });
  expect(csv.split("\r\n")).toEqual([
    "\uFEFFFile,Project,Created,Last opened,Last edited,Size (bytes),Labels",
    '"Hall, ""1""","School","","","","0",""',
    '"\'=SUM(1)","School","","","","",""',
  ]);
});

it("keeps only the folder name for unlabelled jobs, including legacy desktop paths", () => {
  const csv = documentListCsv([
    { name: "East.plt", path: "/private/East.plt", jobFolder: "/Users/private/School/" },
    { name: "West.plt", path: "West.plt", jobFolder: "C:\\Users\\private\\Clinic" },
  ], { query: "", sort: "name", dir: "asc" });
  expect(csv.split("\r\n").slice(1)).toEqual(['"East","School","","","","",""', '"West","Clinic","","","","",""']);
});
