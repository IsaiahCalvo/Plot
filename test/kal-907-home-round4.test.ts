import { readFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { createProject } from "../src/document/model.ts";
import { inspectPlot, writePlot } from "../src/document/plot-store.ts";
import { firstSortDir, landingSortKey, ledgerHeadHtml, renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot, type LedgerExtras } from "../src/sheet/chrome-ui.ts";
import { docPreviewHtml, docRowHtml, shortWhen } from "../src/shell/home-docs.ts";
import { homeNavHtml } from "../src/shell/home.ts";
import {
  addLabels, allLabels, bulkBarHtml, COLUMNS_KEY, DEFAULT_COLUMNS, editedWithin, filterButtonHtml, filterCount, filterPopoverHtml, headCheckState,
  homeLedgerColumns, labelCellHtml, labelCounts, LIST_VIEW_KEY, matchesHomeSearch, nextSelection, parseLabelInput, passesFilter, readColumns, readListView,
  relativeTime, removeLabel, selectButtonHtml, toggleColumn, writeColumns, writeListView,
} from "../src/shell/home-ledger.ts";
import { docKey, LABELS_KEY, markOpened, markOwner, moveMarks, OPENED_KEY, readLabelBook, readOpened, writeLabelBook } from "../src/shell/home-marks.ts";
import { homeLedgerSkeletonHtml, homePreviewSkeletonHtml } from "../src/shell/skeleton.ts";
import { resetDocsNav } from "../src/shell/home-docs-nav.ts";

/**
 * KAL-907 round 4 (Dec 16): Plot's Home catches up with Survey's (the
 * reference: src/home/homeLibrary.js, HomeLibraryBits.jsx, DocumentsLedger.jsx
 * on Survey's main). Isaiah: Download, multi-select and labels were missing;
 * Created, Last edited and Last opened in all three; a Filter button between
 * the file count and Select; the Select button centred on the count's line;
 * Survey's Tiles / Compact / Medium / Large list.
 */

const css = readFileSync("src/styles/home.css", "utf8");
const main = readFileSync("src/main.ts", "utf8");

function memoryStore(): Storage {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    clear: () => map.clear(),
    getItem: (key) => map.get(key) ?? null,
    key: (i) => [...map.keys()][i] ?? null,
    removeItem: (key) => void map.delete(key),
    setItem: (key, value) => void map.set(key, String(value)),
  };
}

const plots: LandingPlot[] = [
  { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z", createdAt: "2026-11-01T10:00:00Z", openedAt: "2026-12-10T10:00:00Z", bytes: 3100, labels: ["Bid", "Phase 2"] },
  { name: "Oak Ridge.plt", path: "Oak Ridge/Oak Ridge.plt", jobFolder: "Oak Ridge", projectLabel: "Local drawings", modifiedAt: "2026-12-05T16:41:00Z", createdAt: "2026-12-04T10:00:00Z", bytes: 1_204_000, labels: [] },
];

const cellsOf = (html: string): string[] => [...html.matchAll(/<span class="(home-c-[a-z]+)/g)].map((m) => m[1]!);
const bandOf = (html: string): string => html.slice(html.indexOf('<div class="home-count-band">'), html.indexOf("</header>"));

beforeEach(() => resetDocsNav());

describe("1. the count row: N files, Filter, Select on one centred line", () => {
  it("says files in the count and puts Filter then Select after it", () => {
    const band = bandOf(renderLandingDeskHtml({ plots }));
    expect(band).toContain('<p class="home-count landing-count num"><b>2</b> files</p>');
    expect(band.indexOf("data-home-filter-button")).toBeGreaterThan(band.indexOf("files</p>"));
    expect(band.indexOf("data-home-select")).toBeGreaterThan(band.indexOf("data-home-filter-button"));
    expect(bandOf(renderLandingDeskHtml({ plots: plots.slice(0, 1) }))).toContain("<b>1</b> file</p>");
  });

  it("centres both 24px buttons on the 22px band, the band holding the count's 16px line", () => {
    expect(css).toMatch(/\.home-count-band \{\s*display: flex;\s*align-items: center;[^}]*height: 22px;/);
    expect(css).toMatch(/\.home-count-tools \{[^}]*align-items: center;[^}]*height: 22px;/);
    expect(css).toMatch(/#app \.home-count-btn \{[^}]*width: 24px;\s*height: 24px;\s*margin-block: -1px;/);
    expect(css).toMatch(/\.home-shell \.home-count \{[^}]*line-height: 16px;/);
  });

  it("draws the tools off while the list loads, so the row never grows when it lands", () => {
    const band = bandOf(renderLandingDeskHtml({ plots: [], loading: true }));
    expect(band).toMatch(/data-home-filter-button[^>]*disabled/);
    expect(band).toMatch(/data-home-select[^>]*disabled/);
  });
});

describe("2. the Filter button and popover", () => {
  it("is a 24px funnel; with a filter on, the count in a pill and the glyph in the body ink", () => {
    expect(filterButtonHtml({ count: 0 })).toContain('href="#ic-sFilter"');
    expect(filterButtonHtml({ count: 0 })).not.toContain("home-filter-count");
    const on = filterButtonHtml({ count: 2 });
    expect(on).toContain("is-on");
    expect(on).toContain('<span class="home-filter-count num">2</span>');
    expect(on).toContain('aria-label="Filter documents, 2 on"');
    expect(css).toMatch(/\.home-filter-count \{[^}]*min-width: 14px;\s*height: 14px;/);
    expect(css).toMatch(/#app \.home-filter-btn\.is-on \{[^}]*color: var\(--ink\);/);
  });

  it("holds Show, Project, Labels, Edited and Columns, each with its heading and one-line explainer, then Clear filters", () => {
    const pop = filterPopoverHtml({
      show: "all",
      shows: [["all", "All files"], ["shared-by-me", "Shared by me"], ["shared-with-me", "Shared with me"]],
      filter: { projects: [], labels: [], edited: "any" },
      projects: [{ key: "p1", name: "Adelphi" }, { key: "local-drawings", name: "Not in a project" }],
      labels: ["Bid"],
      columns: DEFAULT_COLUMNS,
    });
    expect(pop).toContain('role="dialog" aria-label="Filter documents"');
    expect([...pop.matchAll(/class="home-filter-heading">([^<]+)</g)].map((m) => m[1])).toEqual(["Show", "Project", "Labels", "Edited", "Columns"]);
    expect(pop.match(/class="home-filter-hint"/g)).toHaveLength(5);
    expect(pop).toContain(">Not in a project<");
    expect(pop).toContain('data-home-filter-label="Bid"');
    for (const word of ["Any time", "Today", "Last 7 days", "Last 30 days"]) expect(pop).toContain(`>${word}<`);
    // Plot has no Sheet or Review status: neither section nor column is offered.
    for (const absent of ["Sheet", "Status", "Review status", "Sheet details"]) expect(pop).not.toContain(`>${absent}<`);
    // Columns: File always on and off-limits; Created off by default, with its explainer.
    expect(pop).toMatch(/data-home-filter-column="file" disabled/);
    // Round 5 (P44): Survey's drawn 16px mark beside the input, the hint under the words.
    expect(pop).toMatch(/value="created" data-home-filter-column="created"[^/]*\/><span class="home-filter-mark"[^]*?<span>Created<\/span><span class="home-filter-choice-hint">When the file was added<\/span>/);
    expect(pop).toContain("When you last opened it");
    expect(pop).toMatch(/data-home-filter-clear disabled/);
  });

  it("uses Survey's popover look: 300px, the panel, a 1px line, 8px corners, a shadow, 12px in", () => {
    expect(css).toMatch(/\.home-pop \{[^}]*width: 300px;[^}]*padding: 12px;[^}]*border: var\(--bd-hairline\);\s*border-radius: 8px;\s*background: var\(--panel\);\s*box-shadow: var\(--shadow-menu\);/);
    expect(css).toMatch(/\.home-filter-heading \{[^}]*font-size: 11px; font-weight: 600;/);
    expect(css).toMatch(/\.home-filter-hint \{[^}]*color: var\(--ink-muted\); font-size: 11px;/);
  });

  it("counts each picked project and label, a Show other than All files and an Edited other than Any time", () => {
    expect(filterCount({ projects: [], labels: [], edited: "any" })).toBe(0);
    expect(filterCount({ projects: ["a", "b"], labels: ["x"], edited: "7d" }, "shared-by-me")).toBe(5);
  });

  it("keeps a document by project, any of the labels, and when it was edited", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    const doc = { projectKey: "p1", labels: ["Bid"], modifiedAt: "2026-12-12T12:00:00Z" };
    expect(passesFilter(doc, { projects: [], labels: [], edited: "any" }, now)).toBe(true);
    expect(passesFilter(doc, { projects: ["p2"], labels: [], edited: "any" }, now)).toBe(false);
    expect(passesFilter(doc, { projects: [], labels: ["bid", "Other"], edited: "any" }, now)).toBe(true);
    expect(passesFilter(doc, { projects: [], labels: ["Other"], edited: "any" }, now)).toBe(false);
    expect(passesFilter(doc, { projects: [], labels: [], edited: "7d" }, now)).toBe(true);
    expect(passesFilter(doc, { projects: [], labels: [], edited: "today" }, now)).toBe(false);
    expect(editedWithin("2026-11-01T12:00:00Z", "30d", now)).toBe(false);
  });

  it("shows the popover under its button when open, and says so when filters leave nothing", () => {
    const open = renderLandingDeskHtml({ plots, filterOpen: true, filter: { projects: [], labels: [], edited: "any" }, labelsInUse: ["Bid"] });
    // Round 5 (P15): the button says it is open; main.ts lays the popover over the page under it.
    expect(bandOf(open)).toMatch(/<span class="home-filter-anchor"><button[^>]*data-home-filter-button[^>]*aria-expanded="true"/);
    expect(bandOf(open)).not.toContain("data-home-filter-pop");
    // The columns saved per device under the key the three apps share.
    expect(COLUMNS_KEY).toBe("kalvoe.home.columns");
  });

  it("saves the columns per device, File always first; the same default set in all three apps", () => {
    const store = memoryStore();
    expect(readColumns(store)).toEqual(["project", "opened", "edited", "size", "labels"]);
    writeColumns(toggleColumn(readColumns(store), "created"), store);
    expect(JSON.parse(store.getItem(COLUMNS_KEY)!)).toEqual(["file", "project", "opened", "created", "edited", "size", "labels"]);
    writeColumns(toggleColumn(readColumns(store), "size"), store);
    expect(readColumns(store)).toEqual(["project", "opened", "created", "edited", "labels"]);
  });
});

describe("3. Created, Last edited and Last opened: columns, sorts and Preview facts", () => {
  it("heads and fills Created and Last opened as Survey's relative times", () => {
    const extras: LedgerExtras = { columns: ["project", "opened", "created", "edited", "size", "labels"], density: "medium", selectMode: false, selected: new Set() };
    const head = ledgerHeadHtml({ sort: "opened" }, extras);
    expect(head).toContain('data-landing-sort-key="opened" aria-pressed="true">Last opened<span class="home-col-arrow" aria-hidden="true">↓</span>');
    expect(head).toContain('data-landing-sort-key="created" aria-pressed="false">Created<');
    const now = Date.now();
    const row = docRowHtml({ ...plots[0]!, openedAt: new Date(now - 3 * 60_000).toISOString() }, { picked: false, canDelete: false, look: { keys: extras.columns, density: "medium", selectMode: false, checked: false } });
    expect(row).toContain('<span class="home-c-opened home-rel-time num">3 mins ago</span>');
    expect(cellsOf(row)).toContain("home-c-created");
    expect(docRowHtml({ ...plots[1]!, openedAt: undefined }, { picked: false, canDelete: false })).toContain('<span class="home-c-opened home-rel-time num">—</span>');
  });

  it("sorts by Last opened and Created, newest first, never-opened last either way", () => {
    expect(firstSortDir("opened")).toBe("desc");
    expect(firstSortDir("created")).toBe("desc");
    expect(landingSortKey("opened")).toBe("opened");
    expect(landingSortKey("created")).toBe("created");
    const order = (sort: "opened" | "created", dir: "asc" | "desc") => [...renderLandingResultsHtml(plots, { sort, dir, query: "" }).matchAll(/data-home-pick="([^"]+)"/g)].map((m) => m[1]);
    expect(order("opened", "desc")).toEqual(["Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
    expect(order("opened", "asc")).toEqual(["Adelphi/Security.plt", "Oak Ridge/Oak Ridge.plt"]);
    expect(order("created", "desc")).toEqual(["Oak Ridge/Oak Ridge.plt", "Adelphi/Security.plt"]);
  });

  it("words relative times as Survey's", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    expect(relativeTime("2026-12-16T11:59:40Z", now)).toBe("Just now");
    expect(relativeTime("2026-12-16T11:59:00Z", now)).toBe("1 min ago");
    expect(relativeTime("2026-12-16T09:00:00Z", now)).toBe("3 hours ago");
    expect(relativeTime("2026-12-15T09:00:00Z", now)).toBe("Yesterday");
    expect(relativeTime("2026-12-12T09:00:00Z", now)).toBe("4 days ago");
    expect(relativeTime("2026-11-25T09:00:00Z", now)).toBe("3 weeks ago");
    expect(relativeTime("2026-11-10T09:00:00Z", now)).toBe("1 month ago");
    expect(relativeTime("2025-10-10T12:00:00Z", now)).toBe("Oct 10, 2025");
    expect(relativeTime(undefined, now)).toBe("");
  });

  it("counts days on the calendar, not in 24 hours", () => {
    const morning = new Date(2026, 11, 16, 8).getTime();
    const at = (day: number, hour: number): string => new Date(2026, 11, day, hour).toISOString();
    expect([at(15, 7), at(14, 22), at(14, 9)].map((one) => relativeTime(one, morning))).toEqual(["Yesterday", "2 days ago", "2 days ago"]);
    expect([at(16, 1), at(15, 22), at(14, 22)].map((one) => shortWhen(one, morning))).toEqual(["Today", "1d ago", "2d ago"]);
  });

  it("lists Last edited, Created, Last opened and Labels in the Preview", () => {
    const pane = docPreviewHtml(plots[1]!, { canDelete: true });
    expect([...pane.matchAll(/<dt>([^<]+)<\/dt>/g)].map((m) => m[1])).toEqual(["Last edited", "Created", "Last opened", "Labels"]);
    expect(pane).toContain("Not opened yet");
  });

  it("stores Created from the job itself and Last opened per person when a job opens", () => {
    const folder = mkdtempSync(path.join(tmpdir(), "plot-created-"));
    const file = path.join(folder, "Job.plt");
    const job = createProject({ name: "Job" });
    writePlot({ document: job, path: file, create: true, baseRevision: null });
    expect(inspectPlot(file).createdAt).toBe(job.project.createdAt);
    expect(readFileSync("src/demo/demo-api.ts", "utf8")).toContain("createdAt: document.project.createdAt,");
    // Keyed by the job's own id since the account keeps it (KAL-907 follow-up); the path only for a job with none.
    expect(main).toMatch(/const key = isJobKey\(jobId\) \? jobId : path;\s*markOpened\(markOwner\(suiteState\(\)\), key\);\s*void sendOpened\(suiteState\(\)\.userId, key\);/);
    const store = memoryStore();
    markOpened("u1", "A/A.plt", "2026-12-16T10:00:00.000Z", store);
    markOpened("u2", "A/A.plt", "2026-12-01T10:00:00.000Z", store);
    expect(readOpened("u1", store)).toEqual({ "A/A.plt": "2026-12-16T10:00:00.000Z" });
    expect(readOpened("u2", store)).toEqual({ "A/A.plt": "2026-12-01T10:00:00.000Z" });
    expect(OPENED_KEY).toBe("plot.home.opened.v1");
  });
});

describe("4. labels, as Survey's", () => {
  it("parses a comma list as Survey's: trimmed, no repeats in any case, 40 letters at most", () => {
    expect(parseLabelInput(" Bid ,bid, Phase  2,, " + "x".repeat(50))).toEqual(["Bid", "Phase 2", "x".repeat(40)]);
  });

  it("adds and removes labels on one or many documents, and counts them for the rail", () => {
    let book = addLabels({}, ["a", "b"], ["Bid"]);
    book = addLabels(book, ["a"], ["bid", "Phase 2"]);
    expect(book).toEqual({ a: ["Bid", "Phase 2"], b: ["Bid"] });
    expect(labelCounts(new Map(Object.entries(book)), ["a", "b"])).toEqual([{ label: "Bid", count: 2 }, { label: "Phase 2", count: 1 }]);
    expect(allLabels(new Map(Object.entries(book)))).toEqual(["Bid", "Phase 2"]);
    book = removeLabel(book, ["a", "b"], "bid");
    expect(book).toEqual({ a: ["Phase 2"] });
  });

  it("keeps each person's labels apart on this device, following a renamed job", () => {
    const store = memoryStore();
    writeLabelBook("u1", { "A/A.plt": ["Bid"] }, store);
    writeLabelBook("guest", { "A/A.plt": ["Mine"] }, store);
    expect(readLabelBook("u1", store)).toEqual({ "A/A.plt": ["Bid"] });
    expect(readLabelBook("guest", store)).toEqual({ "A/A.plt": ["Mine"] });
    moveMarks("A/A.plt", "A/B.plt", store);
    expect(readLabelBook("u1", store)).toEqual({ "A/B.plt": ["Bid"] });
    expect(markOwner({ userId: "u1", email: "x@y" })).toBe("u1");
    expect(markOwner(null)).toBe("guest");
    expect(docKey({ path: "", remote: { id: "j1" } })).toBe("remote:j1");
    expect(LABELS_KEY).toBe("plot.home.labels.v1");
    expect(readFileSync("src/shell/save-guard.ts", "utf8")).toContain("moveMarks(input.path, path);");
  });

  it("shows up to two chips then +N in the row's 156px Labels column, or Add label", () => {
    const cell = labelCellHtml("k", ["A", "B", "C"]);
    expect(cell.match(/class="home-label-chip"/g)).toHaveLength(2);
    expect(cell).toContain('<span class="home-label-chip is-more">+1</span>');
    expect(labelCellHtml("k", ["A", "B"], true).match(/class="home-label-chip"/g)).toHaveLength(1);
    const empty = labelCellHtml("k", []);
    expect(empty).toContain('href="#ic-sTag"');
    expect(empty).toContain("<span>Add label</span>");
    expect(homeLedgerColumns().template).toMatch(/\[[^\]]*labels-start\] 156px \[labels-end[ \]]/);
    expect(css).toMatch(/\.home-label-chip \{[^}]*height: 20px;\s*padding: 0 7px;[^}]*border-radius: 10px;/);
    // The Labels button sits over the row in its own column, as a button can't hold a button.
    const row = docRowHtml(plots[0]!, { picked: false, canDelete: false });
    expect(row).toMatch(/<\/span><span class="home-row-labels"><button type="button" class="home-label-cell" data-home-labels="Adelphi\/Security.plt"/);
    expect(css).toMatch(/\.home-row-labels \{[^}]*grid-column: labels;/);
  });

  it("puts a Labels group under the views in the rail's Documents fold, with counts, and picks one", () => {
    const nav = homeNavHtml("documents", undefined, { view: "all", counts: { all: 2, "shared-by-me": 0, "shared-with-me": 0 }, open: true, labels: [{ label: "Bid", count: 1 }], pickedLabels: ["Bid"] });
    const fold = nav.slice(nav.indexOf('id="home-docs-nav"'));
    expect(fold).toMatch(/data-home-labels-fold aria-expanded="true"[^]*<span>Labels<\/span>/);
    expect(fold).toContain('data-home-label-pick="Bid" aria-current="true">');
    expect(fold).toContain('<span class="home-nav-count num">1</span>');
    // While the list loads: grey rows, never "No labels yet".
    const loading = homeNavHtml("documents", undefined, { view: "all", counts: { all: null, "shared-by-me": null, "shared-with-me": null }, open: true, labels: null });
    expect(loading).toContain('aria-label="Loading labels…"');
    expect(loading).not.toContain("No labels yet");
    expect(homeNavHtml("documents", undefined, { view: "all", counts: { all: 0, "shared-by-me": 0, "shared-with-me": 0 }, open: true, labels: [] })).toContain("No labels yet");
  });

  it("finds a document by its label in the search", () => {
    expect(matchesHomeSearch("Security Adelphi", ["Phase 2"], "phase")).toBe(true);
    const rows = renderLandingResultsHtml(plots, { sort: "saved", query: "phase 2" });
    expect([...rows.matchAll(/data-home-pick="([^"]+)"/g)].map((m) => m[1])).toEqual(["Adelphi/Security.plt"]);
  });

  it("offers Labels in the row menu, the Preview and the bulk bar", () => {
    expect(docRowHtml(plots[0]!, { picked: false, canDelete: true })).toContain('data-home-labels="Adelphi/Security.plt">');
    expect(docPreviewHtml(plots[0]!, { canDelete: true })).toMatch(/<dt>Labels<\/dt><dd class="home-preview-labels"><button type="button" class="home-label-cell"/);
    expect(bulkBarHtml({ count: 1, total: 2, canArchive: true })).toContain("data-home-bulk-labels");
  });
});

describe("5. Select mode, as Survey's", () => {
  const extras = (selected: string[]): LedgerExtras => ({ columns: DEFAULT_COLUMNS, density: "medium", selectMode: true, selected: new Set(selected) });

  it("turns Select into Done and brings the bulk bar: All, Download, Labels, Archive", () => {
    expect(selectButtonHtml({ active: false })).toContain('aria-label="Select"');
    expect(selectButtonHtml({ active: false })).toContain('href="#ic-sListChecks"');
    expect(selectButtonHtml({ active: true })).toContain('aria-label="Done"');
    const band = bandOf(renderLandingDeskHtml({ plots, extras: extras(["Adelphi/Security.plt"]), canDelete: true }));
    expect(band).toContain("<b>1</b> selected</p>");
    expect(band).toMatch(/data-home-select aria-pressed="true" aria-label="Done"[^]*class="home-bulk-bar"/);
    // Round 5 (P18): Survey's bar: All, Duplicate, Move, Copy, Share, Delete, then More with Download and Add labels….
    for (const action of ["data-home-select-all", "data-home-bulk-duplicate", "data-home-bulk-move", "data-home-bulk-copy", "data-home-bulk-archive", "data-home-bulk-more", "data-home-bulk-download", "data-home-bulk-labels"]) expect(band).toContain(action);
    expect(band.indexOf("data-home-bulk-duplicate")).toBeLessThan(band.indexOf("data-home-bulk-archive"));
    // Nothing picked: the actions are off.
    expect(bulkBarHtml({ count: 0, total: 2, canArchive: true })).toMatch(/data-home-bulk-duplicate[^>]*disabled/);
    expect(bulkBarHtml({ count: 2, total: 2, canArchive: false })).toContain(">None<");
    expect(bulkBarHtml({ count: 2, total: 2, canArchive: false })).not.toContain("data-home-bulk-archive");
  });

  it("draws a check in each row's 32px column and the head's select-all box, mixed when some are ticked", () => {
    const html = renderLandingResultsHtml(plots, { sort: "saved", query: "", extras: extras(["Adelphi/Security.plt"]) });
    expect(html).toContain('role="checkbox" aria-checked="true" class="home-check is-checked" aria-label="Select Security" data-home-check="Adelphi/Security.plt"');
    expect(html).toContain('aria-label="Select Oak Ridge" data-home-check="Oak Ridge/Oak Ridge.plt"');
    expect(html).toMatch(/<span class="home-c-check"><button type="button" role="checkbox" aria-checked="mixed"[^>]*data-home-check-all/);
    expect(headCheckState(["a", "b"], new Set(["a", "b"]))).toBe("true");
    expect(headCheckState(["a", "b"], new Set())).toBe("false");
    expect(homeLedgerColumns().template.startsWith("[check-start] 32px [check-end thumb-start]")).toBe(true);
    expect(css).toMatch(/\.home-row-check \{[^}]*grid-column: check;/);
    expect(css).toMatch(/#app \.home-check \{[^}]*width: 28px;\s*height: 28px;/);
    expect(css).toMatch(/\.home-check-box \{[^}]*width: 14px;\s*height: 14px;/);
  });

  it("ticks one, or with Shift the run from the last tick", () => {
    const order = ["a", "b", "c", "d"];
    let pick = nextSelection({ order, selected: new Set(), anchor: null, id: "b", mode: "toggle" });
    expect([...pick.selected]).toEqual(["b"]);
    pick = nextSelection({ order, selected: pick.selected, anchor: pick.anchor, id: "d", mode: "range" });
    expect([...pick.selected].sort()).toEqual(["b", "c", "d"]);
    pick = nextSelection({ order, selected: pick.selected, anchor: pick.anchor, id: "c", mode: "toggle" });
    expect([...pick.selected].sort()).toEqual(["b", "d"]);
  });

  it("leaves Select mode on Escape and on another page; a row click ticks it there", () => {
    expect(main).toContain("if (homeExtras.selectMode && !document.querySelector(\"dialog[open], [role=dialog][aria-modal=true]\")) {");
    expect(main).toContain("tickHomeRow(path, event.shiftKey);");
    expect(main).toMatch(/setSelectMode\(false\);\s*if \(view\) \{\s*leaveSelecting\(\);/);
  });
});

describe("6. Download: the drawing PDF, from the row menu, the Preview and the bulk bar", () => {
  it("offers Download in each place", () => {
    expect(docRowHtml(plots[0]!, { picked: false, canDelete: false })).toMatch(/data-home-download="Adelphi\/Security.plt"><svg[^>]*><use href="#ic-sDownload"\/><\/svg><span>Export PDF<\/span>/);
    const pane = docPreviewHtml(plots[0]!, { canDelete: false, suite: { sharedIn: () => "" } });
    const foot = pane.slice(pane.indexOf("home-preview-actions"));
    expect(foot.indexOf("data-suite-share")).toBeLessThan(foot.indexOf("data-home-download"));
    expect(bulkBarHtml({ count: 1, total: 1, canArchive: false })).toContain("data-home-bulk-download");
    // A damaged file has nothing to print.
    expect(docRowHtml({ ...plots[0]!, damage: "Not a Plot file" }, { picked: false, canDelete: false })).not.toContain("data-home-download");
  });

  it("makes the whole set as Issue prints it, packed, one PDF per file, without opening the job", () => {
    const fn = main.slice(main.indexOf("async function downloadHomeDocuments"), main.indexOf("/** The label popover"));
    expect(fn).toContain("await renderIssuePdf(printed, { kind: \"all\" })");
    expect(fn).toContain("await packPdf(");
    expect(fn).toContain("await openStored(");
    expect(fn).toContain("downloadBytes(bytes, `${");
    expect(fn).toContain('"application/pdf"');
  });
});

describe("7. Survey's views: Tiles, Compact, Medium and Large list", () => {
  it("puts the view switcher at the column head's right end with Survey's four choices", () => {
    const head = ledgerHeadHtml({ sort: "saved" });
    const end = head.slice(head.indexOf('<span class="home-c-more">'));
    expect(end).toContain('data-home-view-button aria-haspopup="menu" aria-expanded="false" aria-label="List view"');
    expect([...end.matchAll(/data-home-density="([a-z]+)"><span class="home-view-check">[^]*?<span>([^<]+)<\/span>/g)].map((m) => [m[1], m[2]])).toEqual([
      ["large", "Large list"], ["medium", "Medium list"], ["compact", "Compact list"], ["tiles", "Tiles"],
    ]);
    expect(end).toContain('data-home-density="medium"');
    expect(end).toMatch(/aria-checked="true" class="home-menu-item home-view-item" data-home-density="medium"/);
  });

  it("saves the view per device", () => {
    const store = memoryStore();
    expect(readListView(store)).toBe("medium");
    writeListView("tiles", store);
    expect(store.getItem(LIST_VIEW_KEY)).toBe('{"density":"tiles"}');
    expect(readListView(store)).toBe("tiles");
  });

  it("draws tiles as Survey's: 180px minimum, a 150px page, the name and a line of detail", () => {
    const html = renderLandingResultsHtml(plots, { sort: "saved", query: "", extras: { columns: DEFAULT_COLUMNS, density: "tiles", selectMode: false, selected: new Set() } });
    expect(html).toContain('<ul class="home-tiles" aria-label="Documents">');
    expect(html.match(/class="home-tile[" ]/g)).toHaveLength(2);
    expect(html).toContain('<span class="home-tile-name">Security</span>');
    expect(html).toContain('<span class="home-tiles-sort-by">Sort by</span>');
    expect(css).toMatch(/\.home-tiles \{[^}]*grid-template-columns: repeat\(auto-fill, minmax\(180px, 1fr\)\);\s*gap: 12px;/);
    expect(css).toContain(".home-tile-thumb { display: grid; place-items: center; width: 100%; height: 150px;");
  });

  it("sizes rows as Survey's DENSITY_ROW: 76px Large, 50px Medium, 32px Compact, with the picture to match", () => {
    expect(css).toContain(".home-ledger-grid.is-large { --home-row-h: 76px; }");
    // Round 5 (P29, P30): Compact is Survey's 31.2px; the picture is the page at its own shape up to the row's box.
    expect(css).toContain(".home-ledger-grid.is-compact { --home-row-h: calc(12px + 1.4 * 13px + 1px); }");
    expect(css).toContain(".home-row.is-large .home-thumb > img { max-width: 62px; max-height: 46px; }");
    expect(css).toContain(".home-row.is-compact .home-thumb > img { max-width: 34px; max-height: 18px; }");
    expect(homeLedgerColumns({ thumb: 46 }).template).toMatch(/thumb-start\] 70px \[thumb-end /);
    expect(homeLedgerColumns({ thumb: 18 }).template).toMatch(/thumb-start\] 42px \[thumb-end /);
    const compact = docRowHtml(plots[0]!, { picked: false, canDelete: false, look: { keys: ["edited"], density: "compact", selectMode: false, checked: false } });
    expect(compact).toContain('<span class="home-c-edited home-rel-time num">');
  });
});

describe("8. alignment", () => {
  it("lays the Labels and check buttons in the same named columns as the cells under the head", () => {
    expect(css).toMatch(/\.home-row\.is-grid \{\s*display: grid;\s*grid-template-columns: var\(--home-doc-cols\);\s*align-items: center;\s*padding-left: 2px;/);
    expect(css).toContain("#app .home-row.is-grid > .home-row-main { grid-row: 1; grid-column: 1 / -1; width: auto; margin-left: -2px; }");
    expect(css).toMatch(/#app \.home-doc-grid \{\s*column-gap: 0;\s*padding: 0 0 0 2px;/);
  });

  it("drops columns in Survey's order as the list narrows, keeping the name 160px", () => {
    const keys = (width: number) => homeLedgerColumns({ width, visible: ["project", "opened", "created", "edited", "size", "labels"] }).keys;
    expect(keys(0)).toEqual(["project", "opened", "created", "edited", "size", "labels"]);
    expect(keys(900)).toEqual(["project", "opened", "created", "edited", "labels"]);
    expect(keys(850)).toEqual(["project", "opened", "edited", "labels"]);
    expect(keys(500)).toEqual(["opened"]);
  });

  it("guesses the list's width from the window before it is measured, so the first paint has the right columns", () => {
    expect(main).toContain("function ledgerWidthNow(page: \"documents\" | \"projects\"): number | undefined {");
    expect(main).toContain("ledgerObserver.observe(list);");
  });
});

describe("9. loading skeletons follow every new piece", () => {
  it("draws the skeleton in the columns and view he keeps", () => {
    const layout = { ...homeLedgerColumns({ visible: ["project", "created"] }), density: "compact" as const };
    const sk = homeLedgerSkeletonHtml(2, "Loading Documents…", layout);
    const head = sk.slice(sk.indexOf("sk-home-cols"), sk.indexOf("sk-home-rows"));
    expect(cellsOf(head)).toEqual(["home-c-check", "home-c-thumb", "home-c-file", "home-c-project", "home-c-created", "home-c-more"]);
    expect(sk).toContain(`style="--home-doc-cols: ${layout.template}"`);
    expect(sk).toContain('class="sk-home-row home-doc-grid is-compact"');
    expect(homeLedgerSkeletonHtml(4, "Loading Documents…", { keys: [], template: "", density: "tiles" })).toContain('<ul class="home-tiles">');
  });

  it("loads the Preview with its four facts and the Download square", () => {
    const sk = homePreviewSkeletonHtml({ share: true });
    expect(sk.match(/<div><span aria-hidden="true" class="sk-block"/g)).toHaveLength(4);
    expect(sk.match(/width:28px;height:28px;/g)).toHaveLength(2);
  });
});

describe("KAL-907 live fix: the ledger template is valid CSS", () => {
  it("never puts two line-name brackets next to each other", () => {
    for (const width of [0, 600, 830, 1100]) {
      const { template } = homeLedgerColumns({ width });
      expect(template).not.toMatch(/\]\s*\[/);
      expect(template).toMatch(/^\[check-start\] 32px \[check-end thumb-start\] 54px \[thumb-end file-start\] minmax\(160px, 2fr\)/);
      expect(template.endsWith("36px [more-end]")).toBe(true);
    }
  });
});
