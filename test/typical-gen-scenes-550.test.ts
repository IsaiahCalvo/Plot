import { describe, expect, it } from "vitest";
import { MADISON_550_CAMERAS, drawingToSvg, generateTypical, type Prim, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { SCENES } from "../src/document/typical-gen/scenes/index.ts";
import { paperFontFor } from "../src/document/paper-fonts/index.ts";

/** 550 Madison's camera typicals: Schneider's columns lifted (with the sheet's numbered notes), words bound to data. */

const LIFTED: [string, TypicalSpec][] = MADISON_550_CAMERAS.map((s) => [s.scene!, s]);
const words = (p: Prim[]) => p.flatMap((q) => (q.t === "text" ? [q.s] : []));
const R1 = MADISON_550_CAMERAS.find((s) => s.code === "R1")!;

describe("550 Madison lifted scenes", () => {
  it("all twenty draw from their own scene", () => {
    expect(LIFTED).toHaveLength(20);
    for (const [id] of LIFTED) expect(SCENES[id], id).toBeTruthy();
  });

  it.each(LIFTED)("%s: the data says what Schneider wrote, so every word is his, in place", (id, spec) => {
    const d = generateTypical(spec).drawing;
    expect(d.lifted).toBe(d.prims.length);
    const sceneWords = SCENES[id]!.items.filter((it) => it[0] === "t").map((it) => it[3]);
    expect(words(d.prims).sort()).toEqual([...sceneWords].sort());
    expect(drawingToSvg(d)).not.toMatch(/<image|data:image|NaN|undefined/);
  });

  it.each(LIFTED)("%s: every word is Verdana; the numbered notes and the 8-pin arrow are his", (_id, spec) => {
    const d = generateTypical(spec).drawing;
    const w = words(d.prims);
    expect(d.prims.filter((p) => p.t === "text").every((p) => p.t === "text" && p.font === "verdana")).toBe(true);
    expect(w).toContain("Notes:");
    expect(w.some((s) => s.startsWith("1. Final camera location"))).toBe(true);
    if (!["R1", "E1", "E2"].includes(spec.code)) expect(w).toContain("8-pin");
  });

  it("R1's \"See Note 2\" and \"See Note 3\" find numbered notes beside it", () => {
    const w = words(generateTypical(R1).drawing.prims);
    expect(w).toContain("See Note 2");
    expect(w).toContain("See Note 3");
    expect(w.some((s) => s.startsWith("2. Main camera unit"))).toBe(true);
    expect(w.some((s) => s.startsWith("3. Exact mounting location"))).toBe(true);
  });

  it("revision clouds and deltas are left off", () => {
    for (const [id] of LIFTED) {
      const big = SCENES[id]!.items.filter((it) => it[0] === "p" && (it[1].match(/C/g) ?? []).length >= 16 && !it[3]);
      expect(big.filter((it) => it[0] === "p" && !(it[4]?.tag ?? "").startsWith("device")).length, id).toBeLessThan(3);
    }
  });

  it("the terminal editor and key data still drive the drawing", () => {
    const spec: TypicalSpec = structuredClone(R1);
    spec.parts.find((p) => p.id === "CAM")!.keyText = "Axis, FA1125, Fixed Modular Sensor Network Camera";
    const w = words(generateTypical(spec).drawing.prims);
    expect(w.join(" ")).toContain("FA1125");
    expect(w.join(" ")).not.toContain("FA1105,");
  });

  it("Verdana prints in DejaVu Sans, not Liberation Sans", () => {
    expect(paperFontFor("verdana", false, false)).toBe("dejavu");
    expect(paperFontFor("verdana", true, false)).toBe("dejavu-bold");
    expect(paperFontFor("verdana", false, true)).toBe("dejavu-italic");
  });
});
