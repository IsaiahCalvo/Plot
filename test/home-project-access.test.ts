import { accountMenuHtml } from "../src/shell/home.ts";
import { afterEach, expect, it } from "vitest";
import { setNightlyForRun } from "../src/document/nightly.ts";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { projectAccessLinks } from "../src/shell/home-project-access.ts";
import { homeNavHtml } from "../src/shell/home.ts";

const id = "10000000-0000-4000-8000-000000000001";
const plot = "https://plot.kalvoe.com";

afterEach(() => setNightlyForRun(null));

it("targets the project from its detail even when a Plot file is in the list", () => {
  const html = renderLandingDeskHtml({
    selectedProject: { id, name: "School renovation" },
    plots: [{ path: "school/first.plt", name: "first.plt" }],
  });
  expect(html).toMatch(new RegExp(`data-home-access="${id}"[^>]*>.*Share / Members</button>`));
  expect(html).toContain('data-open-path="school/first.plt"');
  expect(projectAccessLinks(id, plot, false)).toEqual({
    plot: `${plot}/?project=${id}`,
    survey: `https://survey.kalvoe.com/?project=${id}`,
  });
});

it("only creates shareable links for shared projects", () => {
  expect(projectAccessLinks(`local:${id}`, plot, false)).toBeNull();
  expect(projectAccessLinks(id, plot, true)).toEqual({
    plot: `${plot}/?project=${id}&nightly=1`,
    survey: `https://surveytool-nightly.vercel.app/?project=${id}`,
  });
});

it("uses 14px rail icons and shows no app switcher", () => {
  setNightlyForRun(true);
  const markup = homeNavHtml("documents");
  expect(markup).toMatch(/data-home-view="documents"[^>]*>[^]*?href="#ic-sDoc"/);
  expect(markup.match(/width:14px;height:14px/g)).toHaveLength(4);
  expect(markup).not.toContain("surveytool-nightly.vercel.app");
  expect(markup).not.toContain("walkthu-nightly.vercel.app");
});

it("uses Survey's avatar color for the signed-in user ID", () => {
  const profile = { userId: id, email: "test.user@example.com", online: true };
  const color = "background-color:#b7c2ef";
  expect(homeNavHtml("documents", profile)).toContain(color);
  expect(homeNavHtml("documents", { ...profile, email: "new.address@example.com" })).toContain(color);
});

it("renders the account settings window on Home before a drawing is open", () => {
  const html = renderLandingDeskHtml();
  // Round 5: the account menu is drawn when it opens (Survey's); its Settings row is there then.
  expect(html).toContain("data-home-profile-chip");
  expect(accountMenuHtml(undefined, "dev")).toContain("data-home-settings");
  expect(html).toContain('data-rail-window-pop="settings" hidden');
});
