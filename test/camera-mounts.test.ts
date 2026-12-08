import path from "node:path";
import { describe, expect, it } from "vitest";
import { readPlot } from "../src/document/plot-store.ts";
import { cameraSchedule, cameraTypeWord, wallTypeWord } from "../src/document/set-schedules/camera.ts";
import { legendSymbolRows } from "../src/document/front-data.ts";
import { typicalIsOutdoor } from "../src/document/plan-symbols.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { EDC_MOUNT_CAMERAS, EDC_N16, EDC_R7, EDC_R8, EDC_R9 } from "../src/document/typical-gen/presets/camera-mounts.ts";
import type { Typical } from "../src/document/typicals.ts";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";

/** Verkada's wall, corner and junction box mounts (Davion plant BOM, 2026-11-02): N16, R7, R8, R9. */

const library = builtinTypicalsLibrary().typicals;
const byCode = (code: string): Typical => library.find((t) => t.library?.id === `lib-camera-vk-${code.toLowerCase()}`)!;

const words = (typical: Typical): string => {
  const result = generatedColumn(typical);
  if (!result?.ok) throw new Error(result ? result.reason : "no column");
  return result.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])).join(" | ");
};

describe("the mount Typicals in the EDC library", () => {
  it("ships N16, N18, R7, R8 and R9, each drawn, naming every part as Verkada does", () => {
    expect(EDC_MOUNT_CAMERAS.map((s) => s.code).slice(0, 5)).toEqual(["N16", "N18", "R7", "R8", "R9"]);
    const keys: Record<string, string[]> = {
      N16: ["Verkada, Outdoor Dome Camera, CD43-E", "Verkada, L-Bracket Mount, ACC-MNT-LBRAC-1"],
      R7: ["Verkada, Dual-Sensor Camera, CY53-E", "Verkada, Junction Box Mount, ACC-MNT-YJBOX-1"],
      R8: ["Verkada, Dual-Sensor Camera, CY53-E", "ACC-MNT-YPEND-1", "Verkada, Arm Mount, ACC-MNT-ARM-1", "Verkada, Corner Mount, ACC-MNT-CORNER-1"],
      R9: ["Verkada, Multisensor Camera, CH53-E", "ACC-MNT-HPEND-1", "Verkada, Large Arm Mount, ACC-MNT-XLARM-1"],
    };
    for (const [code, want] of Object.entries(keys)) {
      const typical = byCode(code);
      expect(typical.drawing.kind, code).toBe("generated");
      const text = words(typical);
      for (const word of want) expect(text, code).toContain(word);
      expect(typicalIsOutdoor(typical), code).toBe(true);
    }
  });

  it("keys a one-mount Typical 1, 2, 3 with no pendant row left", () => {
    for (const spec of [EDC_N16, EDC_R7]) {
      expect(spec.parts.map((p) => p.id)).not.toContain("MK1");
      const text = words(byCode(spec.code));
      expect(text).not.toContain("Pendant");
      expect(text).toContain("Junction Box (See Note 2)");
    }
  });

  it("joins each stack where Verkada's guides say: the dome under the L-bracket, caps on the arms", () => {
    expect(EDC_N16.sceneStack?.parts).toEqual(["MK2", "CAM"]);
    expect(EDC_N16.parts.find((p) => p.id === "CAM")?.art).toBe("vkCD43Ebare");
    expect(EDC_R7.parts.find((p) => p.id === "CAM")?.art).toBe("vkCY53Ewall");
    expect(EDC_R8.sceneStack?.parts).toEqual(["MK3", "MK2", "MK1", "CAM"]);
    expect(EDC_R9.sceneStack?.parts).toEqual(["MK2", "MK1", "CAM"]);
  });
});

describe("camera schedule words", () => {
  it("names every camera type in one word, never a Typical's title", () => {
    expect(cameraTypeWord("Verkada Dual-Sensor – Wall Arm Dual-Sensor Camera")).toBe("Dual-sensor");
    expect(cameraTypeWord("Verkada Multisensor – Pendant Multisensor Camera")).toBe("Multisensor");
    expect(cameraTypeWord("Verkada Fixed Dome – Pendant Fixed Dome Camera")).toBe("Fixed");
  });

  it("reads a wall type only when the Typical names one", () => {
    expect(wallTypeWord("Concrete Wall")).toBe("Concrete");
    expect(wallTypeWord("on a CMU wall")).toBe("Masonry");
    expect(wallTypeWord("Verkada Dual-Sensor – Wall Arm")).toBe("");
    expect(wallTypeWord("gypsum or concrete wall")).toBe("");
  });
});

describe("a Davion-style job", () => {
  const cli = useJob(async ({ ok }) => {
    await ok("device", "add", JOB, "--block", "CD43", "--sheet", "B01", "--at", "6,4", "--typical", "N16");
    await ok("device", "add", JOB, "--block", "CY53", "--sheet", "B01", "--at", "10,4", "--typical", "R7");
    await ok("device", "add", JOB, "--block", "CY53", "--sheet", "B01", "--at", "14,4", "--typical", "R8");
    await ok("device", "add", JOB, "--block", "CH53", "--sheet", "B01", "--at", "18,4", "--typical", "R9");
    await ok("device", "add", JOB, "--block", "CY53", "--sheet", "B01", "--at", "10,8");
    await ok("device", "add", JOB, "--block", "CD43", "--sheet", "B01", "--at", "6,8");
  });

  it("passes the checker and prints exterior, Wall and one type word on the camera schedule", async () => {
    expect((await cli.ok("check", JOB)).pass).toBe(true);
    const doc = readPlot(path.join(cli.root(), FILE)).document;
    const table = cameraSchedule(doc as never);
    const col = (label: string) => table.columns.findIndex((c) => c.header === label);
    const rows = table.groups.flatMap((g) => g.rows).map((r) => r.cells);
    const cell = (row: number, label: string) => rows[row]![col(label)];
    // C-1-01 to C-1-04 on the new mounts, C-1-05 R2 (wall arm), C-1-06 the CD43's own N1.
    expect(rows.map((_, i) => cell(i, "In/Out"))).toEqual(["Outdoor", "Outdoor", "Outdoor", "Outdoor", "Outdoor", "Indoor"]);
    expect(rows.map((_, i) => cell(i, "Surface"))).toEqual(["Wall", "Wall", "Wall", "Wall", "Wall", "Ceiling"]);
    expect(rows.map((_, i) => cell(i, "Camera Type"))).toEqual(["Fixed", "Dual-sensor", "Dual-sensor", "Multisensor", "Dual-sensor", "Fixed"]);
    expect(rows.map((_, i) => cell(i, "Block Description"))).toEqual(["Dome Camera", "Dual-Sensor Camera", "Dual-Sensor Camera", "Multisensor Camera", "Dual-Sensor Camera", "Dome Camera"]);
    expect(cell(0, "Camera Part Number")).toBe("CD43-E");
  });

  it("prints the CD43 Block on the L-bracket as an exterior dome in the Legend", () => {
    const doc = readPlot(path.join(cli.root(), FILE)).document;
    const names = legendSymbolRows(doc as never).rows.map((row) => row.name);
    expect(names).toContain("Fixed camera, exterior (CD43-E)");
    // #707 gave fixed domes their own Legend name (#843).
    expect(names).toContain("Fixed dome camera, interior (CD43)");
  });
});
