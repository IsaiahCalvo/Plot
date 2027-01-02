import { accountMenuHtml } from "../src/shell/home.ts";
import { describe, expect, it, vi } from "vitest";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { homeNavHtml, homeTitle, templateTabsHtml } from "../src/shell/home.ts";
import { homeTemplatesHtml } from "../src/shell/job-templates.ts";

/** KAL-917: the three apps' Home pages match Survey's (Isaiah, 2026-12-08). */

describe("Plot Home matches Survey's", () => {
  it("has no Survey / Walkthru / Plot tabs", () => {
    const nav = homeNavHtml("documents", { email: "pat@example.com", online: true });
    expect(nav).not.toContain("home-switcher");
    expect(nav).not.toMatch(/>Survey<|>Walkthru<|aria-label="Switch app"/);
  });

  it("says Offline only once it knows, not while the account is still being read (KAL-999)", () => {
    const account = { email: "pat@example.com", online: false };
    expect(homeNavHtml("documents", { ...account, problem: "" })).toContain("<small>Up to date");
    expect(homeNavHtml("documents", { ...account, problem: "Offline. Shared jobs send when Plot is back online." })).toContain("<small>Offline");
  });

  it("opens Survey's account menu: picture, name and email on top, then one row per place with its icon", () => {
    // Round 5: Survey's ProfileMenu: the name is the email's part before the @ as typed, then its rows and footer.
    const menu = accountMenuHtml({ email: "pat.lee@example.com", online: true }, "abc1234");
    expect(menu).toContain('role="menu"');
    expect(menu).toMatch(/home-menu-head[^]*?home-avatar is-large[^]*?pat\.lee<[^]*?pat\.lee@example\.com/);
    const rows = [...menu.matchAll(/class="home-menu-row[^"]*"[^>]*>[^]*?<span>([^<]+)<\/span>/g)].map((m) => m[1]);
    expect(rows).toEqual(["Archive", "Settings / Account", "Connected services", "Keyboard shortcuts", "Help &amp; support", "Sign out"]);
    expect(menu).toMatch(/home-menu-row is-danger" data-home-signout/);
    expect(menu).toContain("<span>Plot 0.1.0</span><span>Build abc1234</span>");
  });

  it("offers the desktop app in a Mac or Windows browser, and nowhere else (KAL-993)", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
    const offered = (userAgent: string, maxTouchPoints = 0) => {
      vi.stubGlobal("navigator", { userAgent, maxTouchPoints });
      return accountMenuHtml({ email: "pat@example.com", online: true }, "abc1234").includes("Get the desktop app");
    };
    try {
      expect(offered(mac)).toBe(true);
      expect(offered("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 10)).toBe(true);
      expect(offered(mac, 5), "an iPad").toBe(false);
      expect(offered("Mozilla/5.0 (Linux; Android 16)", 5)).toBe(false);
      vi.stubGlobal("kalvoeDesktop", { platform: "darwin" });
      expect(offered(mac), "the desktop app itself").toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("keeps Blocks and Typicals as tabs under Templates, with Templates lit in the rail", () => {
    for (const view of ["blocks", "typicals"] as const) {
      const nav = homeNavHtml(view);
      expect(nav).toContain('data-home-view="templates" aria-current="page"');
      expect(homeTitle(view)).toBe("Templates");
    }
    const tabs = templateTabsHtml("blocks");
    expect([...tabs.matchAll(/data-home-view="([a-z]+)"/g)].map((m) => m[1])).toEqual(["templates", "blocks", "typicals"]);
    expect(tabs).toContain('data-home-view="blocks" aria-selected="true"');
    expect(renderLandingDeskHtml({ destination: "typicals" })).toContain('role="tablist" aria-label="Templates"');
    expect(renderLandingDeskHtml({ destination: "documents" })).not.toContain('aria-label="Templates"');
  });

  it("shows New project at the top of the project list, and New template at the top of the template list", () => {
    const projects = renderLandingDeskHtml({ destination: "projects", projects: [] });
    expect(projects).toMatch(/home-list-card[^]*?data-home-new-project[^]*?New project/);
    expect(projects).toContain("No projects yet");
    expect(homeTemplatesHtml()).toMatch(/home-list-card[^]*?data-home-new-template[^]*?New template/);
  });
});

describe("Home's project list draws at once", () => {
  it("keeps the last list per account, in the shape the reader takes back", async () => {
    const source = (await import("node:fs")).readFileSync(new URL("../src/suite/suite-account.ts", import.meta.url), "utf8");
    expect(source).toContain('const KEPT_PROJECTS = "plot.suite.projects.v1:"');
    expect(source).toMatch(/set\(\{ ready: true, userId: id, email, projects: keptProjects\(id\)/);
    expect(source).toMatch(/keepProjects\(state\.userId, fresh\)/);
    expect(source).toContain("({ project_id: project.id, name: project.name, role: project.role })");
    const { readSuiteProject } = await import("../src/suite/suite-jobs.ts");
    expect(readSuiteProject({ project_id: "p1", name: "Annex", role: "editor" })).toEqual({ id: "p1", name: "Annex", role: "editor" });
  });
});
