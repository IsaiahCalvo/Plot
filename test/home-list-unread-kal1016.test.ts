import { describe, expect, it } from "vitest";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { homeNavHtml, sharedList } from "../src/shell/home.ts";

const SCHOOL = "aaaaaaaa-0000-4000-8000-000000000001";
const reading = { userId: "u", email: "ann@example.com", online: false, problem: "", tier: null, listRead: false };
const failed = { ...reading, problem: "Your shared jobs didn't load." };
const known = { ...reading, online: true, listRead: true, tier: "pro" };
const count = (html: string) => /<p class="home-count[^>]*>(.*?)<\/p>/s.exec(html)![1]!.replace(/<[^>]+>/g, "").trim();
const local = { id: "local-drawings", name: "On this device", count: 1 };
const doc = { name: "Desk.plt", path: "Desk.plt" };

describe("Home before the account's list is read (KAL-1016)", () => {
  it("tells reading, failed and known apart", () => {
    expect(sharedList(reading)).toBe("reading");
    expect(sharedList(failed)).toBe("failed");
    expect(sharedList(known)).toBe("known");
    expect(sharedList({ ...known, online: false, problem: "Offline." })).toBe("known");
    expect(sharedList({ email: null, online: false })).toBe("known");
  });

  it("names the plan only once it is read", () => {
    expect(homeNavHtml("documents", reading)).toContain("<small>Up to date</small>");
    expect(homeNavHtml("documents", known)).toContain("<small>Up to date · Pro</small>");
  });

  it("shows grey rows, not a count, while Projects load", () => {
    const html = renderLandingDeskHtml({ destination: "projects", profile: reading, projects: [local], plots: [] });
    expect(count(html)).toBe("");
    expect(html).toContain("Loading Projects…");
    expect(html).not.toContain("Pick a project");
    expect(count(renderLandingDeskHtml({ destination: "projects", profile: known, projects: [local], plots: [] }))).toBe("0 projects");
  });

  it("shows grey rows under the files on this device while the shared ones load", () => {
    const html = renderLandingDeskHtml({ destination: "documents", profile: reading, plots: [doc] });
    expect(count(html)).toBe("");
    expect(html).toContain("Loading your shared files…");
    const done = renderLandingDeskHtml({ destination: "documents", profile: known, plots: [doc] });
    expect(count(done)).toBe("1 file");
    expect(done).not.toContain("Loading your shared files…");
  });

  it("says a list that failed didn't load, never that there is nothing yet", () => {
    const docs = renderLandingDeskHtml({ destination: "documents", profile: failed, plots: [] });
    expect(docs).toMatch(/Your files didn(&#39;|')t load/);
    expect(docs).not.toContain("No documents yet");
    const project = { id: SCHOOL, name: "Hill School", count: 0, counting: true };
    const page = renderLandingDeskHtml({ destination: "projects", profile: failed, projects: [project], selectedProject: project, sharedProjects: [{ id: SCHOOL, name: "Hill School", role: "owner" }], plots: [] });
    expect(page).toContain("These files didn");
    expect(page).not.toContain("0 files");
  });
});
