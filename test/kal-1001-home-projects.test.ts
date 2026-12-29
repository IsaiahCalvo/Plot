import { beforeEach, describe, expect, it } from "vitest";
import { archiveMatches, archiveTimeLeft } from "../src/shell/home-docs.ts";
import { EMPTY_LIBRARY, homeLibraryListHtml } from "../src/shell/home-library-page.ts";
import { shortWhen } from "../src/shell/home-docs.ts";
import { NO_EXTRAS, renderLandingResultsHtml } from "../src/sheet/chrome-ui.ts";
import { countedProjects, projectActivityHtml, projectAppFilesHtml, projectHeadHtml, projectListHeadHtml, projectMenuRows, projectStore, projectTeamHtml, projectView, projectsHtml, shownProjects } from "../src/shell/home-project-page.ts";
import { badInviteEmailsText, ownInviteEmailText, splitInviteEmails } from "../src/vendor/survey-feel/home/inviteSendSummary.js";
import { sortedTeam, teamGuard, teamRowsHtml } from "../src/shell/home-team.ts";
import type { LandingPlot } from "../src/sheet/chrome-ui.ts";
import type { TeamPerson } from "../src/suite/suite-projects.ts";

/** KAL-1001: a project's page, the project list, its team, the Library and a deleted project, as Survey's. */
const id = "10000000-0000-4000-8000-000000000001";
const local = "local:0f8fad5b-d9cb-469f-a165-70867728950e";
const project = { id, name: "School", count: 2 };
const loose = { id: "local-drawings", name: "On this device", count: 1 };
const person = (userId: string, name: string, role: TeamPerson["role"], extra: Partial<TeamPerson> = {}): TeamPerson => ({ userId, name, role, email: `${userId}@example.com`, added: "2026-12-01T10:00:00Z", creator: false, ...extra });
const view = { sort: { key: "default", dir: "asc" }, query: "", selecting: false, picked: new Set<string>(), canManage: true, busy: false } as const;

beforeEach(() => {
  projectStore.assets.clear();
  projectView.selecting = false;
  projectView.selected.clear();
});

describe("the project's heading and menu", () => {
  it("puts the buttons in the order all three apps share", () => {
    const html = projectHeadHtml({ project, role: "owner", searchHtml: "<i data-search></i>" });
    const order = ["School", 'data-project-do="settings"', "New / Import", "Send to Survey", "Send to Walkthru", "Manage team", "data-search", 'data-project-view="list"', 'data-project-view="grid"'].map((part) => html.indexOf(part));
    expect(order).not.toContain(-1);
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("turns Send off, and says why, when there is no file to send", () => {
    expect(projectHeadHtml({ project: { ...project, count: 0 }, role: "owner", searchHtml: "" })).toMatch(/aria-disabled="true" data-project-off data-tip="[^"]+">Send to Survey/);
  });

  it("lists More in one order and leaves out what this person may not do", () => {
    const labels = (role: "owner" | "editor" | "viewer", at = project) => projectMenuRows(at, role).map(([, , label]) => label);
    expect(labels("owner")).toEqual(["Open", "Rename", "Project settings", "Duplicate", "Send to Survey", "Send to Walkthru", "Manage team", "Get link", "Export", "Delete"]);
    expect(labels("editor")).toEqual(["Open", "Rename", "Project settings", "Duplicate", "Send to Survey", "Send to Walkthru", "Manage team", "Export", "Leave project"]);
    expect(labels("viewer")).toEqual(["Open", "Project settings", "Manage team", "Export", "Leave project"]);
    expect(labels("owner", { ...project, id: local })).toEqual(["Open", "Rename", "Duplicate", "Send to Survey", "Send to Walkthru", "Export", "Delete"]);
    expect(labels("owner", loose)).toEqual(["Open", "Send to Survey", "Send to Walkthru", "Export"]);
  });
});

describe("a project's files", () => {
  const file = { name: "a.plt", path: "/jobs/a.plt", modifiedAt: new Date(Date.now() - 3 * 86_400_000).toISOString() } as never;

  it("shows them under plain heads, Edited in few words, as Survey's", () => {
    const html = renderLandingResultsHtml([file], { sort: "saved", query: "", extras: { ...NO_EXTRAS, columns: ["edited"], project: { viewer: false } } });
    expect(html).not.toContain("home-col-sort");
    expect(html).toContain('<span class="home-c-edited num">3d ago</span>');
  });

  it("says Today, then days, then the date", () => {
    const now = Date.parse("2026-12-24T12:00:00Z");
    expect(["2026-12-24T09:00:00Z", "2026-12-23T09:00:00Z", undefined].map((at) => shortWhen(at, now))).toEqual(["Today", "1d ago", "—"]);
    expect(shortWhen("2026-10-02T12:00:00Z", now)).toMatch(/Oct/);
  });
});

describe("the project list", () => {
  it("puts On this device first and never counts it", () => {
    expect(shownProjects([project, loose]).map((each) => each.id)).toEqual(["local-drawings", id]);
    expect(countedProjects([project, loose])).toBe(1);
  });

  it("ticks projects in Select mode, never On this device, and only an owner deletes", () => {
    projectView.selecting = true;
    projectView.selected.add(id);
    const rows = projectsHtml([project, loose], null, "", [{ id, name: "School", role: "editor" }]);
    expect(rows).toContain(`data-projects-check="${id}"`);
    expect(rows).not.toContain('data-projects-check="local-drawings"');
    const head = (role: "owner" | "editor") => projectListHeadHtml({ shown: [project, loose], loading: false, shared: [{ id, name: "School", role }] });
    expect(head("editor")).toMatch(/data-projects-do="delete"[^>]*data-tip="Only the project owner can do this" aria-disabled="true"/);
    expect(head("owner")).toMatch(/data-projects-do="delete"[^>]*data-tip="Delete">/);
  });
});

describe("the other apps' files, Activity and Team", () => {
  it("shows both sections while they load, and says which one failed", () => {
    expect(projectAppFilesHtml(id)).toMatch(/Survey documents[^]*data-skeleton="true"[^]*Walkthru walks[^]*data-skeleton="true"/);
    projectStore.assets.set(id, { failed: new Error("Failed to fetch"), loading: false });
    const failed = projectAppFilesHtml(id);
    expect(failed).toContain("Could not load the Survey documents");
    expect(failed).toContain("Could not load the Walkthru walks");
    expect(failed).toContain("Try again");
    expect(failed).not.toContain("Failed to fetch");
    expect(failed).not.toContain("yet.");
  });

  it("has no Team, Activity or other apps for a project kept on this device", () => {
    expect(projectAppFilesHtml(local)).toBe("");
    expect(projectTeamHtml(local)).toBe("");
  });

  it("keeps the name of someone who left in Activity", () => {
    const at = "2026-12-28T10:00:00Z";
    const event = { from_value: null, to_value: null, created_at: at };
    projectStore.activity.set(id, { loading: false, failed: null, value: { events: [
      { ...event, id: "2", actor_id: "gone", action: "member_removed", subject_id: "gone", subject_name: "Ana Ruiz" },
      { ...event, id: "1", actor_id: "gone", action: "document_added", subject_id: null, subject_name: "A1.pdf" },
    ], more: false } } as never);
    const html = projectActivityHtml(id, "me", new Set(), Date.parse(at));
    projectStore.activity.delete(id);
    expect(html.match(/<b>Ana Ruiz<\/b>/g)).toHaveLength(2);
    expect(html).not.toContain("Teammate");
  });

  it("draws rows while Activity loads", () => {
    expect(projectActivityHtml(id, null, new Set())).toContain('data-skeleton="true"');
  });
});

describe("Manage team", () => {
  it("keeps the creator, and the last owner, as Survey does", () => {
    expect(teamGuard(person("a", "Ann", "Owner", { creator: true }), "Viewer", 2, true)).toContain("creator is always an owner");
    expect(teamGuard(person("a", "Ann", "Owner"), "Viewer", 1, true)).toContain("cannot demote the last owner");
    expect(teamGuard(person("a", "Ann", "Owner"), null, 1, true)).toContain("cannot remove the last owner");
    expect(teamGuard(person("a", "Ann", "Owner"), null, 2, true)).toBe("");
    expect(teamGuard(person("a", "Ann", "Editor"), "Viewer", 1, false)).toContain("Only a project owner");
  });

  it("reads every address in what was pasted, once", () => {
    const typed = splitInviteEmails("Ann@Example.com, bo@example.com;\nann@example.com not-an-address");
    expect(typed).toEqual({ emails: ["ann@example.com", "bo@example.com"], bad: ["not-an-address"] });
    expect(badInviteEmailsText(typed.bad)).toBe('"not-an-address" is not an email address. Fix or remove it.');
    expect(ownInviteEmailText(typed.emails, "Bo@Example.com")).toBe("bo@example.com is your own address. Take it out.");
  });

  it("lists owners first and sorts by name both ways", () => {
    const people = [person("b", "Bo", "Viewer"), person("a", "Ann", "Editor"), person("c", "Cy", "Owner")];
    expect(sortedTeam(people, { key: "default", dir: "asc" }).map((each) => each.name)).toEqual(["Cy", "Ann", "Bo"]);
    expect(sortedTeam(people, { key: "name", dir: "desc" }).map((each) => each.name)).toEqual(["Cy", "Bo", "Ann"]);
  });

  it("shows open invites under Pending, but not one its person has taken up", () => {
    const invite = (email: string) => ({ id: email, token: "t", email, role: "Editor" as const, expiresAt: null, createdAt: null });
    const html = teamRowsHtml({ people: [person("a", "Ann", "Owner")], invites: [invite("a@example.com"), invite("new@example.com")] }, view);
    expect(html).toContain('data-team-invite="new@example.com"');
    expect(html).not.toContain('data-team-invite="a@example.com"');
  });
});

describe("Library", () => {
  it("says it is empty only once the server has answered", () => {
    expect(homeLibraryListHtml(EMPTY_LIBRARY, false)).toBe("");
    expect(homeLibraryListHtml(EMPTY_LIBRARY, true)).toContain("Your library is empty");
  });
});

describe("a deleted project in Archive", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  const deleted = { name: "Tower", path: `project:${id}`, archivedProject: id } as unknown as LandingPlot;
  const document = { name: "Riser.plt", path: "a/Riser.plt" } as LandingPlot;

  it("counts down a project's 30 days, red for the last three; a document waits", () => {
    expect(archiveTimeLeft(deleted, "2026-12-24T10:00:00Z", now)).toEqual({ text: "30 days", soon: false });
    expect(archiveTimeLeft(deleted, "2026-11-25T12:00:00Z", now)).toEqual({ text: "1 day", soon: true });
    expect(archiveTimeLeft(deleted, "2026-11-01T12:00:00Z", now)).toEqual({ text: "Today", soon: true });
    expect(archiveTimeLeft(document, "2026-11-01T12:00:00Z", now)).toEqual({ text: "Kept until you delete it", soon: false });
  });

  it("shows one type at a time", () => {
    const of = (type: "all" | "documents" | "projects") => archiveMatches([deleted, document], { query: "", sort: "name", type, archivedAt: {} }).map((plot) => plot.name).sort();
    expect(of("all")).toEqual(["Riser.plt", "Tower"]);
    expect(of("documents")).toEqual(["Riser.plt"]);
    expect(of("projects")).toEqual(["Tower"]);
  });
});
