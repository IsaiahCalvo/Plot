import { describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { isLensIpExpansion } from "../src/document/patching.ts";

/** Rutgers Prep LENS-IP (gap 36, fault 10): the expansion takes Ethernet from the owner's switch and had no Patching row. */
function job(head: "block-lens-ip" | "block-lens-2"): PlotDocument {
  let doc = newProjectDocument({ name: "LENS" });
  const sheetId = doc.sections.find((s) => s.letter === "B")!.sheets[0]!.id;
  for (const [blockId, xIn] of [[head, 4], ["block-exp", 8]] as const) doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId, blockId, xIn, yIn: 5 } });
  return doc;
}

describe("a LENS expansion's network row", () => {
  it("is on the Patching Schedule beside a LENS IP head end", () => {
    const doc = job("block-lens-ip");
    const exp = doc.devices.find((d) => d.blockId === "block-exp")!;
    expect(isLensIpExpansion(doc.devices, exp)).toBe(true);
    // The head end itself is an IP Block already; the rule is for the expansion alone.
    expect(isLensIpExpansion(doc.devices, doc.devices.find((d) => d.blockId === "block-lens-ip")!)).toBe(false);
  });

  it("is not, on a LENS-2 job: that expansion hangs off the head end's relays", () => {
    const doc = job("block-lens-2");
    expect(isLensIpExpansion(doc.devices, doc.devices.find((d) => d.blockId === "block-exp")!)).toBe(false);
  });
});
