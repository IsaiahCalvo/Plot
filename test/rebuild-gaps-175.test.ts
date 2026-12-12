// Dover Public Schools Sixth Grade Annex, wireless clocks (hub job 175): EDC's System Surveyor layout hangs 32
// Sapling 16 in clocks, two of them plain in the multipurpose room, on one Bell/Clock controller in the IT area.
import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { clockChecks } from "../src/document/systems/clock-check.ts";
import { issueFindings } from "../src/agent/issue-warnings.ts";

function job(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "Annex" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 0.8), yIn: 5 } });
  return doc;
}
const set = (doc: PlotDocument, tag: string, field: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: field as never, value } });

describe("a plain clock in a multipurpose room (hub job 175 gap 1)", () => {
  it("is a note to ask about ball play, not a must; a gym clock still must have its guard", () => {
    let doc = job([["block-mc", 1], ["block-cw", 3]]);
    doc = set(doc, "CW-1-01", "location", "Multipurpose Room, South End");
    doc = set(doc, "CW-1-02", "location", "Multi-Purpose Room");
    doc = set(doc, "CW-1-03", "location", "Gym");
    const guard = clockChecks(doc).filter((f) => f.key.startsWith("clock:guard:"));
    const level = (tag: string) => guard.find((f) => f.deviceIds.includes(doc.devices.find((d) => d.name === tag)!.id))?.level;
    expect(level("CW-1-01")).toBe("info");
    expect(level("CW-1-02")).toBe("info");
    expect(level("CW-1-03")).toBe("fail");
    expect(guard.find((f) => f.level === "info")!.text).toMatch(/if the room is used as a gym, put a wire guard on it \(Sapling SAG-1200/);
  });
});

describe("a school-system note in job check (hub job 175 gap 2)", () => {
  it("is listed but does not fail: a clock job with a master always notes where the bells come from", () => {
    const doc = job([["block-mc", 1], ["block-cw", 2]]);
    const bells = issueFindings(doc).find((f) => /^Clocks \(note\): Bells run from the paging schedule/.test(f.text));
    expect(bells).toBeDefined();
    expect(bells!.owed).toBe(true);
  });

  it("a must-fix school-system finding still fails", () => {
    const doc = set(job([["block-mc", 1], ["block-cw", 1]]), "CW-1-01", "location", "Gym");
    const guard = issueFindings(doc).find((f) => /^Clocks \(must fix\): Put a wire guard on CW-1-01/.test(f.text));
    expect(guard).toBeDefined();
    expect(guard!.owed).toBeUndefined();
  });
});
