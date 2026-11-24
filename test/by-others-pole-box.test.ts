import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { generateTypical } from "../src/document/typical-gen/detail.ts";
import { parseTypical } from "../src/document/typicals-parse.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Typical } from "../src/document/typicals.ts";

/**
 * N12's pole box printed "(by others)" while its row's By others box sat empty, and ticking the box changed
 * nothing on the drawing (Isaiah, 2026-11-17). The words now live in the tick alone.
 */
const library = builtinTypicalsLibrary();
const N12 = library.typicals.find((t) => t.id === "lib-camera-vk-n12")!;
const BOX_KEY = 6;

function words(typical: Typical): string[] {
  const spec = typicalGenInput(typical)!;
  return generateTypical(spec).drawing.prims.filter((p) => p.t === "text").map((p) => (p as { s: string }).s);
}

function job(): Typical {
  const doc = applyAction({ document: createProject({ name: "Pole" }), action: { type: "copyLibraryTypical", typical: N12, cableTypes: library.cableTypes, id: "n12" } });
  return doc.typicals.find((t) => t.id === "n12")!;
}

function withBox(typical: Typical, byOthers: boolean): Typical {
  return { ...typical, parts: typical.parts.map((row) => (row.key === BOX_KEY ? { ...row, byOthers } : row)) };
}

describe("a by-others row says so with its box (N12's pole box)", () => {
  it("ships the pole box ticked, its words without (by others)", () => {
    for (const id of ["lib-camera-vk-n12", "lib-camera-vk-q3"]) {
      const row = library.typicals.find((t) => t.id === id)!.parts.find((r) => /NEMA 4X/.test(r.description))!;
      expect(row).toMatchObject({ description: "Weatherproof Junction Box, NEMA 4X", maker: "", partNumber: "", byOthers: true });
    }
  });

  it("keeps a bought part's words: the TD53 is bought, its pedestal is by others", () => {
    const row = library.typicals.find((t) => t.id === "lib-door-d2")!.parts[0]!;
    expect(row.byOthers).toBe(false);
    expect(row.description).toMatch(/pedestal \(by others\)$/);
  });

  it("prints (by others) in the key and on the box while ticked, and drops both when unticked", () => {
    const on = words(withBox(job(), true));
    expect(on.some((s) => /NEMA 4X \(by others\)/.test(s))).toBe(true);
    expect(on).toContain("Weatherproof Junction Box (by others)");
    const off = words(withBox(job(), false));
    expect(off.filter((s) => s.startsWith("Weatherproof Junction Box"))).toEqual(["Weatherproof Junction Box, NEMA 4X", "Weatherproof Junction Box"]);
  });

  it("opens an older job's row, words with (by others) and an empty box, ticked", () => {
    const old = { ...job(), parts: job().parts.map((row) => (row.key === BOX_KEY ? { ...row, description: "Weatherproof Junction Box, NEMA 4X (by others)", byOthers: false } : row)) };
    const row = parseTypical(JSON.parse(JSON.stringify(old))).parts.find((r) => r.key === BOX_KEY)!;
    expect(row).toMatchObject({ description: "Weatherproof Junction Box, NEMA 4X", byOthers: true });
  });

  it("leaves a row with a part number as it was typed", () => {
    const typed = { ...job(), parts: job().parts.map((row) => (row.key === BOX_KEY ? { ...row, description: "Box (by others)", partNumber: "X-1", byOthers: false } : row)) };
    const row = parseTypical(JSON.parse(JSON.stringify(typed))).parts.find((r) => r.key === BOX_KEY)!;
    expect(row).toMatchObject({ description: "Box (by others)", byOthers: false });
  });
});
