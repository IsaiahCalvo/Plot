import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 96 (Ringwood Ryerson): a Verkada door with a QEL exit device through an EPT-10. */
describe("rebuild gaps 96", () => {
  it("library A28 draws the QEL exit device and buys the EPT-10", () => {
    const a28 = builtinTypicalsLibrary().typicals.find((t) => t.id === "lib-door-a28")!;
    expect(a28.wiring?.parts.find((p) => p.id === "LK")?.terminals.map((t) => t.name)).toContain("QEL 1");
    expect(a28.parts.find((row) => row.partNumber === "EPT-10")?.byOthers).toBe(false);
    const l4 = a28.wiring!.cables.find((c) => c.id === "L4")!;
    expect(l4.conductors.flatMap((k) => k.to.map((to) => to.terminal))).toEqual(["QEL 1", "QEL 2"]);
  });
});
