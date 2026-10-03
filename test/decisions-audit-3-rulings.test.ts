import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { lensPlan } from "../src/document/systems/lens-power.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensRiser } from "../src/document/systems/lens-riser.ts";
import { lensWall } from "../src/document/gear-model/lens-head.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";

/**
 * The coordinator's rulings on decisions audit 3 (2026-10-03,
 * docs/spec/v2/typicals-decisions.md). Each job below is one an estimator
 * could really build: a LENS head end with more strobes than it holds.
 */

export function job(drops: readonly (readonly [blockId: string, n: number])[]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.5), yIn: 5 } });
  return doc;
}
export const field = (doc: PlotDocument, tag: string, key: string, value: string): PlotDocument =>
  applyAction({ document: doc, action: { type: "editScheduleField", deviceId: doc.devices.find((d) => d.name === tag)!.id, field: key as never, value } });

describe("C6: one LENS expansion count", () => {
  const nine = () => job([["block-lens-ip", 1], ["block-bb", 1], ["block-st-e", 9]]);

  it("the checker, the LENS schedule, the riser and the wall layout name the same EXP for the same strobes", () => {
    const doc = nine();
    const plan = lensPlan(lensDevices(doc));
    expect(plan.added.map((d) => d.name)).toEqual(["EXP-1-01"]);
    const onExp = plan.loads.find((l) => l.supply.device.name === "EXP-1-01")!.strobes.map((d) => d.name);
    expect(onExp).toHaveLength(7);
    // Schedule: the strobes land on EXP-1-01, and the EXP has its own row.
    const table = setScheduleOf(doc as never, "lens");
    const strobes = table.groups.find((g) => g.heading === "Strobes")!.rows;
    expect(strobes.filter((r) => r.cells[7] === "EXP-1-01 (auto)").map((r) => r.cells[0])).toEqual(onExp);
    expect(table.groups[0]!.rows.map((r) => r.cells[0])).toEqual(["LENS-1-01", "EXP-1-01"]);
    // Riser: an EXP box with the same strobes.
    const riser = lensRiser(doc);
    expect(riser.boxes.some((b) => /^EXP-1-01 LENS Expansion/.test(b.text))).toBe(true);
    expect(riser.boxes.find((b) => /^Strobes on EXP-1-01 \(7\)/.test(b.text))).toBeDefined();
    // Wall layout: the same EXP with the same strobes.
    const wall = lensWall(doc as never, closetsOf(doc as never))!;
    expect(wall.boxes.find((b) => b.tag === "EXP-1-01")!.lands.map((l) => l.tag)).toEqual(onExp);
  });

  it("an EXP Plot adds is a note, not a must-fix", () => {
    const found = lensChecks(nine());
    expect(found.filter((f) => f.level === "fail")).toEqual([]);
    const note = found.find((f) => f.key.startsWith("lens:auto-exp"))!;
    expect(note.level).toBe("info");
    expect(note.text).toBe("Plot adds EXP-1-01 beside LENS-1-01 for 7 strobes: the head end holds only so many at 80%. To place it yourself, put an EXP on the plan.");
    expect(note.deviceIds.some((id) => id.startsWith("virtual:"))).toBe(false);
  });

  it("No EXP on the head end keeps the overload a must-fix", () => {
    const doc = field(nine(), "LENS-1-01", "model", "LENS IP, no EXP");
    expect(lensPlan(lensDevices(doc)).added).toEqual([]);
    const fails = lensChecks(doc).filter((f) => f.level === "fail").map((f) => f.text);
    expect(fails.join("\n")).toMatch(/LENS-1-01 carries .* Move strobes off it, or take "No EXP" out of its Model/);
  });

  it("strobes pinned by Panel past an output's limit stay a must-fix: no EXP Plot adds can take them", () => {
    let doc = job([["block-lens-ip", 1], ["block-st-e", 9]]);
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) doc = field(doc, `ST-E-1-0${n}`, "panel", "LENS-1-01");
    const plan = lensPlan(lensDevices(doc));
    expect(plan.added).toEqual([]);
    expect(lensChecks(doc).filter((f) => f.level === "fail").map((f) => f.text).join("\n")).toMatch(/LENS-1-01 output \d carries .* over its 3 A limit/);
  });

  it("an EXP on the plan is used first, and Plot's own EXP takes the next number", () => {
    const doc = job([["block-lens-ip", 1], ["block-exp", 1], ["block-st-e", 14]]);
    expect(lensPlan(lensDevices(doc)).added.map((d) => d.name)).toEqual(["EXP-1-02"]);
  });
});

describe("Cable schedule: strobe runs name their LENS cabinet and output", () => {
  it("fills To and Terminations for each S1 run", () => {
    const table = setScheduleOf(job([["block-lens-ip", 1], ["block-bb", 1], ["block-st-e", 5]]) as never, "cable");
    const headers = table.columns.map((c) => c.header);
    const rows = table.groups.flatMap((g) => g.rows).filter((r) => r.cells[1] === "S1");
    const to = rows.map((r) => r.cells[headers.indexOf("To")]);
    const term = rows.map((r) => r.cells[headers.indexOf("Terminations")]);
    expect(to).toEqual(["LENS-1-01", "LENS-1-01", "EXP-1-01", "EXP-1-01", "EXP-1-01"]);
    expect(term[0]).toMatch(/^Strobe output 1/);
    expect(term[2]).toBe("ACM8 output 1");
    expect(term.every((t) => t !== "")).toBe(true);
  });
});
