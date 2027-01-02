import { readFileSync } from "node:fs";
import { accountMenuHtml } from "../src/shell/home.ts";
import { afterEach, expect, it } from "vitest";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { projectMenuRows } from "../src/shell/home-project-page.ts";
import { homeNavHtml } from "../src/shell/home.ts";

const id = "10000000-0000-4000-8000-000000000001";

afterEach(() => setNightlyForRun(null));

it("targets the project from its detail even when a Plot file is in the list", () => {
  const html = renderLandingDeskHtml({
    selectedProject: { id, name: "School renovation" },
    plots: [{ path: "school/first.plt", name: "first.plt" }],
  });
  // KAL-1001: "Share / Members" is Survey's "Manage team" now.
  expect(html).toMatch(new RegExp(`data-project-do="team" data-project="${id}"[^>]*>.*Manage team</button>`));
  expect(html).toContain('data-open-path="school/first.plt"');
});

it("only gives a link and a team to shared projects", () => {
  const acts = (project: string) => projectMenuRows({ id: project, name: "School", count: 1 }, "owner").map(([act]) => act);
  expect(acts(id)).toEqual(expect.arrayContaining(["team", "link"]));
  expect(acts(`local:${id}`)).not.toContain("team");
  expect(acts(`local:${id}`)).not.toContain("link");
});

it("uses 14px rail icons and shows no app switcher", () => {
  setNightlyForRun(true);
  const markup = homeNavHtml("documents");
  expect(markup).toMatch(/data-home-view="documents"[^>]*>[^]*?href="#ic-sDoc"/);
  expect(markup.match(/width:14px;height:14px/g)).toHaveLength(5);
  expect(markup).not.toContain("surveytool-nightly.vercel.app");
  expect(markup).not.toContain("walkthu-nightly.vercel.app");
});

it("uses Survey's avatar color for the signed-in user ID", () => {
  const profile = { userId: id, email: "test.user@example.com", online: true };
  const color = "background-color:#b7c2ef";
  expect(homeNavHtml("documents", profile)).toContain(color);
  expect(homeNavHtml("documents", { ...profile, email: "new.address@example.com" })).toContain(color);
});

it("opens Settings from Home before a drawing is open", () => {
  const html = renderLandingDeskHtml();
  // Round 5: the account menu is drawn when it opens (Survey's); its Settings row is there then.
  expect(html).toContain("data-home-profile-chip");
  expect(accountMenuHtml(undefined, "dev")).toContain("data-home-settings");
  // Settings lies on the page beside the app, and is made as it opens: no second, hidden copy is drawn with Home (KAL-1088).
  expect(readFileSync("src/main.ts", "utf8")).toContain('if (row.matches("[data-home-settings]")) openSettings();');
  expect(html).not.toContain("data-settings-window");
});
