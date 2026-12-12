import { mkdtempSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/model.ts";
import { inspectPlot, writePlot } from "../src/document/plot-store.ts";
import { firstSortDir, landingSortKey, ledgerHeadHtml, renderLandingDeskHtml, renderLandingResultsHtml, renderOpenPlotsDialogHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { docPreviewHtml, docRowHtml, editedDate, editedTime, formatSize } from "../src/shell/home-docs.ts";
import { homeLedgerSkeletonHtml } from "../src/shell/skeleton.ts";

/**
 * KAL-907, Plot's Documents list copies Survey's columns (owner 2026-12-12:
 * "There's no need to show the status in the column ... Copy survey. Survey
 * has files, project, last edited, and size columns ... copy it into plot as
 * well"). Survey's source: src/home/DocumentsLedger.jsx and hub.css
 * (.documents-ledger-grid).
 */

const css = readFileSync("src/styles/home.css", "utf8");

const plots: LandingPlot[] = [
  { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z", bytes: 3100 },
  { name: "Oak Ridge.plt", path: "Oak Ridge/Oak Ridge.plt", jobFolder: "Oak Ridge", projectLabel: "Local drawings", modifiedAt: "2026-12-05T16:41:00Z", bytes: 1_204_000 },
  { name: "Brick Church.plt", path: "Brick Church/Brick Church.plt", jobFolder: "Brick Church", projectLabel: "Brick Church", modifiedAt: "2026-11-20T10:00:00Z", bytes: 812 },
];

/** The head's labels, in order, without the sort arrow. */
const headLabels = (html: string): string[] =>
  [...html.matchAll(/data-landing-sort-key="[^"]+" aria-pressed="(?:true|false)">([^<]+)/g)].map((m) => m[1]!);
const order = (html: string): string[] => [...html.matchAll(/data-home-pick="([^"]+)"/g)].map((m) => m[1]!);
/** The class of each cell straight under a row or head, in order. */
const cellsOf = (html: string): string[] => [...html.matchAll(/<span class="(home-c-[a-z]+)/g)].map((m) => m[1]!);

describe("the head is Survey's: File, Project, Last edited, Size", () => {
  it("has exactly those four labels, each sorting, between an empty select column, the picture's and the ⋯'s", () => {
    const head = ledgerHeadHtml({ sort: "saved" });
    expect(headLabels(head)).toEqual(["File", "Project", "Last edited", "Size"]);
    expect(cellsOf(head)).toEqual(["home-c-check", "home-c-thumb", "home-c-file", "home-c-project", "home-c-edited", "home-c-size", "home-c-more"]);
    for (const old of [">Name<", ">Saved<", "Status", ">Open<"]) expect(head).not.toContain(old);
    // The same head over every list of files: Documents and a picked project's.
    const documents = renderLandingDeskHtml({ plots });
    const project = renderLandingDeskHtml({ destination: "projects", projects: [{ id: "p", name: "Adelphi", count: 3 }], selectedProject: { id: "p", name: "Adelphi" }, plots });
    expect(headLabels(documents)).toEqual(["File", "Project", "Last edited", "Size"]);
    expect(headLabels(project)).toEqual(["File", "Project", "Last edited", "Size"]);
  });

  it("marks the sorted head brighter with ↓ or ↑ after it, as Survey's", () => {
    expect(ledgerHeadHtml({ sort: "saved" })).toContain('data-landing-sort-key="saved" aria-pressed="true">Last edited<span class="home-col-arrow" aria-hidden="true">↓</span>');
    expect(ledgerHeadHtml({ sort: "name" })).toContain('aria-pressed="true">File<span class="home-col-arrow" aria-hidden="true">↑</span>');
    expect(ledgerHeadHtml({ sort: "size", dir: "asc" })).toContain('aria-pressed="true">Size<span class="home-col-arrow" aria-hidden="true">↑</span>');
    expect(css).toMatch(/#app \.home-col-sort\[aria-pressed="true"\] \{ color: var\(--ink\); \}/);
  });
});

describe("sorting by each head", () => {
  it("sorts Last edited by the saved time, File by name, Project by project and Size by bytes", () => {
    const sorted = (sort: "saved" | "name" | "project" | "size", dir?: "asc" | "desc") => order(renderLandingResultsHtml(plots, { sort, dir, query: "" }));
    expect(sorted("saved")).toEqual(["Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt", "Brick Church/Brick Church.plt"]);
    expect(sorted("saved", "asc")).toEqual(["Brick Church/Brick Church.plt", "Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
    expect(sorted("name")).toEqual(["Brick Church/Brick Church.plt", "Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt"]);
    expect(sorted("project")).toEqual(["Adelphi/Security.plt", "Brick Church/Brick Church.plt", "Oak Ridge/Oak Ridge.plt"]);
    expect(sorted("size")).toEqual(["Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt", "Brick Church/Brick Church.plt"]);
    expect(sorted("size", "asc")).toEqual(["Brick Church/Brick Church.plt", "Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
  });

  it("starts Last edited and Size newest and biggest first, names A to Z, as Survey's", () => {
    expect(firstSortDir("saved")).toBe("desc");
    expect(firstSortDir("size")).toBe("desc");
    expect(firstSortDir("name")).toBe("asc");
    expect(firstSortDir("project")).toBe("asc");
    expect(landingSortKey("project")).toBe("project");
    expect(landingSortKey("bogus")).toBe("saved");
    // The head turns a sort round on a second click.
    expect(readFileSync("src/main.ts", "utf8")).toMatch(/landingView\.dir = key === landingView\.sort \? \(landingView\.dir === "asc" \? "desc" : "asc"\) : firstSortDir\(key\);/);
    // Open lists in the same order Home does, including the current direction.
    expect(readFileSync("src/main.ts", "utf8")).toMatch(/sort: landingView\.sort,\s*dir: landingView\.dir,/);
    const openOrder = (sort: "saved" | "name" | "project" | "size", dir?: "asc" | "desc") =>
      [...renderOpenPlotsDialogHtml({ plots, openPath: null, busy: false, sort, dir }).matchAll(/data-open-path="([^"]+)"/g)].map((m) => m[1]);
    expect(openOrder("saved", "asc")).toEqual(["Brick Church/Brick Church.plt", "Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
    expect(openOrder("size", "asc")).toEqual(["Brick Church/Brick Church.plt", "Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
  });
});

describe("a row is Survey's row", () => {
  const row = docRowHtml(plots[1]!, { picked: false, current: true, suite: { sharedIn: () => "Collier NYC" }, canDelete: true });

  it("has the select, picture, File, Project, Last edited, Size and ⋯ cells, and no badge or status column", () => {
    expect(cellsOf(row)).toEqual(["home-c-check", "home-c-thumb", "home-c-file", "home-c-project", "home-c-edited", "home-c-size", "home-c-more"]);
    expect(row).toContain('<span class="home-c-check"></span>');
    expect(row).toContain('<span class="landing-row-title">Oak Ridge</span></span>');
    expect(row).toContain('<span class="home-c-project landing-row-job">Local drawings</span>');
    expect(row).toContain('<span class="home-c-size num">1.20 MB</span>');
    // The open job and a shared one carry no badge in the list any more.
    expect(row).not.toContain("ip-badge");
    // A file that will not open still says so beside its name.
    const damaged = docRowHtml({ ...plots[0]!, damage: "Not a Plot file" }, { picked: false, canDelete: false });
    expect(damaged).toContain('<span class="ip-badge is-error">Damaged</span>');
  });

  it("shows Last edited as Survey does: the time over the date", () => {
    const at = "2026-12-05T16:41:00Z";
    expect(row).toContain(`<span class="home-c-edited num"><span class="home-edited-time">${editedTime(at)}</span><span class="home-edited-date">${editedDate(at)}</span></span>`);
    expect(editedTime(at)).toBe(new Date(at).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }));
    expect(editedDate(at)).toBe(new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }));
    expect(editedTime(undefined)).toBe("—");
    expect(editedDate(undefined)).toBe("");
  });

  it("leaves Size blank for a job on another computer, whose size is not known here", () => {
    const remote = renderLandingResultsHtml([{ name: "Annex", path: "", projectName: "Annex", projectLabel: "Collier", modifiedAt: "2026-12-01T10:00:00Z", remote: { id: "j1", available: false } }], { sort: "saved", query: "" });
    expect(remote).toContain('<span class="home-c-size num"></span>');
    expect(remote).toContain(">File pending<");
    expect(remote).not.toContain("data-suite-copy");
  });
});

describe("Survey's grid, at every width, for the rows, the head and the skeleton", () => {
  it("uses Survey's three Preview-open templates and its Preview-closed one", () => {
    expect(css).toContain("--home-grid-closed: 32px 54px 2fr 1fr 1fr 1fr 36px;");
    expect(css).toContain("--home-grid-open: 32px 54px minmax(150px, 1fr) 124px 124px 72px 36px;");
    expect(css).toContain("--home-grid-mid: 32px 54px minmax(0, 1fr) 110px 116px 36px;");
    expect(css).toContain("--home-grid-narrow: 32px 54px minmax(0, 1fr) 116px 36px;");
  });

  it("drops Size at 620px and Project at 480px of list, measured on the list as Survey's @container", () => {
    expect(css).toMatch(/\.home-ledger-list,\n\.home-detail \{ container-type: inline-size; \}/);
    const mid = css.slice(css.indexOf("@container (max-width: 620px)"), css.indexOf("@container (max-width: 480px)"));
    expect(mid).toContain("grid-template-columns: var(--home-grid-mid);");
    expect(mid).toMatch(/\.home-c-size \{ display: none; \}/);
    const narrow = css.slice(css.indexOf("@container (max-width: 480px)"));
    expect(narrow.slice(0, narrow.indexOf("\n}\n"))).toContain("grid-template-columns: var(--home-grid-narrow);");
    expect(narrow.slice(0, narrow.indexOf("\n}\n"))).toMatch(/\.home-c-project \{ display: none; \}/);
    // The Preview-open columns for the Documents pane beside the Preview and for a project's file list.
    expect(css).toMatch(/\.home-ledger\.has-preview \.home-doc-grid,\n\.home-project-files \.home-doc-grid \{ grid-template-columns: var\(--home-grid-open\); \}/);
  });

  it("pads each cell as Survey's", () => {
    expect(css).toContain(":is(.home-cols, .sk-home-cols) > .home-c-file { padding: 0 14px; }");
    expect(css).toContain(":is(.home-cols, .sk-home-cols) > .home-c-project { padding-right: 12px; }");
    expect(css).toContain(":is(.home-row-main, .sk-home-row) > .home-c-file { padding: 12px 14px; }");
    expect(css).toContain(":is(.home-row-main, .sk-home-row) > .home-c-project { padding: 12px 12px 12px 0; }");
    expect(css).toContain(":is(.home-row-main, .sk-home-row) > .home-c-edited { padding: 10px 0; }");
    expect(css).toContain(":is(.home-row-main, .sk-home-row) > .home-c-size { padding: 12px 0; }");
    expect(css).toMatch(/\.home-row-main > \.home-c-edited \{[^}]*font-size: 11px;[^}]*line-height: 1\.35;/);
    expect(css).toContain(".home-doc-grid .landing-row-title { font-size: 13px; font-weight: 600; }");
  });

  it("draws the skeleton in the same grid class with the same cells as a row", () => {
    const skeleton = homeLedgerSkeletonHtml(1);
    const head = skeleton.slice(skeleton.indexOf("sk-home-cols"), skeleton.indexOf("sk-home-rows"));
    const row = skeleton.slice(skeleton.indexOf('class="sk-home-row'));
    expect(skeleton).toContain('<div class="sk-home-cols home-doc-grid"');
    expect(skeleton).toContain('<div class="sk-home-row home-doc-grid">');
    const want = ["home-c-check", "home-c-thumb", "home-c-file", "home-c-project", "home-c-edited", "home-c-size", "home-c-more"];
    expect(cellsOf(head)).toEqual(want);
    expect(cellsOf(row)).toEqual(want);
  });
});

describe("the size", () => {
  it("is worded as Survey's Size column words it", () => {
    expect(formatSize(812)).toBe("812 B");
    expect(formatSize(3100)).toBe("3.1 KB");
    expect(formatSize(1_204_000)).toBe("1.20 MB");
    expect(formatSize(2_050_000_000)).toBe("2.05 GB");
    expect(formatSize(0)).toBe("0 B");
    expect(formatSize(undefined)).toBe("");
  });

  it("comes with each file in the list, read from the file itself", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-size-"));
    const file = path.join(folder, "Job.plt");
    writePlot({ document: createProject({ name: "Job" }), path: file, create: true, baseRevision: null });
    expect(inspectPlot(file).bytes).toBe(statSync(file).size);
    const broken = path.join(folder, "Broken.plt");
    writeFileSync(broken, "garbage");
    expect(inspectPlot(broken).bytes).toBe(7);
  });
});

describe("the Preview pane says what Survey's says", () => {
  it("puts Project · size under the name and lists Project, Last edited and Size", () => {
    const pane = docPreviewHtml(plots[0]!, { canDelete: false });
    expect(pane).toContain('<h2 class="home-preview-title">Security</h2>');
    expect(pane).toContain('<p class="home-preview-meta">Adelphi · 3.1 KB</p>');
    const terms = [...pane.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1]);
    expect(terms).toEqual(["Project", "Last edited", "Size"]);
    expect(pane).toContain(`<dd>${editedDate("2026-12-01T10:00:00Z")}</dd>`);
    expect(pane).not.toContain("Job folder");
    expect(pane).not.toContain("Devices");
  });
});
