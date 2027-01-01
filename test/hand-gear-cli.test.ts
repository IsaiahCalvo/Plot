import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { applyAction, createProject } from "../src/document/model.ts";
import { allSheets, titleBlockScaleLabel, viewportBoxInches } from "../src/document/sheet.ts";
import { typedPartsOf } from "../src/document/hand-gear.ts";
import { freeSpot } from "../src/document/hand-gear-snap.ts";
import { partOf } from "../src/document/hand-parts.ts";

/** Slice 18: `plot hand-gear new|add|move|list` draws an owner's rack an agent can print. */

type Report = { sheet: string; boxes: { tag: string; rack?: string; u?: number; x: number }[]; current: { total: number; rows: { equipment: string; amps: number }[] }; racks: { total: number; totalLabel: string }[] };

describe("plot hand-gear", () => {
  it("draws an owner's rack with no spots given, sums its tables, moves a box to a second layout, and prints", { timeout: 180_000 }, async () => {
    const root = mkdtempSync(path.join(process.cwd(), ".plot-jobs-hand-gear-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: createProject({ name: "Test School" }), path: path.join(root, "School", "School.plt") });
      const cli = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      const made = await cli("hand-gear", "new", "School", "--title", "Owner Rack", "--scale", "3/4");
      expect(made.sheet).toBe("G01");
      for (const part of ["PLY", "RACK12", "SMX2000LVUS", "JL675A", "AC42"]) await cli("hand-gear", "add", "School", "G01", part);
      await cli("hand-gear", "add", "School", "G01", "--typed", "OWN-NVR-9", "--units", "2", "--amps", "2.5", "--maker", "Owner");
      const list = (await cli("hand-gear", "list", "School", "G01")) as unknown as Report[];
      const g = list[0]!;
      expect(g.boxes.map((b) => b.tag)).toEqual(["", "RACK-1", "UPS-1", "SW-1", "ACP-1", "EQ-1"]);
      // With no spot given, the rack gear went in the rack and the AC42 found a clear spot on the wall.
      expect(g.boxes.filter((b) => b.rack === "RACK-1").map((b) => b.tag)).toEqual(["UPS-1", "SW-1", "EQ-1"]);
      expect(g.racks[0]).toMatchObject({ total: 6, totalLabel: "Total on the UPS" });
      expect(g.current.total).toBe(7.5);
      await expect(cli("hand-gear", "add", "School", "G01", "NOPE-1")).rejects.toThrow(/Plot has no part "NOPE-1"/);
      await expect(cli("hand-gear", "move", "School", "G01", "SW-1", "--rack", "RACK-1", "--u", "12")).rejects.toThrow(/taken|past its top/);
      await cli("hand-gear", "move", "School", "G01", "SW-1", "--rack", "RACK-1", "--u", "5");
      await cli("hand-gear", "new", "School", "--title", "Second wall");
      const moved = (await cli("hand-gear", "move", "School", "G01", "ACP-1", "--to", "G02")) as { layout: Report };
      expect(moved.layout.sheet).toBe("G02");
      expect(moved.layout.boxes.map((b) => b.tag)).toEqual(["ACP-1"]);
      // The set issues with both layouts in it.
      expect(JSON.stringify(await cli("job", "issue", "School"))).toMatch(/G02/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it("finds a free spot, lists typed parts, and prints the scale in the title block", () => {
    let doc = applyAction({ document: createProject({ name: "T" }), action: { type: "addHandLayout", section: "G", kind: "wall" } });
    const id = allSheets(doc).find((s) => s.handLayout)!.id;
    doc = applyAction({ document: doc, action: { type: "addHandBox", sheetId: id, part: { id: "PLY" }, xIn: 0, yIn: 0 } });
    const sheet = allSheets(doc).find((s) => s.id === id)!;
    expect(freeSpot(sheet.handLayout!, partOf({ id: "PLY" })!, viewportBoxInches(sheet))).toEqual({ xIn: 48, yIn: 0 });
    expect(freeSpot(sheet.handLayout!, partOf({ id: "AC42" })!, viewportBoxInches(sheet))).toEqual({ xIn: 4, yIn: 4 });
    doc = applyAction({ document: doc, action: { type: "addHandBox", sheetId: id, part: { partNumber: "X-1", widthIn: 10, heightIn: 20 }, xIn: 4, yIn: 4 } });
    expect(typedPartsOf(doc).map((t) => t.partNumber)).toEqual(["X-1"]);
    expect(titleBlockScaleLabel(allSheets(doc).find((s) => s.id === id)!)).toBe(`1" = 1'-0"`);
  });
});
