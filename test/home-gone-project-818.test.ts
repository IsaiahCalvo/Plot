import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { homeProjects, homeProjectId, LOCAL_DRAWINGS } from "../src/shell/home.ts";
import type { LandingPlot } from "../src/sheet/chrome-ui.ts";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");
const FOLDER = "3f2b8c1e-7d4a-4b9e-9c2f-1a2b3c4d5e6f";

/**
 * #818: deleting or archiving the only Document in his own project left its page up with "This account
 * doesn't have access to this shared project", and Home kept that page. A local project lives only while
 * it holds a Document, so an empty one is gone, not shared: Plot goes back to the Projects list.
 */
describe("#818: a project that loses its last Document goes back to the Projects list", () => {
  const main = read("src/main.ts");

  it("drops a local project once its last Document leaves", () => {
    const plot = { name: "Chain check.plt", path: `${FOLDER}/Chain check.plt`, jobFolder: FOLDER, projectName: "Chain check" } as LandingPlot;
    expect(homeProjects([plot], []).projects.map((p) => p.id)).toEqual([`local:${FOLDER}`]);
    expect(homeProjects([], []).projects).toEqual([]);
    expect(homeProjectId(`?project=local:${FOLDER}`)).toBe(`local:${FOLDER}`);
    expect(homeProjectId(`?project=${LOCAL_DRAWINGS}`)).toBe(LOCAL_DRAWINGS);
  });

  it("leaves an empty local project on the next paint, once the list has loaded", () => {
    expect(main).toContain("if (state.document || !state.plotsListed || !id || !(id === LOCAL_DRAWINGS || localGroupFolder(id))) return;");
    expect(main).toContain("if (!landingScope().selectedProject) leaveGoneProject();");
    expect(main).toMatch(/flushClosetMove\(\);\n {2}leaveEmptyLocalProject\(\);\n {2}const app = document\.querySelector\("#app"\);/);
  });

  it("takes the project out of the address and shows the Projects list", () => {
    const leave = main.slice(main.indexOf("function leaveGoneProject(): void {"));
    const body = leave.slice(0, leave.indexOf("\n}\n"));
    expect(body).toContain('landingView.destination = "projects";');
    expect(body).toContain("landingView.projectId = null;");
    expect(body).toContain('url.searchParams.delete("project");');
    expect(body).toContain('window.history.replaceState(null, "", url);');
  });

  it("lets Home leave a project page that can't be opened", () => {
    const home = main.slice(main.indexOf("async function returnToHome(): Promise<void> {"));
    expect(home.slice(0, 400)).toContain("if (!state.document && !state.busy && landingView.projectId && !landingScope().selectedProject) {\n    leaveGoneProject();");
  });
});
