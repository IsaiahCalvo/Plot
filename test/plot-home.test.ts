import { accountMenuHtml } from "../src/shell/home.ts";
import { expect, it } from "vitest";
import { projectEmptyHtml } from "../src/shell/home-project-page.ts";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";
import { homeProjectId, homeProjectMessage } from "../src/shell/home.ts";
import { renderPhoneFileDrawerHtml } from "../src/shell/phone-bar.ts";
import { createProject } from "../src/document/index.ts";

const project = { id: "00000000-0000-4000-8000-000000000123", name: "School & Field" };

it("puts Home in the phone File menu", () => {
  const html = renderPhoneFileDrawerHtml({ document: createProject({ name: "School" }) });
  expect(html).toContain('data-forward="[data-return-home]"');
  expect(html).toContain("<b>Home</b>");
});

it("accepts a shared project link by ID and rejects unrelated file names", () => {
  expect(homeProjectId(`?project=${project.id}`)).toBe(project.id);
  expect(homeProjectId("?project=private.plt")).toBeNull();
  expect(homeProjectId("?plot=local.plt")).toBeNull();
});

it("starts on Documents and puts Archive by the account menu", () => {
  const html = renderLandingDeskHtml();
  expect(html).toContain('data-home-view="documents" aria-current="page"');
  expect(html.indexOf('data-home-view="documents"')).toBeLessThan(html.indexOf('data-home-view="projects"'));
  expect(html).toContain('class="home-desktop-archive"');
  expect(accountMenuHtml(undefined, "dev")).toContain('class="home-phone-archive"');
  expect(accountMenuHtml(undefined, "dev")).toContain('aria-label="Account menu"');
  expect(html).toContain('aria-label="Open account menu"');
  expect(renderLandingDeskHtml({ destination: "archive" })).toContain("Nothing in Archive");
});

it("keeps the three Home destinations and opens shared projects by their IDs", () => {
  const html = renderLandingDeskHtml({ destination: "projects", account: {
    barHtml: "", noteHtml: "", afterHtml: "",
  }, projects: [{ ...project, count: 1 }] });
  for (const view of ["projects", "documents", "templates"]) {
    expect(html).toContain(`data-home-view="${view}"`);
  }
  expect(html).toContain(`data-home-project="${project.id}"`);
  expect(html).toContain("School &amp; Field");
});

it("shows project files as Documents inside the selected shared project", () => {
  const html = renderLandingDeskHtml({
    destination: "projects",
    projects: [{ ...project, count: 1 }],
    selectedProject: project,
    sharedProjects: [{ ...project, role: "editor" }],
    plots: [{ name: "Riser.plt", path: "School/Riser.plt" }],
  });
  expect(html).toContain("School &amp; Field");
  expect(html).toContain('aria-label="Documents"');
  expect(html).toContain('data-open-path="School/Riser.plt"');
  expect(html).toContain("New / Import");
});

it("shows why a shared project cannot be opened", () => {
  const account = { ready: true, email: "qa@example.invalid", online: false, problem: "" };
  expect(homeProjectMessage(account)).toContain("Loading");
  expect(homeProjectMessage({ ...account, email: null })).toContain("Sign in");
  expect(homeProjectMessage({ ...account, problem: "Offline" })).toContain("couldn't load");
  expect(homeProjectMessage({ ...account, online: true })).toContain("doesn't have access");
  expect(homeProjectMessage({ ...account, online: true })).toContain("may be in Archive in Survey");
});

it("keeps document creation out of a read-only project", () => {
  const html = renderLandingDeskHtml({ destination: "projects", selectedProject: project, projectReadOnly: true });
  expect(projectEmptyHtml(true)).toContain("Files people add here show up in this list.");
  expect(projectEmptyHtml(true)).not.toContain("data-project-new");
  expect(html).not.toContain("data-project-new");
});
