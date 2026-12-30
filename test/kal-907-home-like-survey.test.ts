import { accountMenuHtml } from "../src/shell/home.ts";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { homeNavHtml } from "../src/shell/home.ts";
import { projectsHtml } from "../src/shell/home-project-page.ts";
import { homeBlocksHtml } from "../src/shell/home-library.ts";
import { previewKey, previewSlotHtml } from "../src/shell/home-preview.ts";
import { homeTemplatesHtml } from "../src/shell/job-templates.ts";

/** KAL-907: Plot's Home is built as Survey's (Isaiah, 2026-12-07). */

const plots: LandingPlot[] = [
  { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Adelphi", modifiedAt: "2026-12-01T10:00:00Z" },
  { name: "Oak Ridge.plt", path: "Oak Ridge/Oak Ridge.plt", jobFolder: "Oak Ridge", projectLabel: "Oak Ridge", modifiedAt: "2026-12-05T10:00:00Z" },
];
const suite = { sharedIn: (plot: LandingPlot) => (plot.path.startsWith("Adelphi") ? "Adelphi HS" : "") };

describe("Plot Home in Survey's order and layout", () => {
  it("lists Documents, Projects, Templates and Library, each with its own icon", () => {
    const nav = homeNavHtml("documents");
    const destinations = nav.match(/aria-label="Plot Home">([^]*?)<\/nav>/)?.[1] ?? "";
    const order = [...destinations.matchAll(/data-home-view="([a-z]+)"/g)].map((m) => m[1]);
    expect(order).toEqual(["documents", "projects", "templates", "library"]);
    const icons = [...destinations.matchAll(/data-home-view="[a-z]+"[^>]*>\s*<svg[^>]*><use href="#ic-([a-zA-Z]+)"/g)].map((m) => m[1]);
    // Round 5: Survey's own glyphs (icons.ts s*).
    expect(icons).toEqual(["sDoc", "sFolder", "sTemplate", "sLibrary"]);
    expect(nav).toMatch(/class="home-desktop-archive">[^]*?href="#ic-sClock"[^]*?<div class="home-profile" data-home-profile>/);
    expect(accountMenuHtml(undefined, "dev")).toMatch(/class="home-phone-archive">[^]*?href="#ic-sClock"/);
  });

  it("opens on Documents, with the title, its count under it, and search in the page head", () => {
    const html = renderLandingDeskHtml({ plots });
    expect(html).toContain('data-home-view="documents" aria-current="page"');
    expect(html).toMatch(/<h1 class="landing-title"[^>]*>Documents<\/h1>\s*<div class="home-count-band"><p class="home-count[^"]*"><b>2<\/b> files<\/p>/);
    expect(html).toContain("data-landing-search");
    expect(html).toContain('placeholder="Search documents"');
  });

  it("shows no hover tooltips but More, no enter arrow, and one ⋯ menu per row in place of two icons laid over each other", () => {
    const html = renderLandingDeskHtml({ plots, canDelete: true, account: { barHtml: "", noteHtml: "", afterHtml: "", rows: suite } });
    // A row's one tip is its ⋮'s "More", as Survey's (KAL-988; the head's icon buttons keep Survey's tips, round 4).
    const rows = html.slice(html.indexOf('<ul class="home-rows"'), html.indexOf("</ul>", html.indexOf('<ul class="home-rows"')));
    // A menu row that can't be used says why (KAL-1001 A37).
    expect([...rows.replace(/aria-disabled="true" data-tip="[^"]*"/g, "").matchAll(/data-tip="([^"]*)"/g)].every((tip) => tip[1] === "More")).toBe(true);
    expect(html).not.toContain("landing-row-go");
    expect(html).not.toContain("landing-share");
    expect(html).not.toContain("landing-delete");
    // One ⋯ per row; the Preview's foot has Share and Download in its place (round 4).
    expect(html.match(/class="home-icon-btn home-row-more"/g)?.length).toBe(plots.length);
    // Round 5: the row's menu is Survey's: its items, order and words, Delete last under a line.
    const row = html.slice(html.indexOf('data-home-doc="Adelphi/Security.plt"'));
    const menu = row.slice(row.indexOf('class="home-menu"'), row.indexOf("</li>"));
    const words = [...menu.matchAll(/<span>([^<]+)<\/span><\/button>/g)].map((m) => m[1]);
    expect(words.filter((word) => word !== "Details" && word !== "Open")).toEqual(["Rename", "Duplicate", "Copy", "Paste", "Add label…", "Export PDF", "Send to Survey", "Send to Walkthru", "Invite people or copy link…", "Move to project…", "Copy to project…", "Lock document", "Delete"]);
    expect(menu).toMatch(/home-menu-sep[^]*data-delete-plot/);
    expect(menu).toContain("hidden");
  });

  it("picks the newest Document and shows it in the Preview pane, with Open and the double-click hint", () => {
    const html = renderLandingDeskHtml({ plots });
    expect(html).toContain("home-ledger has-preview");
    expect(html).toContain('data-home-pick="Oak Ridge/Oak Ridge.plt" aria-pressed="true"');
    expect(html).toContain('data-home-pick="Adelphi/Security.plt" aria-pressed="false"');
    const pane = html.slice(html.indexOf("data-home-preview"));
    expect(pane).toContain('data-home-open-picked="Oak Ridge/Oak Ridge.plt"');
    expect(pane).toContain("Double-click a row or press Enter to open it");
    expect(pane).toContain(`data-home-picture-key="${previewKey({ kind: "plot", path: "Oak Ridge/Oak Ridge.plt", savedAt: "2026-12-05T10:00:00Z" }).replaceAll('"', "&quot;")}"`);
    const picked = renderLandingDeskHtml({ plots, picked: "Adelphi/Security.plt" });
    expect(picked).toContain('data-home-open-picked="Adelphi/Security.plt"');
    const closed = renderLandingDeskHtml({ plots, previewClosed: true });
    expect(closed).not.toContain("data-home-preview");
    expect(closed).not.toContain("has-preview");
  });

  it("keeps the picked row when the search redraws the rows", () => {
    const rows = renderLandingResultsHtml(plots, { sort: "saved", query: "adelphi", picked: "Adelphi/Security.plt" });
    expect(rows).toContain('data-home-pick="Adelphi/Security.plt" aria-pressed="true"');
    expect(rows).not.toContain("Oak Ridge");
  });

  it("lays Projects out as two panes: the projects, and the picked one's documents with New / Import", () => {
    const projects = [{ id: "local-drawings", name: "Local drawings", count: 2, modifiedAt: "2026-12-05T10:00:00Z" }, { id: "p2", name: "Annex", count: 0 }];
    const html = renderLandingDeskHtml({ destination: "projects", projects, selectedProject: { id: "local-drawings", name: "Local drawings" }, plots });
    expect(html).toContain("home-panes");
    expect(html).toContain('data-home-project="local-drawings" aria-current="true"');
    expect(html).not.toContain('aria-label="Breadcrumb"');
    expect(html).toContain("data-home-project-search");
    expect(html).toContain("data-project-new");
    expect(html).toContain(">New / Import<");
    expect(html).toContain('aria-label="Documents"');
    expect(projectsHtml(projects, "p2")).toContain('data-home-project="p2" aria-current="true"');
  });

  it("shows a job template's preview and Use template beside the template list", () => {
    const html = homeTemplatesHtml();
    expect(html).toContain("home-panes");
    expect(html).toContain('data-skeleton="true"');
  });

  it("shows a Block's symbol and facts when it is picked", () => {
    const html = homeBlocksHtml({ picked: null, category: "" });
    expect(html).toContain("All Blocks");
    expect(html).toMatch(/home-preview-page is-symbol/);
    expect(html).toContain("Size on paper");
  });

  it("draws the preview slot as a grey block until its picture lands", () => {
    const slot = previewSlotHtml({ kind: "template", name: "School" }, "School, first floor plan");
    expect(slot).toContain('aria-busy="true"');
    expect(slot).toContain("home-preview-wait");
  });

  it("keeps the Home look in its own stylesheet with the suite's states, and phones open on a tap", () => {
    const css = readFileSync("src/styles/home.css", "utf8");
    expect(css).toContain("grid-template-columns: 168px minmax(0, 1fr)");
    expect(css).toContain("minmax(0, 2.2fr)");
    expect(css).toMatch(/\.home-ledger \.home-preview, \.home-bulk-pane \{ display: none; \}/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
    expect(css).not.toMatch(/transition: all/);
  });
});

describe("Home fits the window, as seen live (KAL-907 follow-up)", () => {
  const css = readFileSync("src/styles/home.css", "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(`${selector} {`);
    expect(at, selector).toBeGreaterThan(-1);
    return css.slice(at, css.indexOf("}", at));
  };

  it("fills the desk, so the cards scroll inside and the rail's foot stays in view", () => {
    expect(rule(".is-landing .landing-page.home-shell")).toContain("height: 100%");
  });

  it("floats the ⋯ only in a list row, so it never sits on the Preview's Open button", () => {
    expect(css).not.toMatch(/#app \.home-row-more \{\s*position: absolute/);
    expect(rule("#app .home-row > .home-row-more")).toContain("position: absolute");
  });

  it("lines the Typicals headings up with their rows", () => {
    const head = rule(".home-cols.is-typicals").match(/grid-template-columns: ([^;]+);/)?.[1];
    const row = rule("#app .home-row-main.is-typicals").match(/grid-template-columns: ([^;]+);/)?.[1];
    expect(head).toBe(row);
  });
});
