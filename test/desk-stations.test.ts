import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { defaultStencil } from "../src/document/device.ts";
import { parsePlot } from "../src/document/model.ts";
import { layerIdForCategory, LAYER_CAMERAS, LAYER_INTERCOMS } from "../src/document/layers.ts";
import { SYMBOL_WORDS } from "../src/document/plan-symbols.ts";
import { figureElements } from "../src/document/print-figures.ts";
import { figureSvg } from "../src/sheet/figures.ts";
import { findGear, swapsFor } from "../src/document/wall-fields/catalog.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { saveNewPlot } from "../src/document/files.ts";
import { runCommand } from "../src/agent/commands.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";

/**
 * Davion gap 7: Verkada's calculator BOM holds an iPad desk station
 * (ACCX-TBL-3 on ACCX-TBL-STD-1), a VX52 viewing station and a 1500 VA UPS on
 * a wall shelf. Plot had no Block or box for any of them.
 */

describe("desk and viewing station Blocks", () => {
  it("a new job has DS and VS, on the Intercoms and Cameras Layers, with their own words", () => {
    const stencil = defaultStencil();
    const ds = stencil.blocks.find((b) => b.id === "block-ds")!;
    const vs = stencil.blocks.find((b) => b.id === "block-vs")!;
    expect([ds.name, ds.figure, vs.name, vs.figure]).toEqual(["DS", "deskStation", "VS", "viewingStation"]);
    expect(layerIdForCategory(ds.categoryId)).toBe(LAYER_INTERCOMS);
    expect(layerIdForCategory(vs.categoryId)).toBe(LAYER_CAMERAS);
    expect([SYMBOL_WORDS.deskStation, SYMBOL_WORDS.viewingStation]).toEqual(["Intercom desk station", "Video viewing station"]);
  });

  it("a job saved before them gets them when it opens", () => {
    const doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
    expect(doc.stencil.blocks.map((b) => b.id)).toEqual(expect.arrayContaining(["block-ds", "block-vs"]));
  });

  it("draws the iPad landscape at its 9.79 x 7.07 in, and the monitor 16:9 with the square VX52, in both sets and on paper", () => {
    for (const style of ["edc", "line"] as const) {
      const ds = figureSvg("deskStation", "", style);
      // The iPad's body: 16 wide, 11.6 tall, 1.38 to 1 as Apple's 247.6 x 178.5 mm.
      expect(ds).toContain('width="16" height="11.6"');
      expect(16 / 11.6).toBeCloseTo(247.6 / 178.5, 1);
      const vs = figureSvg("viewingStation", "", style);
      expect(vs).toContain('width="19" height="10.7"');
      expect(19 / 10.7).toBeCloseTo(16 / 9, 1);
      // The VX52 is square, 3.9 x 3.9 in.
      expect(vs).toContain('width="4.2" height="4.2"');
      expect(figureElements("deskStation", style).length).toBeGreaterThan(2);
      expect(figureElements("viewingStation", style).length).toBeGreaterThan(3);
    }
  });
});

describe("a UPS on a wall shelf", () => {
  it("is APC's SMT1500C at the maker's size and rating, and swaps only with wall UPSs", () => {
    const eq = findGear("smt1500c")!;
    expect([eq.id, eq.kind, eq.units, eq.size, eq.outputVa]).toEqual(["UPSW", "ups", undefined, { h: 8.62, w: 6.73, d: 17.28 }, 1440]);
    expect(swapsFor({ kind: "ups", units: 2 }).map((one) => one.id)).not.toContain("UPSW");
    // EDC's LENSUPS1500 shelf UPS (UPSE, KAL-737) is a wall UPS too; Isaiah OK'd listing it here, 2026-11-17.
    expect(swapsFor({ kind: "ups" }).map((one) => one.id)).toEqual(["UPSW", "UPSE"]);
  });

  it("plot gear add puts it on the plywood on a shelf with no conduit, and a rack UPS refuses it in plain words", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-shelf-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")), path: path.join(root, "School", "School.plt") });
      const added = await runCommand(root, ["gear", "add", "School", "MDF", "UPSW"]);
      expect(added.ok).toBe(true);
      const doc = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      const mdf = wallFieldPlan(doc).gear.find((g) => g.closet.key === "closet-mdf")!;
      const ups = mdf.wall.find((g) => g.partNumber === "SMT1500C")!;
      expect(ups.tag).toBe("UPS-2");
      expect(mdf.rack!.items.some((g) => g.partNumber === "SMT1500C")).toBe(false);
      const prims = wallFieldSet(doc).columns.filter((c) => c.closetKey === "closet-mdf").flatMap((c) => c.column.drawing.prims);
      const box = prims.find((p) => p.t === "rect" && (p as { tag?: string }).tag === `gear:${ups.key}`) as unknown as { x: number; y: number; w: number; h: number };
      const shelf = prims.filter((p) => (p as { tag?: string }).tag === "shelf");
      // A board and two brackets, each bracket a leg and a brace.
      expect(shelf.length).toBe(5);
      const board = shelf.find((p) => p.t === "rect") as unknown as { x: number; y: number; w: number };
      expect(board.y).toBeCloseTo(box.y + box.h, 6);
      expect(board.x).toBeLessThan(box.x);
      expect(board.x + board.w).toBeGreaterThan(box.x + box.w);
      // No nipple leaves the UPS's top.
      const nipples = prims.filter((p) => p.t === "line" && (p as { tag?: string }).tag === "nipple") as unknown as { x1: number; y1: number }[];
      expect(nipples.some((n) => n.x1 > box.x && n.x1 < box.x + box.w && Math.abs(n.y1 - box.y) < 1e-6)).toBe(false);
      const refused = await runCommand(root, ["gear", "set", "School", "MDF", "UPS-1", "--model", "UPSW"]);
      expect(refused.ok).toBe(false);
      expect(refused.ok ? "" : refused.error).toMatch(/goes in a rack|doesn't go in the rack/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});

describe("what they bring home", () => {
  it("the Wi-Fi iPad takes no patch port; the VX52 takes one CAT6", async () => {
    const { homeRunsOf } = await import("../src/document/wall-fields/closets.ts");
    const stencil = defaultStencil();
    const device = (blockId: string) => ({ id: "x", blockId }) as never;
    expect(homeRunsOf({ stencil, cableTypes: [] }, device("block-ds"))).toEqual([]);
    expect(homeRunsOf({ stencil, cableTypes: [] }, device("block-vs"))).toEqual([{ code: "A1", count: 1 }]);
  });
});
