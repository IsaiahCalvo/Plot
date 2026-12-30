import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { awayHtml, cleanProjectName, NEW_PROJECT, NO_PROJECT, projectNameTaken, sendBodyHtml, sendFileHtml, sendOptionsHtml, sendProblem } from "../src/suite/send-dialog.ts";

const projects = [{ id: "p1", name: "Harbor Tower", role: "owner" as const }, { id: "p2", name: 'Pier <9> "B"', role: "editor" as const }];
const source = readFileSync("src/suite/send-dialog.ts", "utf8");
const main = readFileSync("src/main.ts", "utf8");

/** KAL-1001 E54: one Send window, the same words as Survey's SuiteSendDialog.jsx. */
describe("the Send window", () => {
  it("sends the job on its own or into a Project, with No project first and picked", () => {
    const html = sendOptionsHtml(projects);
    expect([...html.matchAll(/<option[^>]*>([^<]*)</g)].map((match) => match[1])).toEqual(["No project", "Harbor Tower", "Pier &lt;9&gt; &quot;B&quot;", "New project…"]);
    expect(html).toMatch(new RegExp(`^<option value="${NO_PROJECT}" selected>`));
    expect(html.match(/ selected/g)).toHaveLength(1);
  });

  it("opens on the job's own Project, and on No project when it has none you can edit", () => {
    expect(sendBodyHtml(projects, "p1")).toMatch(/<option value="p1" selected>/);
    expect(sendBodyHtml(projects)).toMatch(/<option value="none" selected>/);
    expect(source).toContain("projects.some((project) => project.id === input.projectId) ? input.projectId : undefined");
  });

  it("keeps a Project it made picked for the next try", () => {
    expect(sendOptionsHtml(projects, "p2")).toMatch(/<option value="p2" selected>/);
    expect(sendOptionsHtml(projects, "p2").match(/ selected/g)).toHaveLength(1);
  });

  it("shows Project name only for a new one, and still opens with no Project at all", () => {
    expect(sendBodyHtml([])).toMatch(/<div data-send-new hidden><label[^>]*>Project name<\/label>/);
    expect(sendBodyHtml([])).toContain(`<option value="${NEW_PROJECT}">New project…</option>`);
  });

  it("says what the other apps say, Cancel then Send, then Sending…", () => {
    expect(source).toContain("title: `Send to ${input.app}`");
    expect(source).toMatch(/data-home-dialog-cancel>Cancel<\/button><button type="submit"[^>]*>Send<\/button>/);
    expect(source).toMatch(/home-spinner[^\n]*Sending…/);
  });

  it("reads a project's name as Survey does", () => {
    expect(cleanProjectName("  Dock\u202E   Street ")).toBe("Dock Street");
    expect(projectNameTaken("harbor  tower", projects)).toBe(true);
    expect(projectNameTaken("Harbor", projects)).toBe(false);
  });

  it("says a lost connection in words, and passes on any other reason", () => {
    expect(sendProblem(new TypeError("Failed to fetch"), "Survey", true)).toBe("You're offline. Sending to Survey needs a connection.");
    expect(sendProblem(new Error("anything"), "Walkthru", false)).toBe("You're offline. Sending to Walkthru needs a connection.");
    expect(sendProblem(new Error("Save this document before sending it."), "Survey", true)).toBe("Save this document before sending it.");
  });

  it("saves the job as a file for a move with no internet, signed in or not", () => {
    expect(sendFileHtml("Survey")).toContain("No internet? Save a file and open it in Survey later.");
    expect(sendFileHtml("Walkthru")).toMatch(/<button type="button"[^>]*data-send-file>Save file<\/button>/);
    expect(main).toContain("...(suiteState().email ? {} : { signIn: openSignIn }),");
    expect(main).toContain("await exportKvjob(state.document, true);");
  });

  it("always asks, and sends the same package either way", () => {
    expect(main).not.toContain("Kal Voe Project <select");
    expect(main.match(/await uploadSuiteTransfer\(/g)).toHaveLength(1);
    expect(main.match(/await sendJobTo\(current, target, projectId\)/g)).toHaveLength(1);
  });

  it("says the job's own Project is in Archive, with a way to bring it back (KAL-1055)", () => {
    expect(awayHtml('Pier <9> "B"')).toContain("“Pier &lt;9&gt; &quot;B&quot;”, is in Archive. Restore it to update the work that is there.");
    expect(awayHtml("Pier")).toMatch(/<button type="button"[^>]*data-send-restore>Restore<\/button>/);
    expect(sendBodyHtml(projects)).toContain('<div class="send-away" data-send-away hidden></div>');
    expect(main).toContain("away: awayProject(job.project.suite?.projectId)");
  });
});
