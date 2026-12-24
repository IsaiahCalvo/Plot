import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cleanProjectName, NEW_PROJECT, projectNameTaken, sendBodyHtml, sendOptionsHtml, sendProblem } from "../src/suite/send-dialog.ts";

const projects = [{ id: "p1", name: "Harbor Tower", role: "owner" as const }, { id: "p2", name: 'Pier <9> "B"', role: "editor" as const }];
const source = readFileSync("src/suite/send-dialog.ts", "utf8");
const main = readFileSync("src/main.ts", "utf8");

/** KAL-1001 E54: one Send window, the same words as Survey's SuiteSendDialog.jsx. */
describe("the Send window", () => {
  it("asks for one Project, with New project… last and nothing picked", () => {
    const html = sendOptionsHtml(projects);
    expect([...html.matchAll(/<option[^>]*>([^<]*)</g)].map((match) => match[1])).toEqual(["Choose a project", "Harbor Tower", "Pier &lt;9&gt; &quot;B&quot;", "New project…"]);
    expect(html).toMatch(/^<option value="" disabled hidden selected>/);
    expect(html.match(/ selected/g)).toHaveLength(1);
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
    expect(source).toMatch(/data-home-dialog-cancel>Cancel<\/button><button type="submit"[^>]*disabled>Send<\/button>/);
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

  it("replaces the bare browser box, and sends the same package either way", () => {
    expect(main).not.toContain("Kal Voe Project <select");
    expect(main.match(/await uploadSuiteTransfer\(/g)).toHaveLength(1);
    expect(main.match(/await sendJobTo\((?:job|current), target, /g)).toHaveLength(2);
  });
});
