import { readFileSync } from "node:fs";
import { projectsHtml } from "../src/shell/home-project-page.ts";
import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml, renderLandingResultsHtml, type LandingPlot } from "../src/sheet/chrome-ui.ts";
import { archivePageHtml, bulkPaneHtml, docMenuHtml, docRowHtml, homeEmptyStateHtml, phoneMetaText, splitNameMiddle } from "../src/shell/home-docs.ts";
import { accountInitials, accountMenuHtml, accountName, homeNavHtml, orderedHomeProjects, projectDropListHtml, sectionSwitchHtml, setAccountMenu, setSectionMenu, tierLabel } from "../src/shell/home.ts";
import { setProjectTeam, teamHtml } from "../src/shell/home-docs.ts";
import { bulkBarHtml } from "../src/shell/home-ledger.ts";
import { fullSwipeThreshold, phoneShowLabel, settleSwipe, showMenuHtml, springAt, swipeOffset, SWIPE_ACTION_WIDTH } from "../src/shell/home-phone.ts";
import { SUITE_ICONS } from "../src/shell/suite-icons.ts";

/**
 * KAL-907 round 5: Plot's Home made the same as Survey's, the standard
 * (audit-visual P1-P64, audit-interaction P1-P24, audit-phone-features
 * P1-P18, decisions 1-16, and the "Survey values after round 5" list).
 */

const css = readFileSync("src/styles/home.css", "utf8");
const tokens = readFileSync("src/styles/tokens.css", "utf8");
const main = readFileSync("src/main.ts", "utf8");
const indexHtml = readFileSync("index.html", "utf8");

const plot = (over: Partial<LandingPlot> = {}): LandingPlot => ({
  path: "/jobs/a/Level 1 Fire Alarm Plan.plot",
  name: "Level 1 Fire Alarm Plan",
  jobFolder: "a",
  projectLabel: "Tower",
  modifiedAt: "2026-12-10T15:00:00.000Z",
  createdAt: "2026-12-01T15:00:00.000Z",
  bytes: 3100,
  labels: ["Fire", "Level 1", "Draft", "Extra"],
  ...over,
} as LandingPlot);

describe("Survey's icon set and values (decisions 4, 6, 7, 8)", () => {
  it("draws Survey's glyphs at a 1.5 stroke, the vertical ⋮, a list glyph of its own and the neutral cloud", () => {
    expect(SUITE_ICONS.sMore.body).toContain("circle");
    expect(SUITE_ICONS.sListView.body).toContain("M4 6H4.01M4 12H4.01M4 18H4.01M9 6H20M9 12H20M9 18H20");
    expect(SUITE_ICONS.sListView.body).not.toEqual(SUITE_ICONS.sListChecks.body);
    expect(SUITE_ICONS.sCloud.body).toContain("M7 18.5H17.5C19.9853 18.5 22 16.4853 22 14");
    expect(SUITE_ICONS.sSearch.body).toContain('stroke-width="1.5"');
  });

  it("keeps Survey's round-5 numbers: tick corner token, 32.4px column head, Geist Mono key hint", () => {
    expect(tokens).toContain("--radius-check: 3px;");
    expect(css).toContain("border-radius: var(--radius-check, 3px);");
    expect(css).toContain("--home-cols-h: calc(16px + 1.4 * 11px + 1px);");
    expect(css).not.toContain("JetBrains Mono");
  });
});

describe("account menu (decision 9)", () => {
  it("names the person, never the email on two lines, and carries Survey's rows and footer", () => {
    expect(accountName({ email: "isaiah.calvo@example.com" } as never)).toBe("isaiah.calvo");
    expect(accountName({ email: "a@b.co", name: "a@b.co" } as never)).toBe("a");
    expect(accountInitials("Isaiah Calvo")).toBe("IC");
    // A bracket is not a letter.
    expect(accountInitials("QA Test (agents)")).toBe("QA");
    expect(accountInitials("QA (agents)")).toBe("QA");
    expect(tierLabel(null)).toBeTruthy();
    const html = accountMenuHtml({ email: "a@b.co", name: "Ada Byron" } as never, "abc1234");
    for (const words of ["Settings / Account", "Connected services", "Keyboard shortcuts", "Help &amp; support", "Sign out", "Plot 0.1.0", "Build abc1234"]) expect(html).toContain(words);
    setAccountMenu(true, true);
    expect(accountMenuHtml({ email: "a@b.co" } as never, "x")).toContain("Sign out of Plot?");
    setAccountMenu(false, false);
  });

  it("opens from the chip, as a menu button, and the old details element is gone", () => {
    const nav = homeNavHtml("documents", { email: "a@b.co" } as never);
    expect(nav).toContain('data-home-profile-chip aria-haspopup="menu" aria-expanded="false"');
    expect(nav).not.toContain("<details");
  });
});

describe("row menu, bulk bar, archive (decisions 5, 15)", () => {
  it("has Survey's items in Survey's order, Delete last in red after a line", () => {
    const html = docMenuHtml(plot(), { canDelete: true, suite: { sharedIn: () => "" } as never });
    const order = ["Details", "Rename", "Duplicate", "Edit labels…", "Export PDF", "Send to Survey", "Send to Walkthru", "Invite people or copy link…", "Move to project…", "Copy to project…", "Delete"];
    let at = -1;
    for (const words of order) {
      const next = html.indexOf(`<span>${words}</span>`);
      expect(next, words).toBeGreaterThan(at);
      at = next;
    }
    expect(html).toContain('class="home-menu-sep"');
  });

  it("puts All / None, Duplicate, Move, Copy, Share, Delete and More in the bulk bar", () => {
    const html = bulkBarHtml({ count: 1, total: 3, canArchive: true, canShare: true });
    const keys = ["data-home-select-all", "data-home-bulk-duplicate", "data-home-bulk-move", "data-home-bulk-copy", "data-home-bulk-share", "data-home-bulk-archive", "data-home-bulk-more"];
    let at = -1;
    for (const key of keys) {
      const next = html.indexOf(key);
      expect(next, key).toBeGreaterThan(at);
      at = next;
    }
  });

  it("shows the N selected pane and middle-cut names", () => {
    expect(bulkPaneHtml([plot(), plot({ path: "/b.plot", name: "B" })], { canDelete: true, canShare: false })).toContain("2 documents selected");
    const parts = splitNameMiddle("Level 1 Fire Alarm Plan - Sheet E-101 revision 4");
    expect(parts.tail.length).toBeGreaterThan(0);
  });

  it("lays Archive on the ledger with search, Select, Restore and Delete forever", () => {
    const html = archivePageHtml([plot()], { query: "", sort: "archived", dir: "desc", selectMode: true, selected: new Set([plot().path]), archivedAt: {} } as never);
    expect(html).toContain("Archived");
    const desk = renderLandingDeskHtml({ destination: "archive", plots: [plot()], archive: { query: "", sort: "archived", dir: "desc", selectMode: false, selected: new Set(), archivedAt: {} } as never });
    expect(desk).toContain("data-home-archive-search");
    expect(desk).toContain('placeholder="Search archive"');
  });

  it("asks in the app, never the browser, and toasts at the foot", () => {
    expect(main).not.toMatch(/window\.confirm\(/);
    expect(main).toContain("homeConfirm(");
    expect(main).toContain("showHomeToast(");
  });
});

describe("empty states and search words (P31, S8)", () => {
  it("draws Survey's empty state and placeholders", () => {
    expect(homeEmptyStateHtml({ glyph: "sDoc", line: "No documents yet" })).toContain("No documents yet");
    expect(renderLandingDeskHtml({ destination: "projects", projects: [] })).toContain('placeholder="Search projects"');
    expect(renderLandingDeskHtml({ destination: "documents", plots: [plot()] })).toContain('placeholder="Search documents"');
  });
});

describe("phone (decision 13)", () => {
  it("sets the viewport to cover the notch", () => {
    expect(indexHtml).toContain("viewport-fit=cover");
  });

  it("puts Survey's ☰ title switch in the head, listing the other places", () => {
    setSectionMenu(false);
    const html = sectionSwitchHtml("documents");
    expect(html).toContain('data-home-section-btn aria-haspopup="menu" aria-expanded="false"');
    expect(html).toContain('data-home-view="projects"');
    expect(html).toContain('data-home-view="templates"');
    expect(html).not.toContain('data-home-view="documents"');
    expect(renderLandingDeskHtml({ destination: "documents", plots: [plot()] })).toContain("data-home-section");
    expect(css).toMatch(/\.home-section-menu > button \{[^}]*height: 44px;/);
  });

  it("keeps the head to Survey's two 28px rows with the avatar in the fourth column and no bottom bar", () => {
    expect(css).toContain("grid-template-columns: minmax(0, auto) 1fr auto 28px;");
    expect(css).toContain(".home-brand, .home-shell .home-nav, .home-profile-who, .home-desktop-archive, .home-desktop-only { display: none; }");
    expect(css).not.toContain("box-shadow: inset 0 2px var(--accent)");
  });

  it("draws each document as Survey's line in one panel: 22px lead, 52px page, 64px tall, meta and up to three chips", () => {
    const html = docRowHtml(plot(), { picked: false, canDelete: true, look: { keys: [], density: "medium", selectMode: false, checked: false, phoneMeta: phoneMetaText(plot(), "saved") } });
    expect(html).toContain("home-phone-meta");
    expect(html).toContain("Tower · ");
    expect(html).toContain("3.1 KB");
    expect((html.match(/home-phone-chips[\s\S]*?<\/span><\/span>/)?.[0].match(/home-label-chip/g) ?? []).length).toBe(3);
    expect(css).toContain("grid-template-columns: 22px minmax(0, 1fr) 52px;");
    expect(css).toContain("min-height: 64px;");
    expect(phoneMetaText(plot({ openedAt: new Date().toISOString() }), "opened")).toContain("Opened ");
  });

  it("names the filter that is on in the Show / Sort button, else the sort", () => {
    const base = { view: "all", views: [["all", "All files"], ["shared-by-me", "Shared by me"]] as const, pickedLabel: null, projects: [{ key: "p", name: "Tower" }], pickedProjects: [] as string[], edited: "any", editedChoices: [["any", "Any time"], ["7d", "Last 7 days"]] as const, sorts: [["saved", "Last edited"]] as const, sort: "saved" };
    expect(phoneShowLabel(base)).toEqual({ text: "Last edited", filtered: false });
    expect(phoneShowLabel({ ...base, pickedProjects: ["p"] }).text).toBe("Tower");
    expect(phoneShowLabel({ ...base, edited: "7d" }).text).toBe("Last 7 days");
    expect(phoneShowLabel({ ...base, pickedLabel: "Fire" })).toEqual({ text: "Fire", filtered: true });
  });

  it("lists Show, Project, Edited, Sort, list sizes and Export list in the Show / Sort menu", () => {
    const html = showMenuHtml({
      view: "all", views: [["all", "All files"]], viewCounts: { all: 4 }, labels: [{ label: "Fire", count: 2 }], pickedLabel: null,
      projects: [{ key: "p", name: "Tower" }], pickedProjects: ["p"], edited: "any", editedChoices: [["any", "Any time"], ["today", "Today"]],
      sorts: [["name", "File"], ["saved", "Last edited"]], sort: "saved", dir: "desc", densities: [["compact", "Compact list"]], density: "compact", canExport: true, hasDocs: true,
    });
    const order = [">Show<", ">Project<", ">Edited<", ">Sort<", "Compact list", "Export list (CSV)"];
    let at = -1;
    for (const words of order) {
      const next = html.indexOf(words);
      expect(next, words).toBeGreaterThan(at);
      at = next;
    }
    expect(html).toContain('role="menuitemcheckbox" aria-checked="true"');
    expect(html).toContain("↓");
    expect(css).toMatch(/\.home-show-item \{[^}]*min-height: 44px;/);
    expect(css).toMatch(/\.home-show-menu \{[^}]*width: 176px;/);
  });

  it("opens a Details sheet from the row menu, with Open file, Share and Download", () => {
    expect(docMenuHtml(plot(), { canDelete: false })).toContain("data-home-details=");
    expect(main).toContain("openHomeDetails(");
    expect(css).toContain("max-height: min(82dvh, 680px);");
    expect(css).toContain("height: min(32dvh, 250px);");
  });

  it("slides a row with Survey's numbers: 76px blocks, 56% of the row runs it, no-bounce springs", () => {
    expect(SWIPE_ACTION_WIDTH).toBe(76);
    expect(fullSwipeThreshold(400)).toBeCloseTo(224);
    expect(swipeOffset(-50, { leading: true, trailing: false }, 300)).toBe(0);
    expect(swipeOffset(50, { leading: true, trailing: false }, 300)).toBe(50);
    expect(settleSwipe({ offset: 60, velocity: 0, rowWidth: 300, armed: false })).toBe("open");
    expect(settleSwipe({ offset: 20, velocity: 0, rowWidth: 300, armed: false })).toBe("close");
    expect(settleSwipe({ offset: 250, velocity: 0, rowWidth: 300, armed: true })).toBe("full");
    expect(Math.abs(springAt({ from: 0, to: 76, duration: 0.26, t: 2 }).value - 76)).toBeLessThan(0.01);
    expect(main).toContain('via(row, "[data-suite-share]", "share", "Share", "sShare")');
    expect(main).toContain('via(row, "[data-delete-plot]", "delete", "Delete", "sTrash", true)');
  });

  it("gives the phone's Back to the top layer: menus, Select mode, a sheet, a drilled project", () => {
    for (const hook of ["unbackSelect = pushBackLayer(", "unbackShow = pushBackLayer(", "unbackSection = pushBackLayer(", "unbackDrill = pushBackLayer("]) expect(main).toContain(hook);
  });

  it("drills into a project with Back on a phone", () => {
    const html = renderLandingDeskHtml({ destination: "projects", projects: [{ id: "local:1", name: "Tower", count: 1 } as never], selectedProject: { id: "local:1", name: "Tower", count: 1 } as never, plots: [plot()] });
    expect(html).toContain("home-panes is-drilled");
    expect(html).toContain("data-home-project-back");
    expect(css).toContain(".home-panes.is-drilled > .home-list-card { display: none; }");
  });

  it("makes phone fields 16px so iOS never zooms", () => {
    expect(css).toMatch(/textarea, select\) \{ font-size: 16px; \}/);
  });

  it("keeps the list results usable with the phone line", () => {
    const html = renderLandingResultsHtml([plot()], { sort: "saved", query: "" });
    expect(html).toContain("home-phone-line");
  });
});

describe("projects and the Preview's team (P19, P56, P60)", () => {
  const local = { id: "local:0f8fad5b-d9cb-469f-a165-70867728950e", name: "Tower", count: 2 };
  const shared = { id: "7c9e6679-7425-40de-944b-e07fc1f90ae7", name: "School", count: 1 };

  it("draws Survey's project row: a grip, the name over its line and a ⋮ menu", () => {
    const html = projectsHtml([local, shared], null, "", [{ id: shared.id, name: "School", role: "editor" }]);
    expect(html).toContain(`data-home-project-grip="${local.id}"`);
    expect(html).toContain(`data-project-do="rename" data-project="${local.id}"`);
    expect(html).toContain(`data-project-do="delete" data-project="${local.id}"`);
    expect(html).toContain(`data-project-do="team" data-project="${shared.id}"`);
    // KAL-1001: a person in a shared project may rename it, as in Survey; only its owner deletes it.
    expect(html).toContain(`data-project-do="rename" data-project="${shared.id}"`);
    expect(html).not.toContain(`data-project-do="delete" data-project="${shared.id}"`);
  });

  it("keeps the order he dragged the projects into", () => {
    expect(orderedHomeProjects([local, shared], [shared.id]).map((each) => each.id)).toEqual([shared.id, local.id]);
    expect(main).toContain("writeProjectOrder(ids);");
  });

  it("shows a dragged document the projects it can move to, and moves it on a drop", () => {
    const html = projectDropListHtml([local, shared]);
    expect(html).toContain(`data-home-drop-project="${local.id}"`);
    // Every project a file can go in, a Kal Voe one too (KAL-1001 A42).
    expect(html).toContain(`data-home-drop-project="${shared.id}"`);
    expect(main).toContain("dropOnProject(now.paths, project)");
  });

  it("asks for a new project's name in the app's own dialog", () => {
    expect(readFileSync("src/shell/home-create-project.ts", "utf8")).toMatch(/openHomeDialog\(\{[^]*?title: "Create project"/);
  });

  it("lists the Team in the Preview of a file in a Kal Voe project, owner first, (you) after yours", () => {
    setProjectTeam(shared.id, [
      { name: "Sam Lee", role: "editor", you: true, fill: "#91d1d5", initials: "SL" },
      { name: "Ada Byron", role: "owner", you: false, fill: "#ebb3ba", initials: "AB" },
    ]);
    const html = teamHtml(shared.id);
    expect(html.indexOf("Ada Byron")).toBeLessThan(html.indexOf("Sam Lee (you)"));
    expect(html).toContain('<span class="home-team-role">Owner</span>');
    expect(html).toContain(">Team</h3>");
  });
});

describe("Templates on a phone (P10)", () => {
  it("drills from the list to a picked template's Preview, with Back", () => {
    expect(readFileSync("src/shell/job-templates.ts", "utf8")).toContain("data-home-template-back");
    expect(main).toContain("homePickedTemplate()");
    expect(css).toContain(".home-panes[data-home-templates]:not(.is-drilled) > .home-side-preview { display: none; }");
  });
});

describe("Home in Light (owner 2026-12-17: the Appearance choice stays, the same in all three apps)", () => {
  it("takes every colour from Plot's theme tokens: no dark value is baked into Home's styles", () => {
    const colours = [...css.matchAll(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g)].map((match) => match[0]);
    expect(colours).toEqual([]);
    const settingsCss = readFileSync("src/styles/settings.css", "utf8");
    expect(settingsCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
    // The avatar's initials ink sits on the person's own pastel colour, so its token is one value in both modes.
    expect(css).toMatch(/\.home-avatar \{[^}]*color: var\(--ink-on-person\);/);
    expect(tokens.match(/--ink-on-person: #1c1f26;/g)).toHaveLength(1);
    for (const token of ["--shadow-menu", "--shadow-sheet", "--shadow-card", "--shadow-lift", "--content-doc"]) {
      expect(tokens.split("color-scheme: dark;")[0]).toContain(`${token}:`);
      expect(tokens.split("color-scheme: dark;")[1]).toContain(`${token}:`);
    }
    // Scrims are the theme's overlay: Survey's light scrim in Light, rgba(10,10,11,.6) in Dark.
    expect(css).not.toContain("rgba(10, 10, 11");
    expect((css + settingsCss).match(/var\(--overlay\)/g)!.length).toBeGreaterThanOrEqual(3);
  });

  it("hovers a control on the ground with the ground's own step, so it shows in Light too", () => {
    // Each names its own press, darker than the hover: Light's press is the hover's grey (KAL-1001).
    expect(css).toContain(".home-dialog-btn:hover { background: var(--hover-ground); --press-fill: var(--pressed-ground); }");
    // Settings' list lies on the panel, and its X on the ground (the suite's own file, KAL-1088).
    const settings = readFileSync("src/vendor/survey-feel/home/settingsWindow.css", "utf8");
    expect(settings).toContain(".kvset-item:hover { background: var(--kv-raised); }");
    expect(settings).toContain(".kvset-icon-btn:hover { background: var(--kv-ground-hover); color: var(--kv-text); }");
    const own = readFileSync("src/styles/settings.css", "utf8");
    expect(own).toContain(".kvset .kvset-icon-btn { --press-fill: var(--kv-ground-pressed); }");
    expect(own).toMatch(/\.kvset :is\([^)]*\.kvset-item[^{]*\{ --press-fill: var\(--kv-pressed-2\); \}/);
    // A red button's hover is a different red in both modes.
    expect(css).toContain(".home-dialog-btn.is-danger:hover { border-color: var(--danger-fill-hover); background: var(--danger-fill-hover); }");
  });

  it("paints the skeleton Home in the light greys when Light is saved", () => {
    const boot = readFileSync("public/boot-frame.css", "utf8");
    for (const part of ["boot-frame", "boot-tabs", "boot-tab", "boot-frame-side", "boot-frame-card", "boot-row", "boot-thumb"]) {
      expect(boot).toContain(`html[data-theme="light"] .${part}`);
    }
  });
});
