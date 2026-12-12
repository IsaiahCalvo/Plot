import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { homeBlocksHtml, matchingHomeProjects, projectsHtml, templateTabsHtml } from "../src/shell/home.ts";
import { homeTemplatesHtml } from "../src/shell/job-templates.ts";
import { homeListSkeletonHtml } from "../src/shell/skeleton.ts";

/**
 * KAL-907, Plot's Projects and Templates tabs sized and laid out as Survey's
 * (ProjectsFolderTree.jsx, TemplatesEditor.jsx, hub.css): the page head stays
 * "Projects" with its count and a projects search, the picked project's name
 * and buttons sit in the detail card's own 64px head, each list card has a
 * 49px head row and Survey's 50px edge-to-edge rows, and the Templates
 * switcher sits in the page head so the cards start where they do on the
 * other tabs.
 */

const plots: LandingPlot[] = [
  { name: "Security.plt", path: "Adelphi/Security.plt", jobFolder: "Adelphi", projectLabel: "Local drawings", modifiedAt: "2026-12-01T10:00:00Z" },
];
const long = "KAL-907 layout check (safe to delete) with a much longer name than the column";
const projects = [
  { id: "local-drawings", name: "Local drawings", count: 2, modifiedAt: "2026-12-05T10:00:00Z" },
  { id: "p2", name: long, count: 0 },
];
const picked = { id: "local-drawings", name: "Local drawings" };

const css = readFileSync("src/styles/home.css", "utf8");
const rule = (selector: string): string => {
  let at = css.indexOf(`\n${selector} {`);
  while (at > -1 && css.slice(0, at).trimEnd().endsWith(",")) at = css.indexOf(`\n${selector} {`, at + 1);
  expect(at, selector).toBeGreaterThan(-1);
  return css.slice(at, css.indexOf("}", at));
};
const prop = (selector: string, name: string): string | undefined =>
  rule(selector).match(new RegExp(`(?:^|[\\s;{])${name}: ([^;]+);`))?.[1];
const headOf = (html: string): string => html.slice(html.indexOf('<header class="home-head">'), html.indexOf("</header>"));
const detailOf = (html: string): string => html.slice(html.indexOf("home-project-detail"));
const detailHeadOf = (html: string): string => {
  const at = html.indexOf('<div class="home-detail-head">');
  return html.slice(at, html.indexOf('<div class="home-detail-body">', at));
};

describe("Projects: the page head is Survey's and never changes on a pick", () => {
  const none = renderLandingDeskHtml({ destination: "projects", projects });
  const one = renderLandingDeskHtml({ destination: "projects", projects, selectedProject: picked, plots });

  it("holds only a Search projects box, sized as the Documents one", () => {
    const head = headOf(none);
    expect(head).toContain('class="p-search home-search"');
    expect(head).toMatch(/data-home-project-search[^>]*placeholder="Search projects"/);
    expect(head).not.toContain("data-landing-search");
    expect(head).not.toContain("data-empty-open");
    expect(head).not.toContain("data-empty-create");
    expect(head).not.toContain("data-home-access");
    expect(headOf(one)).toBe(head);
    // The Documents head keeps its own search, Open… and New / Import.
    const docs = headOf(renderLandingDeskHtml({ plots }));
    expect(docs).toContain("data-landing-search");
    expect(docs).toContain("data-empty-open");
    expect(docs).toContain("data-empty-create");
    expect(prop(".home-search", "width")).toBe("240px");
  });

  it("keeps the picked project's document search in its card head, not the page head", () => {
    expect(detailHeadOf(one)).toMatch(/home-detail-search[^]*data-landing-search[^>]*placeholder="Search documents"/);
    expect(detailHeadOf(none)).not.toContain("data-landing-search");
    expect(prop(".home-detail-actions .home-detail-search", "width")).toBe("200px");
  });

  it("keeps the title Projects and the project count; no crumb", () => {
    expect(headOf(one)).toContain(">Projects</h1>");
    expect(headOf(one)).toContain(">2 projects<");
    expect(one).not.toContain("Breadcrumb");
  });

  it("filters the list by name and says when nothing matches", () => {
    expect(matchingHomeProjects(projects, "layout").map((project) => project.id)).toEqual(["p2"]);
    expect(matchingHomeProjects(projects, "kal-907").map((project) => project.id)).toEqual(["p2"]);
    expect(matchingHomeProjects(projects, "").length).toBe(2);
    expect(projectsHtml(projects, null, "local")).toContain('data-home-project="local-drawings"');
    expect(projectsHtml(projects, null, "local")).not.toContain('data-home-project="p2"');
    expect(projectsHtml(projects, null, "zzz")).toContain("No projects match your search.");
    const searched = renderLandingDeskHtml({ destination: "projects", projects, projectQuery: "local" });
    expect(headOf(searched)).toContain('value="local"');
    expect(searched).not.toContain('data-home-project="p2"');
    // The list redraws on its own, so the field keeps the cursor.
    expect(searched).toContain('<div class="home-list-body" data-home-project-list>');
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toContain('querySelector<HTMLInputElement>("[data-home-project-search]")');
    expect(main).toContain("landingView.projectQuery");
    // Create clears that search so the new name is in the list, not only the detail card.
    const create = main.slice(main.indexOf("function openNewHomeProject"), main.indexOf("function openHomeImport"));
    expect(create).toContain('landingView.projectQuery = ""');
  });
});

describe("Projects: the detail card's own head", () => {
  it("shows the picked project's name with New / Import, Open… and Share / Members on the right", () => {
    const html = renderLandingDeskHtml({ destination: "projects", projects, selectedProject: picked, plots });
    const head = detailHeadOf(detailOf(html));
    expect(head).toContain('<h2 class="home-detail-title">Local drawings</h2>');
    expect(head).toMatch(/<div class="home-detail-actions">[^]*data-empty-create[^]*data-empty-open[^]*data-home-access="local-drawings"/);
    expect(html.match(/data-empty-create/g)).toHaveLength(1);
  });

  it("keeps the same head, empty title, when none is picked, with Pick a project under it", () => {
    const html = renderLandingDeskHtml({ destination: "projects", projects });
    const detail = detailOf(html);
    expect(detailHeadOf(detail)).toContain('<span class="home-detail-title"></span>');
    expect(detailHeadOf(detail)).toContain("data-empty-create");
    expect(detailHeadOf(detail)).not.toContain("data-home-access");
    expect(detail.indexOf("Pick a project to see its documents.")).toBeGreaterThan(detail.indexOf('<div class="home-detail-body">'));
  });

  it("drops New / Import for a project you can only view, as before", () => {
    const html = renderLandingDeskHtml({ destination: "projects", projects, selectedProject: picked, projectReadOnly: true });
    expect(detailHeadOf(detailOf(html))).not.toContain("data-empty-create");
    expect(detailHeadOf(detailOf(html))).toContain("data-empty-open");
  });

  it("sizes it as Survey's .projects-open-head: 64px, 14/18 in, a hairline under, the name 22/700, buttons 8px apart", () => {
    expect(prop(".home-detail-head", "min-height")).toBe("64px");
    expect(prop(".home-detail-head", "padding")).toBe("14px 18px");
    expect(prop(".home-detail-head", "border-bottom")).toBe("var(--bd-hairline)");
    expect(prop(".home-detail-head", "box-sizing")).toBe("border-box");
    expect(prop(".home-detail-title", "font-size")).toBe("22px");
    expect(prop(".home-detail-title", "font-weight")).toBe("700");
    expect(prop(".home-detail-title", "letter-spacing")).toBe("-0.015em");
    expect(prop(".home-detail-title", "text-overflow")).toBe("ellipsis");
    expect(prop(".home-detail-actions", "gap")).toBe("8px");
    expect(prop(".home-detail-body", "overflow")).toBe("auto");
    expect(prop(".home-project-detail", "overflow")).toBe("hidden");
  });
});

describe("list cards: Survey's head row and 50px edge-to-edge rows", () => {
  it("puts New project, New template and a library's Groups in the same head row", () => {
    const projectsPage = renderLandingDeskHtml({ destination: "projects", projects });
    expect(projectsPage).toMatch(/home-list-card[^>]*><div class="home-list-head"><button type="button" class="p-btn is-primary" data-home-new-project>/);
    expect(homeTemplatesHtml()).toMatch(/home-list-card[^>]*><div class="home-list-head"><button type="button" class="p-btn is-primary" data-home-new-template>/);
    expect(homeBlocksHtml({ picked: null, category: "" })).toContain('<div class="home-list-head"><span class="home-section-label">Groups</span></div>');
    expect(css).not.toContain("home-list-new");
  });

  it("sizes the head row 49px with Survey's 12/14/8 and a hairline", () => {
    expect(prop(".home-list-head", "min-height")).toBe("49px");
    expect(prop(".home-list-head", "padding")).toBe("12px 14px 8px");
    expect(prop(".home-list-head", "border-bottom")).toBe("var(--bd-hairline)");
    expect(prop(".home-list-body", "overflow")).toBe("auto");
  });

  it("draws rows full width, 50px and a hairline, 16px in, the name 13/600 ellipsized", () => {
    const row = "#app .home-list-row,\n.home-list-ghost";
    expect(prop(row, "height")).toBe("51px");
    expect(prop(row, "box-sizing")).toBe("border-box");
    expect(prop(row, "padding")).toBe("0 16px");
    expect(prop(row, "border-radius")).toBe("0");
    expect(prop(row, "border-bottom")).toBe("var(--bd-hairline)");
    expect(prop(row, "grid-template-columns")).toBe("28px minmax(0, 1fr) auto");
    expect(prop(".home-list", "padding")).toBe("0");
    expect(prop(".home-list", "gap")).toBe("0");
    expect(prop(".home-list-name", "font-size")).toBe("13px");
    expect(prop(".home-list-name", "font-weight")).toBe("600");
    expect(prop(".home-list-name", "text-overflow")).toBe("ellipsis");
    expect(prop(".home-list-name", "white-space")).toBe("nowrap");
    expect(prop(".home-list-meta", "margin-top")).toBe("3px");
    expect(prop(".home-list-meta", "font-size") ?? prop(".home-list-meta,\n.home-list-count", "font-size")).toBe("11px");
    // The long name stays in its row: the text column can shrink below its words.
    expect(prop(".home-list-text", "min-width")).toBe("0");
    expect(projectsHtml(projects)).toContain(`<span class="home-list-name">${long}</span>`);
  });

  it("fills the picked row edge to edge with the neutral selected fill", () => {
    expect(prop('#app .home-list-row[aria-current="true"]', "background")).toBe("var(--fill-2)");
  });
});

describe("Templates: the switcher sits in the head, so the cards start where they do on every tab", () => {
  it("draws the tabs inside the head's controls, before the search, and nothing between the head and the cards", () => {
    for (const destination of ["templates", "blocks", "typicals"] as const) {
      const html = renderLandingDeskHtml({ destination });
      const head = headOf(html);
      expect(head, destination).toContain('role="tablist" aria-label="Templates"');
      expect(head.indexOf('role="tablist"'), destination).toBeLessThan(head.indexOf('class="p-search home-search"'));
      const between = html.slice(html.indexOf("</header>") + "</header>".length, html.indexOf('<div class="home-page"'));
      expect(between, destination).not.toContain("home-tabs");
    }
    expect(templateTabsHtml("templates")).toContain('data-home-view="templates" aria-selected="true"');
  });

  it("sizes it as a 28px segmented control with no outer margin", () => {
    expect(prop(".home-tabs", "height")).toBe("28px");
    expect(prop(".home-tabs", "margin")).toBe("0");
    expect(prop(".home-tabs", "box-sizing")).toBe("border-box");
    expect(prop("#app .home-tab", "height")).toBe("22px");
  });
});

describe("loading holds the loaded geometry", () => {
  it("draws list ghosts in the real row's frame: the 28px icon column and a two-line text block", () => {
    const ghosts = homeListSkeletonHtml(3);
    expect(ghosts.match(/<li class="home-list-ghost" aria-hidden="true"><span class="home-list-ic">/g)).toHaveLength(3);
    expect(ghosts).toContain('<span class="home-list-text">');
    expect(rule("#app .home-list-row,\n.home-list-ghost")).toContain("height: 51px;");
  });

  it("keeps the list head and the detail head while Projects loads", () => {
    const html = renderLandingDeskHtml({ destination: "projects", loading: true });
    expect(html).toContain('<div class="home-list-head">');
    expect(html).toContain("home-list-ghost");
    expect(html).toContain('<div class="home-detail-head">');
    expect(headOf(html)).toContain("data-home-project-search");
    expect(headOf(html)).not.toMatch(/data-home-project-search[^>]*disabled/);
  });

  it("keeps the template list's head while its rows load", () => {
    const html = homeTemplatesHtml();
    expect(html).toContain('data-skeleton="true"');
    expect(html.indexOf('<div class="home-list-head">')).toBeLessThan(html.indexOf('data-skeleton="true"'));
  });
});

describe("phones", () => {
  const phone = css.slice(css.indexOf("@media (max-width: 767px)"));
  it("still stacks the panes and lets the head's controls wrap, the search on its own line", () => {
    expect(phone).toMatch(/\.home-panes, \.home-panes\.is-three \{ grid-template-columns: minmax\(0, 1fr\); height: auto; \}/);
    expect(phone).toMatch(/\.home-head-actions \{ width: 100%; justify-content: flex-start; \}/);
    expect(phone).toMatch(/\.home-search \{ flex: 1 1 100%; width: auto; \}/);
    expect(phone).toMatch(/\.home-detail-head \{[^}]*padding: 12px;/);
  });
});
