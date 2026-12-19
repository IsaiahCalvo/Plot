import { describe, expect, it } from "vitest";
import { GALAXY_CAMERAS, drawingToSvg, generateTypical, type Prim, type TypicalSpec } from "../src/document/typical-gen/index.ts";
import { SCENES } from "../src/document/typical-gen/scenes/index.ts";
import { GX_N12, GX_O1 } from "../src/document/typical-gen/presets/camera-galaxy.ts";

/** Galaxy camera typicals drawn from Schneider's lifted columns (scene-regions/gx.json). */

const LIFTED: [string, TypicalSpec][] = GALAXY_CAMERAS.map((s) => [s.scene!, s]);
const words = (p: Prim[]) => p.flatMap((q) => (q.t === "text" ? [q.s] : []));

describe("Galaxy lifted scenes", () => {
  it("all 17 Galaxy camera typicals draw from their scene", () => {
    expect(LIFTED).toHaveLength(17);
    for (const [id] of LIFTED) expect(SCENES[id], id).toBeTruthy();
  });

  it.each(LIFTED)("%s: the data says what Schneider wrote, so every word is his, in place", (id, spec) => {
    const d = generateTypical(spec).drawing;
    expect(d.lifted).toBe(d.prims.length);
    const sceneWords = SCENES[id]!.items.filter((it) => it[0] === "t").map((it) => it[3]);
    expect(words(d.prims).sort()).toEqual([...sceneWords].sort());
  });

  it.each(LIFTED)("%s: vector only, every device art box filled, nothing past the column", (id, spec) => {
    const d = generateTypical(spec).drawing;
    const sc = SCENES[id]!;
    expect(d.width).toBeCloseTo(sc.size[0], 6);
    expect(drawingToSvg(d)).not.toMatch(/<image|data:image|NaN|undefined/);
    // Maker art in his ink box ("cameraArt"), or his own picture redrawn as vector regions ("device:<part>").
    const art = d.prims.filter((p) => (p.tag === "cameraArt" || p.tag?.startsWith("device:")) && p.t === "path");
    expect(art.length).toBeGreaterThan(0);
    for (const a of sc.art) expect(art.some((p) => p.tag === "cameraArt" || p.tag === `device:${a.part}`), `${id} ${a.part}`).toBe(true);
    for (const p of art)
      if (p.t === "path")
        for (const s of p.segs) if (s[0] !== "Z") {
          const [x, y] = [s[s.length - 2] as number, s[s.length - 1] as number];
          expect(x).toBeGreaterThanOrEqual(-0.01);
          expect(x).toBeLessThanOrEqual(sc.size[0] + 0.01);
          expect(y).toBeLessThanOrEqual(sc.size[1]);
        }
  });

  it("no invented view titles, outlet callouts or revision deltas in the mounting views", () => {
    for (const [id, spec] of LIFTED) {
      const top = generateTypical(spec).drawing.prims.filter((p) => p.t === "text" && p.y < 3.6 && !p.rot);
      const said = words(top);
      for (const w of ["Common Pathway (By Others)", "Telecom Outlet (By others)", "Exterior", "Interior", "Main unit"]) expect(said, `${id} ${w}`).not.toContain(w);
      expect(said.filter((s) => /^Soffit Mounted|^Wall Mounted|^Corner Mounted|^Elevator Cab/.test(s)), id).toEqual([]);
    }
  });

  it("O1's main unit jacks are its terminals: renaming one in the terminal editor changes the drawing", () => {
    const spec: TypicalSpec = structuredClone(GX_O1);
    const unit = spec.parts.find((p) => p.kind === "mainUnit")!;
    expect(unit.terminals.map((t) => t.name)).toEqual(["Network", "Cam"]);
    unit.terminals[1] = { name: "Sensor" };
    const d = generateTypical(spec).drawing;
    expect(words(d.prims)).toContain("Sensor");
    expect(words(d.prims)).not.toContain("Cam");
  });

  it("a changed key line is set again where Schneider wrote it", () => {
    const spec: TypicalSpec = structuredClone(GX_N12);
    spec.parts.find((p) => p.id === "CAM")!.keyText = "Axis, Fixed Camera, P3248-LVE (see note 1)";
    const d = generateTypical(spec).drawing;
    expect(words(d.prims)).toContain("Axis, Fixed Camera, P3248-LVE (see note 1)");
    expect(words(d.prims)).not.toContain("Axis, Fixed Camera, P3247-LVE (see note 1)");
  });
});
