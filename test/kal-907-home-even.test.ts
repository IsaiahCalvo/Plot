import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { docPreviewHtml, moreButtonHtml } from "../src/shell/home-docs.ts";
import { previewKey, rowThumbHtml } from "../src/shell/home-preview.ts";
import { homeLedgerSkeletonHtml, homePreviewSkeletonHtml } from "../src/shell/skeleton.ts";

/**
 * KAL-907, Home even with Survey's (owner 2026-12-12: "there's still layout
 * shift ... button sizing and things like that ... we got to get Plot to
 * match"). The head is one height on every page and while loading, the
 * ledger's rows and their skeleton share their sizes, and every ⋯ and pane
 * button is Survey's size.
 */

const plots: LandingPlot[] = [
  { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z" },
  { name: "Oak Ridge.plt", path: "Oak Ridge/Oak Ridge.plt", jobFolder: "Oak Ridge", projectLabel: "Oak Ridge", modifiedAt: "2026-12-05T10:00:00Z" },
];
const projects = [
  { id: "local-drawings", name: "Local drawings", count: 2, modifiedAt: "2026-12-05T10:00:00Z" },
  { id: "p2", name: "Tower", count: 0 },
];

const css = readFileSync("src/styles/home.css", "utf8");
const rule = (selector: string): string => {
  // The rule whose whole selector starts its own line, so ".home-row" does not find ".sk-home-row",
  // nor ".sk-home-row" the end of ".sk-home-cols,\n.sk-home-row".
  let at = css.indexOf(`\n${selector} {`);
  while (at > -1 && css.slice(0, at).trimEnd().endsWith(",")) at = css.indexOf(`\n${selector} {`, at + 1);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};
const prop = (selector: string, name: string): string | undefined =>
  rule(selector).match(new RegExp(`(?:^|[\\s;{])${name}: ([^;]+);`))?.[1];

/** The head's markup: title, count band and the controls on the right. */
const headOf = (html: string): string => html.slice(html.indexOf('<header class="home-head">'), html.indexOf("</header>"));
const bandOf = (html: string): string => html.match(/<div class="home-count-band">([^]*?)<\/div>/)?.[1] ?? "";

describe("Home's head is one height on every page and while loading", () => {
  const pages = {
    documents: renderLandingDeskHtml({ plots }),
    "documents loading": renderLandingDeskHtml({ plots: [], loading: true }),
    "documents empty": renderLandingDeskHtml({ plots: [] }),
    projects: renderLandingDeskHtml({ destination: "projects", projects }),
    "a picked project": renderLandingDeskHtml({ destination: "projects", projects, selectedProject: { id: "local-drawings", name: "Local drawings" }, plots }),
    "projects loading": renderLandingDeskHtml({ destination: "projects", loading: true }),
    templates: renderLandingDeskHtml({ destination: "templates" }),
    blocks: renderLandingDeskHtml({ destination: "blocks" }),
    typicals: renderLandingDeskHtml({ destination: "typicals" }),
    archive: renderLandingDeskHtml({ destination: "archive", plots }),
  };

  it("always draws the count's band under the title, empty while the list loads", () => {
    for (const [name, html] of Object.entries(pages)) {
      expect(headOf(html), name).toMatch(/<\/h1>\s*<div class="home-count-band">[^]*?<p class="home-count landing-count num">/);
    }
    // Round 4: the word is "files" in all three apps.
    expect(bandOf(pages.documents)).toContain("<b>2</b> files<");
    expect(bandOf(pages["documents loading"])).toMatch(/<p class="home-count landing-count num"><\/p>/);
    expect(bandOf(pages["documents empty"])).toContain("<b>0</b> files<");
    expect(bandOf(pages.projects)).toContain("<b>1</b> project<");
    // Survey's Projects head counts the projects, with one picked too (KAL-907). "On this device" is not one (KAL-1001).
    expect(bandOf(pages["a picked project"])).toContain("<b>1</b> project<");
    expect(bandOf(pages["projects loading"])).toMatch(/<p class="home-count landing-count num"><\/p>/);
    expect(bandOf(pages.blocks)).toMatch(/<b>\d+<\/b> blocks?</);
    expect(bandOf(pages.typicals)).toMatch(/<b>\d+<\/b> typicals?</);
    // Round 5: Archive counts items, as Survey's.
    expect(bandOf(pages.archive)).toContain("<b>2</b> items<");
  });

  it("keeps the search in the head on every page that lists something, also while loading", () => {
    for (const name of ["documents", "documents loading", "documents empty", "projects", "a picked project", "projects loading", "templates", "blocks", "typicals"] as const) {
      expect(headOf(pages[name]), name).toContain('class="p-search home-search home-head-search"');
    }
    expect(headOf(pages["documents loading"])).not.toMatch(/data-landing-search[^>]*disabled/);
    expect(headOf(pages["documents empty"])).toMatch(/data-landing-search[^>]*disabled/);
    // Projects searches its projects, as Survey's "Search projects", picked or not.
    expect(headOf(pages.projects)).toMatch(/data-home-project-search[^>]*placeholder="Search projects"/);
    expect(headOf(pages.projects)).not.toMatch(/data-home-project-search[^>]*disabled/);
    expect(headOf(pages["a picked project"])).not.toMatch(/data-home-project-search[^>]*disabled/);
  });

  it("keeps the head as Projects when one is picked: no crumb, the name is in the card's own head", () => {
    const html = pages["a picked project"];
    expect(html).not.toContain("Breadcrumb");
    expect(html).not.toContain("home-crumb");
    expect(headOf(html)).toMatch(/<h1 class="landing-title" tabindex="-1">Projects<\/h1>/);
    expect(headOf(html)).toBe(headOf(pages.projects));
  });

  it("sizes the head as Survey's: 12/18/8, a 20px title on its own line, the band 22px tall 6px under it", () => {
    expect(prop(".home-head", "padding")).toBe("12px 18px 8px");
    expect(prop(".home-shell .landing-title", "font-size")).toBe("20px");
    expect(prop(".home-shell .landing-title", "line-height")).toBe("1");
    expect(prop(".home-count-band", "height")).toBe("22px");
    expect(prop(".home-count-band", "margin-top")).toBe("6px");
    expect(prop(".home-head-actions", "gap")).toBe("6px");
    expect(prop(".home-head-actions", "min-height")).toBe("28px");
    expect(css).not.toContain("home-crumb");
    expect(css).not.toMatch(/\.home-head-actions:empty \{ display: none; \}/);
  });
});

describe("the Documents ledger: Survey's rows, with each file's page picture", () => {
  it("gives the column head 32px and a row Survey's 43.2px with its hairline, in a 54px picture column", () => {
    expect(rule(".is-landing .landing-page.home-shell")).toContain("--home-cols-h: calc(16px + 1.4 * 11px + 1px);");
    // Round 5 (P29): Survey's medium row is the name's 12px above and below a 13px line on 1.4, and the hairline.
    expect(rule(".is-landing .landing-page.home-shell")).toContain("--home-row-h: calc(24px + 1.4 * 13px + 1px);");
    expect(rule(".is-landing .landing-page.home-shell")).toContain("--home-thumb-col: 54px;");
    expect(prop(".home-cols", "height")).toBe("var(--home-cols-h)");
    expect(prop("#app .home-row-main", "min-height")).toBe("calc(var(--home-row-h) - 1px)");
    expect(prop(".home-row", "border-bottom")).toBe("var(--bd-hairline)");
    expect(prop(".home-doc-grid,\n#app .home-doc-grid", "grid-template-columns")).toBe("var(--home-doc-cols)");
    // Round 5 (P30): the page at its own shape, 30px tall and up to 46px wide, on surface-1.
    expect(prop(".home-rows .home-thumb,\n.home-row-main .home-thumb", "width")).toBe("auto");
    expect(prop(".home-rows .home-thumb > img", "max-width")).toBe("46px");
    expect(prop(".home-rows .home-thumb > img", "max-height")).toBe("30px");
    expect(prop(".home-rows .home-thumb > img", "object-fit")).toBe("contain");
    expect(prop(".home-rows .home-thumb,\n.home-row-main .home-thumb", "background")).toBe("var(--desk)");
  });

  it("puts a picture slot in every row, under the same key as the Preview's, so a file is drawn once", () => {
    const rows = renderLandingResultsHtml(plots, { sort: "saved", query: "" });
    const key = previewKey({ kind: "plot", path: "Oak Ridge/Oak Ridge.plt", savedAt: "2026-12-05T10:00:00Z" });
    expect(rows.match(/class="landing-row-ic home-thumb"/g)).toHaveLength(plots.length);
    expect(rows).toContain(`data-home-thumb-key="${key.replaceAll('"', "&quot;")}"`);
    const pane = docPreviewHtml(plots[1]!, { canDelete: false });
    expect(pane).toContain(`data-home-picture-key="${key.replaceAll('"', "&quot;")}"`);
    // Empty paper until it lands: no spinner, nothing that moves.
    expect(rowThumbHtml({ kind: "plot", path: "x.plt" })).toMatch(/aria-hidden="true"><\/span>$/);
  });

  it("keeps an icon in the same box for a damaged file and for one on another computer", () => {
    const damaged = renderLandingResultsHtml([{ ...plots[0]!, damage: "Not a Plot file" }], { sort: "saved", query: "" });
    expect(damaged).toContain('class="landing-row-ic home-thumb is-icon"');
    expect(damaged).not.toContain("data-home-thumb=");
    const remote = renderLandingResultsHtml([{ name: "Annex", path: "remote:j1", projectName: "Annex", remote: { id: "j1", available: true } }], { sort: "saved", query: "" });
    // A file kept online is a row like any other: its own picture, and its ⋯ menu (KAL-1001 A40).
    expect(remote).toContain('data-home-thumb-key=');
    expect(remote).toContain('<button type="button" class="home-row-main home-doc-grid"');
    expect(remote).toContain('aria-label="More for Annex"');
  });

  it("shows the row's ⋯ always, 24 by 24 with a 14px glyph; the Preview's is 28 by 28 beside a 28px Open", () => {
    expect(moreButtonHtml("Oak Ridge")).toContain('style="width:14px;height:14px"');
    expect(prop("#app .home-row > .home-row-more", "width")).toBe("24px");
    expect(prop("#app .home-row > .home-row-more", "height")).toBe("24px");
    expect(rule("#app .home-row > .home-row-more")).not.toMatch(/opacity|visibility/);
    expect(prop("#app .home-preview-actions :is(.home-row-more, .home-preview-share)", "width")).toBe("28px");
    expect(prop("#app .home-preview-actions :is(.home-row-more, .home-preview-share)", "height")).toBe("28px");
    expect(prop("#app .home-icon-btn", "height")).toBe("28px");
    const components = readFileSync("src/styles/components.css", "utf8");
    expect(components).toMatch(/\.p-btn,[^{]*\{[^}]*height: var\(--h-control\);/);
    expect(readFileSync("src/styles/tokens.css", "utf8")).toContain("--h-control: 28px;");
  });
});

describe("the Preview pane", () => {
  it("sits 18px in and never scrolls as a whole", () => {
    expect(prop(".home-preview", "padding")).toBe("18px");
    expect(prop(".home-preview", "overflow")).toBe("hidden");
  });

  it("holds the page's 17:11 box with a still grey block until the picture lands", () => {
    expect(prop(".home-preview-page", "aspect-ratio")).toBe("17 / 11");
    const wait = rule(".home-preview-wait");
    expect(wait).not.toMatch(/animation|gradient|background-position/);
    expect(css).not.toMatch(/@keyframes home-wait/);
  });
});

describe("the loading skeleton is the loaded Documents page's shape", () => {
  it("uses the real ledger's head and row heights and columns", () => {
    expect(prop(".sk-home-cols", "height")).toBe(prop(".home-cols", "height"));
    expect(prop(".sk-home-row", "height")).toBe("var(--home-row-h)");
    expect(prop(".sk-home-row", "border-bottom")).toBe(prop(".home-row", "border-bottom"));
    // The skeleton's own rule sets no columns, padding or gap: it takes the real grid's class.
    expect(rule(".sk-home-cols,\n.sk-home-row")).not.toMatch(/grid-template-columns|padding|column-gap/);
    const skeleton = homeLedgerSkeletonHtml();
    expect(skeleton).toContain('class="sk-home-cols home-doc-grid"');
    expect(skeleton.match(/class="sk-home-row home-doc-grid is-medium"/g)?.length).toBeGreaterThan(0);
    expect(skeleton).toContain("sk-home-thumb");
    expect(skeleton).toContain("width:46px;height:30px;");
  });

  it("draws the Preview pane at its loaded width, with Open and ⋯ where they land, unless he closed it", () => {
    const waiting = renderLandingDeskHtml({ plots: [], loading: true });
    expect(waiting).toContain('class="home-card home-ledger has-preview"');
    expect(waiting).toContain('<div class="home-ledger-list">');
    expect(waiting).toContain(homePreviewSkeletonHtml());
    expect(homePreviewSkeletonHtml()).toContain('class="home-preview-page"');
    expect(homePreviewSkeletonHtml()).toContain('class="home-preview-actions"');
    expect(homePreviewSkeletonHtml()).toContain("width:28px;height:28px;");
    const closed = renderLandingDeskHtml({ plots: [], loading: true, previewClosed: true });
    expect(closed).not.toContain("has-preview");
    expect(closed).not.toContain("home-preview");
  });

  it("shows grey rows of the real size in the Projects list and a picked project's files while they load", () => {
    const html = renderLandingDeskHtml({ destination: "projects", loading: true });
    expect(html).toContain("home-list-ghost");
    expect(html).not.toContain("sk-landing");
    const picked = renderLandingDeskHtml({ destination: "projects", loading: true, projects, selectedProject: { id: "local-drawings", name: "Local drawings" } });
    expect(picked).toContain("sk-home-row");
    expect(picked).not.toContain("No Documents yet");
  });

  it("fills Typicals' wrapper to the page, as Blocks' panes are", () => {
    expect(prop(".home-page > [data-home-typicals]", "height")).toBe("100%");
  });
});

describe("Plot's rail and tab strip sit where Survey's do (KAL-907, Dec 12 live check)", () => {
  it("names the app over the places, as Survey's rail does", async () => {
    const { homeNavHtml } = await import("../src/shell/home.ts");
    const html = homeNavHtml("documents");
    expect(html).toMatch(/<div class="home-brand"><span class="home-brand-dot" aria-hidden="true"><\/span><span class="landing-product">Plot<\/span><\/div>\s*<nav/);
  });

  it("keeps the Home tab strip on Home even with no job open, so the page starts at Survey's height", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain("${renderTopBarHtml({ active: null })}${renderLandingDeskHtml(");
    expect(main).not.toContain("openTabs().length ? renderTopBarHtml({ active: null })");
  });
});
