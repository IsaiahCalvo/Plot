import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensPlan } from "../src/document/systems/lens-power.ts";
import { lensChecks } from "../src/document/systems/lens-check.ts";
import { AV_TYPICALS } from "../src/document/typical-gen/presets/av-index.ts";

function job(drops: readonly [blockId: string, n: number][]): PlotDocument {
  let doc = newProjectDocument({ name: "School" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  let x = 2;
  for (const [blockId, n] of drops) for (let i = 0; i < n; i += 1) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn: (x += 1.2), yIn: 5 } });
  return doc;
}

/** ClickUp rebuild job 131 (Lavallette ES). */
describe("rebuild gaps 131", () => {
  it("gap 1: ten strobes on a LENS 2 base take no expansion; past 80% is a warning", () => {
    const doc = job([["block-lens-2", 1], ["block-st-e", 10]]);
    expect(lensPlan(lensDevices(doc)).added).toEqual([]);
    expect(lensChecks(doc).some((f) => f.level === "warn" && /Keep it at 80% or less/.test(f.text))).toBe(true);
  });

  it("gap 4: the Nyquist head end's UPS row names EDC's LENSUPS1500", () => {
    const spec = AV_TYPICALS.find((t) => t.parts.some((p) => p.id === "UPS" && /1500 VA/.test(p.keyText ?? "")));
    expect(spec?.parts.find((p) => p.id === "UPS")?.keyText).toBe("EDC, 1500 VA UPS on a Wall Shelf, LENSUPS1500");
  });
});
