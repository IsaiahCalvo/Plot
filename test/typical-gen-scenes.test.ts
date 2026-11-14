import { describe, expect, it } from "vitest";
import {
  CAMERA_N1,
  COLUMBIA_CAMERAS,
  EDC_CAMERAS,
  ROCK_CENTER_CAMERAS,
  drawingToSvg,
  findCollisions,
  generateTypical,
  type Prim,
  type TypicalSpec,
} from "../src/document/typical-gen/index.ts";
import { SCENES } from "../src/document/typical-gen/scenes/index.ts";
import { EDC_N3 } from "../src/document/typical-gen/presets/camera-library.ts";
import { RC_N2 } from "../src/document/typical-gen/presets/camera-rock-center.ts";
import { COL_N3 } from "../src/document/typical-gen/presets/camera-columbia.ts";

/** Lifted scenes (scene-typical.ts): Schneider's column by construction, words bound to the typical's data. */

const LIFTED: [string, TypicalSpec][] = [CAMERA_N1, ...ROCK_CENTER_CAMERAS, ...COLUMBIA_CAMERAS].map((s) => [s.scene!, s]);
const words = (p: Prim[]) => p.flatMap((q) => (q.t === "text" ? [q.s] : []));

describe("lifted scenes", () => {
  it("every Rock Center and Columbia camera typical (and N1) draws from its scene", () => {
    expect(LIFTED).toHaveLength(17);
    for (const [id] of LIFTED) expect(SCENES[id], id).toBeTruthy();
  });

  it.each(LIFTED)("%s: the data says what Schneider wrote, so every word is his, in place", (id, spec) => {
    const d = generateTypical(spec).drawing;
    expect(d.lifted).toBe(d.prims.length);
    const sceneWords = SCENES[id]!.items.filter((it) => it[0] === "t").map((it) => it[3]);
    expect(words(d.prims).sort()).toEqual([...sceneWords].sort());
  });

  it.each(LIFTED)("%s: vector only, sized to Schneider's column", (id, spec) => {
    const d = generateTypical(spec).drawing;
    expect(d.width).toBeCloseTo(SCENES[id]!.size[0], 6);
    expect(drawingToSvg(d)).not.toMatch(/<image|data:image|NaN|undefined/);
  });

  it("a device swap keeps the construction and changes only the device art and its words", () => {
    const a = generateTypical(RC_N2).drawing.prims;
    const b = generateTypical(EDC_N3).drawing.prims;
    const build = (p: Prim[]) => p.filter((q) => q.t === "path" && q.tag !== "cameraArt").length;
    expect(build(b)).toBe(build(a));
    expect(words(b)).toContain("Verkada, Fixed Dome Camera, CD43");
    expect(words(b)).not.toContain("Axis, Fixed Camera, P3265-LV");
    expect(b.filter((q) => q.tag === "cameraArt").length).toBeGreaterThan(0);
    expect(JSON.stringify(b.filter((q) => q.tag === "cameraArt"))).not.toBe(JSON.stringify(a.filter((q) => q.tag === "cameraArt")));
  });

  it("every EDC library typical stands on a lifted scene, swapped devices named", () => {
    // No Schneider page has an outdoor cable code, a fiber pole or an LPR camera, so these three
    // are generated from Columbia O2's inputs (docs/ui/build-v3/typical-gen/pole-ptz-lpr.md).
    // Q10, the LPR pole on a cellular gateway (Haledon, job 88), is generated the same way.
    const generated = new Set(["N12", "N13", "Q3", "Q10"]);
    for (const s of EDC_CAMERAS) {
      if (!generated.has(s.code)) {
        expect(s.scene, s.code).toBeTruthy();
        expect(s.sceneSwap?.length, s.code).toBeGreaterThan(0);
      }
      expect(findCollisions(generateTypical(s).drawing), s.code).toEqual([]);
    }
  });

  it("renaming a terminal in the terminal editor sets the new name where Schneider wrote the old", () => {
    const spec: TypicalSpec = structuredClone(COL_N3);
    const surge = spec.parts.find((p) => p.kind === "surgeProtector")!;
    const k = surge.terminals.findIndex((t) => t.name === "GND");
    surge.terminals[k] = { name: "PE" };
    const d = generateTypical(spec).drawing;
    expect(words(d.prims)).toContain("PE");
    expect(words(d.prims)).not.toContain("GND");
    expect(d.lifted).toBeLessThan(d.prims.length);
  });

  it("checks Plot-set words against the scene, never the scene against itself", () => {
    const spec: TypicalSpec = structuredClone(COL_N3);
    const surge = spec.parts.find((p) => p.kind === "surgeProtector")!;
    const k = surge.terminals.findIndex((t) => t.name === "GND");
    surge.terminals[k] = { name: "A terminal name far too long for the room Schneider left it" };
    const kinds = findCollisions(generateTypical(spec).drawing).map((c) => c.kind);
    expect(kinds.length).toBeGreaterThan(0);
  });

  it("a key line that wraps to more lines moves the rows under it down (YMCA O02, third look pass)", () => {
    const spec: TypicalSpec = structuredClone(RC_N2);
    spec.parts.find((p) => p.id === "CAM")!.keyText = "A very long key line that now runs right across the note and anything else beside it, ".repeat(3);
    const long = generateTypical(spec).drawing;
    expect(findCollisions(long)).toEqual([]);
  });

  it("Verdana (550 Madison) words are fitted to the width Schneider's Verdana set", () => {
    const svg = drawingToSvg({ width: 1, height: 1, prims: [{ t: "text", x: 0, y: 0.5, s: "Junction Box", size: 5, font: "verdana", len: 0.6 }] });
    expect(svg).toMatch(/textLength="0.6" lengthAdjust="spacingAndGlyphs"/);
    expect(svg).toMatch(/DejaVu Sans/);
  });
});
