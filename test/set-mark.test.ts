import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot } from "../src/document/model.ts";
import { setMark } from "../src/document/set-mark.ts";

/** The mark an issue keeps so the Next card can tell "Revision N is out" from "Issue the changes". */
describe("set mark", () => {
  it("is the same after save and open, and blind to key order and working state", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const job = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    // The starter job goes out as revision 0 and must open saying so.
    expect(job.issues?.at(-1)?.setMark).toBe(setMark(job));
    const opened = parsePlot(serializePlot(job));
    expect(setMark(opened)).toBe(setMark(job));
    expect(setMark({ b: 1, a: [1, { d: 2, c: 3 }] })).toBe(setMark({ a: [1, { c: 3, d: 2 }], b: 1 }));
    expect(setMark({ ...job, selection: { kind: "none" }, lastOpenSheetId: "C1" })).toBe(setMark(job));
    // The desk remembers where it set each bubble, outside undo: not a change to the set.
    const kept = { ...job, devices: job.devices.map((device) => ({ ...device, tagKept: { dxIn: 0, dyIn: 0.63, wIn: 0.375, hIn: 0.375, rIn: 0.417 } })) };
    expect(setMark(kept)).toBe(setMark(job));
    // Issue locks the pages that went out after it records the issue: the same set (hard walk 2026-11-10).
    const drawn = job.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.generated).map((sheet) => sheet.id);
    expect(drawn.length).toBeGreaterThan(0);
    const locked = applyAction({ document: job, action: { type: "lockPages", sheetIds: drawn, revision: "0" } as never });
    expect(locked).not.toBe(job);
    expect(setMark(locked)).toBe(setMark(job));
    const started = Date.now();
    setMark(job);
    expect(Date.now() - started).toBeLessThan(200);
  }, 30000);

  it("moves when a note is typed or a Device is renamed", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const job = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const device = job.devices[0]!;
    const renamed = { ...job, devices: [{ ...device, name: `${device.name}X` }, ...job.devices.slice(1)] };
    expect(setMark(renamed)).not.toBe(setMark(job));
    const issued = applyAction({ document: renamed, action: { type: "recordIssue", issue: { number: "1", date: "11/10/26", description: "Revision 1", basis: "", by: "" } } as never });
    expect(issued.issues?.at(-1)?.setMark).toBe(setMark(issued));
    expect(issued.issues?.[0]?.setMark).toBeUndefined();
  }, 30000);

  it("holds on a job's first issue, which makes its front matter", async () => {
    const { createProject } = await import("../src/document/index.ts");
    let job = applyAction({ document: createProject({ name: "First issue" }), action: { type: "createSheet", section: "B" } });
    expect(job.front).toBeUndefined();
    job = applyAction({ document: job, action: { type: "recordIssue", issue: { number: "0", date: "11/10/26", description: "Submittal", basis: "", by: "" } } as never });
    expect(job.issues?.at(-1)?.setMark).toBe(setMark(job));
    expect(setMark(parsePlot(serializePlot(job)))).toBe(setMark(job));
  });
});
