import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

/** ClickUp rebuild job 128 (Bethlehem Twp, Brivo) gap 2: Brivo readers as library parts. */
describe("rebuild gap 128-2", () => {
  it("the Brivo tri-technology Smart Readers are library parts on OSDP leads", () => {
    const parts = builtinTypicalsLibrary().parts ?? [];
    const wall = parts.find((p) => p.id === "brivo-bsps-v2")!;
    expect(wall.part.productId).toBe("Brivo B-BSPS-V2-B");
    expect(wall.part.terminals.map((t) => t.role)).toEqual(["signal", "signal", "power+", "power-"]);
    expect(parts.find((p) => p.id === "brivo-bspm-v2")?.part.keyText).toMatch(/Mullion, B-BSPM-V2-B$/);
  });

  it("job 91 gap 7: the Bosch DS150i REX is a library part", () => {
    const ds = (builtinTypicalsLibrary().parts ?? []).find((p) => p.id === "bosch-ds150i")!;
    expect([ds.part.productId, ds.part.drawMa]).toEqual(["Bosch DS150i", 26]);
  });

  it("job 85: the Aiphone SBX-IDVF surface box is a library part EDC buys", () => {
    const box = (builtinTypicalsLibrary().parts ?? []).find((p) => p.id === "aiphone-sbx-idvf")!;
    expect([box.part.productId, box.part.byOthers, box.part.size.h]).toEqual(["Aiphone SBX-IDVF", false, 10.44]);
  });

  it("jobs 68 and 82: the TD33 and TD52 intercoms are library parts", () => {
    const parts = builtinTypicalsLibrary().parts ?? [];
    expect(["verkada-td33", "verkada-td52"].map((id) => parts.find((p) => p.id === id)?.part.productId)).toEqual(["Verkada TD33", "Verkada TD52"]);
  });
});
