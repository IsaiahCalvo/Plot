import { homeLedgerColumns } from "../src/shell/home-ledger.ts";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { renderLandingDeskHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { homeNavHtml } from "../src/shell/home.ts";
import { docPreviewHtml } from "../src/shell/home-docs.ts";
import {
  DOCS_NAV_OPEN_KEY,
  docSharing,
  docsNavCountPlacement,
  docsNavOpenNow,
  docsViewCounts,
  inDocsView,
  nextDocsNavOpen,
  PHONE_DEVICE_QUERY,
  PREVIEW_HIDE_BELOW,
  previewPaneFits,
  readDocsNavOpen,
  resetDocsNav,
  toggleDocsNav,
} from "../src/shell/home-docs-nav.ts";
import { homePreviewSkeletonHtml } from "../src/shell/skeleton.ts";
import { readAppearance, savedAppearance } from "../src/shell/appearance.ts";

// KAL-907 round 3 (Dec 16): Plot's Home is Survey's, value for value (Survey branch
// claude/kal-907-home-fold, commit 96b9aeb): the rail's Documents fold with the sharing views,
// the 32px tab strip, the search and its Ctrl K hint, the Preview's foot, Survey's narrow-window
// rules, and Survey's dark look by default.

const css = readFileSync("src/styles/home.css", "utf8");
const tokens = readFileSync("src/styles/tokens.css", "utf8");

function store(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const counts = { all: 3, "shared-by-me": 1, "shared-with-me": 2 };
const navOf = (html: string): string => html.slice(html.indexOf('aria-label="Plot Home"'), html.indexOf("</nav>"));

describe("the rail's Documents fold", () => {
  beforeEach(() => resetDocsNav());

  it("is folded by default, with the chevron at the row's right end and the count on the Documents row", () => {
    const nav = navOf(homeNavHtml("documents", undefined, { view: "all", counts, open: false }));
    const row = nav.slice(nav.indexOf("data-docs-nav-row"), nav.indexOf("data-docs-nav-fold"));
    // The Documents row: icon, label, the All files count, then the 24px chevron as its sibling.
    expect(row).toMatch(/data-home-view="documents" aria-current="page">[^]*?<span>Documents<\/span><span class="home-nav-count num" data-docs-nav-count>3<\/span><\/button><button type="button" class="home-nav-fold-toggle"/);
    expect(row).toContain('aria-expanded="false" aria-controls="home-docs-nav" aria-label="Show document filters"');
    expect(row).toContain('href="#ic-sChevRight"');
    expect(row).toContain('style="width:12px;height:12px"');
    // The fold is drawn shut, so aria-controls always names it and it can glide open.
    expect(nav).toContain('<div id="home-docs-nav" class="home-nav-docs-fold fold is-shut" data-docs-nav-fold>');
    expect(readDocsNavOpen(store())).toBe(false);
    expect(docsNavOpenNow(false, store())).toBe(false);
  });

  it("lists All files, Shared by me and Shared with me with their counts, and no Labels", () => {
    const nav = navOf(homeNavHtml("documents", undefined, { view: "all", counts, open: true }));
    const views = [...nav.matchAll(/data-home-docs-view="([a-z-]+)"[^>]*><span class="home-nav-item-label">([^<]+)<\/span><span class="home-nav-count num"[^>]*>(\d+)</g)].map((m) => [m[1], m[2], m[3]]);
    expect(views).toEqual([["all", "All files", "3"], ["shared-by-me", "Shared by me", "1"], ["shared-with-me", "Shared with me", "2"]]);
    expect(nav).not.toMatch(/Labels/);
  });

  it("moves the count to All files while open, and the chevron turns down", () => {
    const nav = navOf(homeNavHtml("documents", undefined, { view: "all", counts, open: true }));
    const row = nav.slice(nav.indexOf("data-docs-nav-row"), nav.indexOf("data-docs-nav-fold"));
    expect(row).toContain('<span class="home-nav-count num" data-docs-nav-count hidden>3</span>');
    expect(row).toContain('aria-expanded="true" aria-controls="home-docs-nav" aria-label="Hide document filters"');
    expect(row).toContain('href="#ic-sChevDown"');
    expect(nav).toContain('class="home-nav-docs-fold fold" data-docs-nav-fold>');
    expect(docsNavCountPlacement(false)).toBe("documents");
    expect(docsNavCountPlacement(true)).toBe("all-files");
  });

  it("remembers the chevron's choice per device under the suite's key, and only the chevron writes it", () => {
    expect(DOCS_NAV_OPEN_KEY).toBe("kalvoe.home.docsNavOpen");
    const saved = store({ [DOCS_NAV_OPEN_KEY]: "1" });
    expect(docsNavOpenNow(false, saved)).toBe(true);
    resetDocsNav();
    const fresh = store();
    expect(toggleDocsNav(fresh)).toBe(true);
    expect(fresh.data.get(DOCS_NAV_OPEN_KEY)).toBe("1");
    expect(toggleDocsNav(fresh)).toBe(false);
    expect(fresh.data.get(DOCS_NAV_OPEN_KEY)).toBe("0");
  });

  it("opens by itself when a shared view is picked, without saving that", () => {
    const shut = store({ [DOCS_NAV_OPEN_KEY]: "0" });
    expect(docsNavOpenNow(false, shut)).toBe(false);
    expect(docsNavOpenNow(true, shut)).toBe(true);
    expect(shut.data.get(DOCS_NAV_OPEN_KEY)).toBe("0");
    expect(nextDocsNavOpen({ open: false, wasActive: false, active: true })).toBe(true);
    expect(nextDocsNavOpen({ open: false, wasActive: true, active: true })).toBe(false);
    // The page draws it open while a view is picked, and the picked row carries the fill.
    const html = renderLandingDeskHtml({ plots: [], docsView: "shared-with-me", docsCounts: { all: 2, "shared-by-me": 0, "shared-with-me": 0 }, docsNavOpen: true });
    expect(navOf(html)).toContain('data-home-docs-view="shared-with-me" aria-current="true"');
    expect(navOf(html)).not.toContain('data-home-docs-view="all" aria-current');
    expect(css).toMatch(/\.home-nav-docs-row:has\(\+ \.home-nav-docs-fold:not\(\.is-shut\) \.home-nav-item\[aria-current="true"\]\) > \.home-nav-row\[aria-current="page"\] \{\s*background: transparent;\s*font-weight: 600;/);
  });

  it("draws Survey's sizes: 24px chevron 3px from the right over a 30px pad, sub-rows 30px in, 1px apart", () => {
    expect(css).toMatch(/#app \.home-nav-fold-toggle \{[^}]*right: 3px;[^}]*width: 24px;\s*height: 24px;\s*margin-top: -12px;/);
    expect(css).toContain("#app .home-nav-docs-row > .home-nav-row { padding-right: 30px; }");
    expect(css).toContain("#app .home-nav-row.home-nav-item { gap: 6px; padding-left: 30px; }");
    expect(css).toMatch(/\.home-nav-section \{[^}]*gap: 1px;[^}]*margin: 0 0 6px;\s*padding-top: 2px;/);
    expect(css).toContain(".home-nav-docs-fold { min-width: 0; margin-top: -2px; }");
    expect(css).toMatch(/\.home-nav-count \{[^}]*color: var\(--ink-muted\);\s*font-size: 11px;\s*font-variant-numeric: tabular-nums;/);
    // Rail rows: 6px 8px on a 12px, 1.4 line, as Survey's 28.8px rows.
    expect(css).toMatch(/#app \.home-nav-row \{[^}]*padding: 6px 8px;[^}]*font-size: 12px;\s*line-height: 1\.4;/);
  });

  it("shows a grey bar for each count while the list loads, never a 0 that changes", () => {
    const html = renderLandingDeskHtml({ loading: true, docsNavOpen: false });
    expect(navOf(html)).toContain('<span class="home-nav-count is-pending" aria-hidden="true" data-count-pending></span>');
    expect(navOf(html)).toContain("fold is-shut");
  });
});

describe("Shared by me and Shared with me, from the Kal Voe projects' roles", () => {
  const projects = [{ id: "p-mine", role: "owner" }, { id: "p-theirs", role: "editor" }, { id: "p-viewing", role: "viewer" }];
  const docs = [
    { homeProjectId: "p-mine" },
    { homeProjectId: "p-theirs" },
    { homeProjectId: "p-viewing" },
    { homeProjectId: "local-drawings" },
    { homeProjectId: "local:0b8a0d3c-5f43-4d8e-9a1f-0b3d6a7c9e21" },
  ];

  it("counts a document in a project you own as shared by you, and one in another owner's project as shared with you", () => {
    expect(docSharing(docs[0]!, projects)).toBe("by-me");
    expect(docSharing(docs[1]!, projects)).toBe("with-me");
    expect(docSharing(docs[2]!, projects)).toBe("with-me");
    expect(docSharing(docs[3]!, projects)).toBeNull();
    expect(docsViewCounts(docs, projects)).toEqual({ all: 5, "shared-by-me": 1, "shared-with-me": 2 });
    expect(docsViewCounts(null, projects)).toEqual({ all: null, "shared-by-me": null, "shared-with-me": null });
    expect(docsViewCounts(docs, [])).toEqual({ all: 5, "shared-by-me": 0, "shared-with-me": 0 });
  });

  it("narrows the Documents list to the picked view", () => {
    expect(docs.filter((doc) => inDocsView(doc, "all", projects))).toHaveLength(5);
    expect(docs.filter((doc) => inDocsView(doc, "shared-by-me", projects))).toEqual([docs[0]]);
    expect(docs.filter((doc) => inDocsView(doc, "shared-with-me", projects))).toEqual([docs[1], docs[2]]);
  });

  it("says why a shared view is empty and offers the way back to All files", () => {
    const html = renderLandingDeskHtml({ plots: [], docsView: "shared-by-me", docsNavOpen: true });
    expect(html).toContain("Nothing shared yet");
    expect(html).toContain('<button type="button" class="home-ghost-btn" data-home-docs-view="all">Show all files</button>');
    expect(renderLandingDeskHtml({ plots: [], docsView: "shared-with-me" })).toContain("Nothing shared with you yet");
  });
});

describe("the tab strip, the head and the search are Survey's", () => {
  it("draws the tab strip 32px tall, on Home and in a job alike", () => {
    // Round 5 (P3): Survey's 32px tab and its 1px line.
    expect(tokens).toContain("--h-top-bar: calc(var(--kv-size-tab-strip) + 1px);");
    expect(tokens).not.toContain("--h-top-bar: 36px;");
  });

  it("stands every page's title at one height, 3.5px under the controls' top (Survey's head; KAL-988)", () => {
    // The baseline moved the title and every card by 2px on Templates and 11px on Archive.
    expect(css).toMatch(/\.home-head \{\s*display: flex;[^}]*align-items: flex-start;[^}]*padding: 12px 18px 8px;/);
    expect(css).toMatch(/\.home-head-title \{[^}]*margin-top: 3\.5px;/);
  });

  it("bolds the count's number in the body colour, the word muted", () => {
    expect(renderLandingDeskHtml({ plots: [{ name: "A.plt", path: "A/A.plt" }] })).toContain('<p class="home-count landing-count num"><b>1</b> file</p>');
    expect(css).toContain(".home-shell .home-count b { color: var(--ink); font-weight: 600; }");
  });

  it("draws the search 28px with Survey's line, fill and insets, and the Ctrl K hint with no box round it", () => {
    expect(css).toMatch(/\.home-head-actions \.home-search,\n\.home-detail-actions \.home-search \{[^}]*height: 28px;\s*gap: 8px;\s*padding: 5px 9px;\s*border: 1px solid var\(--edge\);\s*border-radius: 6px;\s*background: var\(--panel\);/);
    const hint = css.slice(css.indexOf(".home-search-key {"), css.indexOf("}", css.indexOf(".home-search-key {")));
    expect(hint).toContain("padding: 1px 5px;");
    expect(hint).toContain("border: 1px solid var(--hairline);");
    expect(hint).toContain("border-radius: 4px;");
    expect(hint).toContain("background: var(--panel);");
    expect(hint).toContain("color: var(--ink-muted);");
    expect(hint).toContain('font-family: var(--font-mono);');
    expect(hint).toContain("font-size: 11px;");
    expect(hint).toContain("font-weight: 400;");
  });

  it("draws the head's buttons 28px, 8px in, 11/600 with 11px glyphs", () => {
    expect(css).toMatch(/#app \.home-head-actions > \.p-btn,\n#app \.home-head-actions > \.home-phone-sort > \.p-btn \{[^}]*height: 28px;[^}]*gap: 6px;\s*padding: 0 8px;\s*border-radius: 6px;\s*font-size: 11px;\s*font-weight: 600;/);
  });
});

describe("the Preview pane's foot is Survey's", () => {
  const plot: LandingPlot = { name: "Security.plt", path: "Adelphi/Security.plt", projectName: "Security", projectLabel: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z", bytes: 3100, share: { projectId: "x", suite: null, sheets: 4, devices: 0, revision: "r" } };

  it("says Project · size · pages, then Open file filling the width, Share, Download, and the hint", () => {
    const pane = docPreviewHtml(plot, { canDelete: true, suite: { sharedIn: () => "" } });
    expect(pane).toContain('<p class="home-preview-meta">Adelphi · 3.1 KB · 4 pages</p>');
    expect(pane).toContain('data-home-preview-close aria-label="Close preview" data-tip="Close preview"><svg class="ic" style="width:13px;height:13px"');
    const foot = pane.slice(pane.indexOf('class="home-preview-actions"'), pane.indexOf('class="home-preview-hint"'));
    const order = [...foot.matchAll(/class="(p-btn is-primary home-preview-open|home-icon-btn home-preview-share(?: home-preview-download)?)"/g)].map((m) => m[1]);
    expect(order).toEqual(["p-btn is-primary home-preview-open", "home-icon-btn home-preview-share", "home-icon-btn home-preview-share home-preview-download"]);
    expect(pane).toContain(">Open file</button>");
    expect(pane).toContain('data-suite-share="Adelphi/Security.plt" aria-label="Invite people or copy link" data-tip="Invite people or copy link" data-tip-side="top"><svg class="ic" style="width:16px;height:16px"');
    expect(pane).toContain('data-home-download="Adelphi/Security.plt" aria-label="Export PDF" data-tip="Export PDF" data-tip-side="top"><svg class="ic" style="width:16px;height:16px"');
    expect(pane).toMatch(/<\/div>\s*<p class="home-preview-hint">Double-click a row or press Enter to open it<\/p>/);
    // Signed out there is no Share: Open file and Download.
    expect(docPreviewHtml(plot, { canDelete: true })).not.toContain("data-suite-share");
    expect(docPreviewHtml(plot, { canDelete: true })).toContain("data-home-download");
  });

  it("sizes the foot as Survey's: 28px Open file, 28 by 28 buttons with 16px glyphs, 8px apart, 14px under the facts", () => {
    expect(css).toMatch(/#app \.home-preview-actions \.p-btn\.is-primary \{ flex: 1; justify-content: center; height: 28px;/);
    expect(css).toMatch(/#app \.home-preview-actions :is\(\.home-row-more, \.home-preview-share\) \{\s*flex: none;\s*width: 28px;\s*height: 28px;/);
    expect(css).toContain("#app .home-preview-actions :is(.home-row-more, .home-preview-share) > .ic { width: 16px; height: 16px; }");
    expect(css).toMatch(/\.home-preview-actions \{[^}]*gap: 8px;\s*margin-top: auto;\s*padding-top: 14px;/);
    expect(css).toContain(".home-preview-actions + .home-preview-hint { margin-top: 8px; }");
    // The page: white paper, a 1px line, 2px corners, at most 360px tall.
    expect(css).toMatch(/\.home-preview-page \{[^}]*max-height: 360px;\s*margin-top: 14px;\s*border: var\(--bd-hairline\);\s*border-radius: 2px;\s*background: var\(--paper\);/);
  });

  it("loads in the same places: Open file, then the 28px buttons the pane will have", () => {
    expect(homePreviewSkeletonHtml().match(/width:28px;height:28px;/g)).toHaveLength(1);
    expect(homePreviewSkeletonHtml({ share: true }).match(/width:28px;height:28px;/g)).toHaveLength(2);
  });
});

describe("narrow windows follow Survey's rules", () => {
  it("hides the Preview when the card's content box is under 608px", () => {
    expect(PREVIEW_HIDE_BELOW).toBe(608);
    expect(previewPaneFits(607)).toBe(false);
    expect(previewPaneFits(608)).toBe(true);
    expect(css).toContain(".home-page { container: home-page / inline-size; }");
    expect(css).toContain("@container home-page (width < 610px) {");
    expect(css).toContain(".home-ledger.has-preview { grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr); }");
    expect(css).toContain(".home-ledger.has-preview > .home-preview { min-width: calc(100cqw / 3.2); }");
  });

  it("switches to the phone layout only on a phone (the device's short side under 600px), never a narrow desktop window", () => {
    expect(PHONE_DEVICE_QUERY).toBe("(max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse)");
    expect(css).not.toMatch(/max-width: 489px|min-width: 490px/);
    expect(css).toContain("@media (max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse) {");
    expect(readFileSync("src/main.ts", "utf8")).not.toContain("(max-width: 489px)");
  });

  it("drops columns one at a time as the list narrows, in Survey's order (round 4: homeLedgerColumns)", () => {
    expect(homeLedgerColumns({ width: 2000 }).keys).toEqual(["project", "opened", "edited", "size", "labels"]);
    // 32 + 36 + 2 + 54 + 160 + 120 + 108 + 110 + 72 + 156 = 850: Size goes first, then Project.
    expect(homeLedgerColumns({ width: 849 }).keys).toEqual(["project", "opened", "edited", "labels"]);
    expect(homeLedgerColumns({ width: 700 }).keys).toEqual(["opened", "edited", "labels"]);
  });
});

describe("Plot opens in Survey's dark look", () => {
  it("is dark until the user picks; a Light or Match system pick is kept (owner 2026-12-17: the choice stays)", () => {
    expect(readAppearance(null)).toBe("dark");
    expect(readAppearance("light")).toBe("light");
    expect(readAppearance("system")).toBe("system");
    expect(savedAppearance()).toBe("dark");
    const boot = readFileSync("public/appearance-boot.js", "utf8");
    expect(boot).toContain('var theme = "dark";');
    expect(boot).toContain('if (choice === "light" || (choice === "system" && !matchMedia("(prefers-color-scheme: dark)").matches)) theme = "light";');
  });

});
