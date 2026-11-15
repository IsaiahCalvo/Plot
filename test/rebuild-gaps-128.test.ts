import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 128 (Bethlehem Twp, Brivo) gap 2: Brivo readers as library parts. */
describe("rebuild gap 128-2", () => {
  it("the Brivo tri-technology Smart Readers are library parts on OSDP leads", () => {
    const parts = builtinTypicalsLibrary().parts;
    const wall = parts.find((p) => p.id === "brivo-bsps-v2")!;
    expect(wall.part.productId).toBe("Brivo B-BSPS-V2-B");
    expect(wall.part.terminals.map((t) => t.role)).toEqual(["signal", "signal", "power+", "power-"]);
    expect(parts.find((p) => p.id === "brivo-bspm-v2")?.part.keyText).toMatch(/Mullion, B-BSPM-V2-B$/);
  });
});
