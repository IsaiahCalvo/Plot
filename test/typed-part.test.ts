import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { currentRows } from "../src/document/wall-fields/draw-tables.ts";
import type { ClosetGear, GearItem } from "../src/document/wall-fields/gear.ts";
import { checkTyped, findBox, modelActions } from "../src/document/wall-fields/gear-actions.ts";
import { swapped } from "../src/document/wall-fields/gear-edit.ts";
import { overrideRows } from "../src/document/overrides-list.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** BUILD-PLAN slice 10's leftover: a part number Plot does not know, from the desk and the CLI. */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

const run = (doc: PlotDocument, actions: readonly PlotAction[]): PlotDocument => actions.reduce((next, action) => applyAction({ document: next, action }), doc);
const mdf = (doc: PlotDocument): ClosetGear => wallFieldPlan(doc).gear.find((one) => one.closet.key === "closet-mdf")!;
const ups = (doc: PlotDocument): GearItem => mdf(doc).rack!.items.find((g) => g.tag === "UPS-1")!;
const texts = (doc: PlotDocument): string[] => wallFieldSet(doc).columns.filter((c) => c.closetKey === "closet-mdf").flatMap((c) => c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])));
const EATON = { partNumber: " 5PX1500RT2U ", maker: "Eaton", description: "5PX UPS 1500VA 2U", units: 3 };

describe("a typed part number", () => {
  it("draws as a plain box with his maker, words and rack units, and prints on G02 and its tables", () => {
    const doc = run(school, modelActions(mdf(school), findBox(mdf(school), "UPS-1"), EATON));
    const box = ups(doc);
    expect([box.maker, box.partNumber, box.description, box.units, box.size.h, box.art, box.amps]).toEqual(["Eaton", "5PX1500RT2U", "5PX UPS 1500VA 2U", 3, 5.25, undefined, undefined]);
    // His words name the box; its current waits for the maker's number (Davion gap 12).
    expect([box.label, box.power]).toEqual(["5PX UPS 1500VA 2U", "Per maker"]);
    expect(box.hand).toEqual(["model"]);
    expect(texts(doc).some((s) => s.includes("Eaton 5PX1500RT2U") || s.includes("5PX1500RT2U"))).toBe(true);
    expect(texts(doc).some((s) => s.includes("SMX2000LVUS"))).toBe(false);
    expect(currentRows(mdf(doc)).rows.some(([name]) => name.includes("5PX1500RT2U"))).toBe(true);
    // The rack makes room for the extra unit.
    const used = (d: PlotDocument) => mdf(d).rack!.items.reduce((sum, g) => sum + (g.units ?? 0), 0);
    expect(used(doc)).toBe(used(school) + 1);
    expect(overrideRows(doc).map((row) => row.words)).toEqual(["Changed UPS-1 in MDF (120) to Eaton 5PX1500RT2U"]);
    // Save and reopen keep it; the same part again changes nothing.
    const back = parsePlot(serializePlot(doc));
    expect(ups(back)).toMatchObject({ maker: "Eaton", partNumber: "5PX1500RT2U", units: 3 });
    expect(modelActions(mdf(back), findBox(mdf(back), "UPS-1"), EATON)).toEqual([]);
  });

  it("keeps Plot's size when he leaves it, and a catalog part typed bare is the catalog box", () => {
    const plain = run(school, modelActions(mdf(school), findBox(mdf(school), "UPS-1"), { partNumber: "Eaton 9PX", units: 2 }));
    expect(ups(plain).units).toBe(2);
    expect(plain.overrides?.["wall/closet-mdf/ups/model"]?.value).toEqual({ partNumber: "Eaton 9PX" });
    const known = run(school, modelActions(mdf(school), findBox(mdf(school), "UPS-1"), { partNumber: "SMT3000RM2U" }));
    expect(known.overrides?.["wall/closet-mdf/ups/model"]?.value).toEqual({ id: "UPS3000" });
  });

  it("refuses bad input in plain words", () => {
    const gear = mdf(school);
    const row = findBox(gear, "UPS-1");
    expect(() => modelActions(gear, row, { partNumber: "" })).toThrow("Type the part number. It can't be blank.");
    expect(() => modelActions(gear, row, { partNumber: "    " })).toThrow("Type the part number. It can't be blank.");
    expect(() => modelActions(gear, row, { partNumber: "X", units: 0 })).toThrow("A box in the rack takes 1 to 12 rack units, in whole units.");
    expect(() => modelActions(gear, row, { partNumber: "X", units: 400 })).toThrow(/1 to 12 rack units/);
    expect(() => modelActions(gear, row, { partNumber: "X", units: Number.NaN })).toThrow(/1 to 12 rack units/);
    expect(() => modelActions(gear, row, { partNumber: "X", units: 1.5 })).toThrow(/whole units/);
    expect(() => modelActions(gear, row, { partNumber: "X", widthIn: 10 })).toThrow("UPS-1 sits in the rack, so give its size in rack units, not inches.");
    expect(() => modelActions(gear, row, { partNumber: "X".repeat(81) })).toThrow(/80 characters or fewer/);
    expect(() => modelActions(gear, row, { partNumber: "X", description: "Y".repeat(61) })).toThrow(/description to 60/);
    expect(() => modelActions(gear, findBox(gear, "ACP-1-01"), { partNumber: "X" })).toThrow(/Device on the plan/);
  });

  it("takes a wall box's width and height in inches, from 1 to 96", () => {
    const wall = { ...ups(school), units: undefined, size: { h: 12, w: 10, d: 4 }, tag: "AP-1", label: "Alarm Panel", kind: "alarmPanel" } as unknown as GearItem;
    expect(checkTyped(wall, { partNumber: "DSC HS2064", widthIn: 11, heightIn: 12 })).toEqual({ partNumber: "DSC HS2064", widthIn: 11 });
    expect(swapped(wall, { partNumber: "DSC HS2064", maker: "DSC", widthIn: 11 })!.size).toEqual({ h: 12, w: 11, d: 4 });
    expect(() => checkTyped(wall, { partNumber: "X", widthIn: 0 })).toThrow("Give a width from 1 to 96 in.");
    expect(() => checkTyped(wall, { partNumber: "X", heightIn: 5000 })).toThrow("Give a height from 1 to 96 in.");
    expect(() => checkTyped(wall, { partNumber: "X", heightIn: Number.NaN })).toThrow("Give a height from 1 to 96 in.");
    expect(() => checkTyped(wall, { partNumber: "X", units: 2 })).toThrow("AP-1 hangs on the plywood, so give its width and height in inches, not rack units.");
  });

  it("plot gear set takes --maker, --description, --units and --amps with a typed --model, and changes a typed box without it", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-typed-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: school, path: path.join(root, "School", "School.plt") });
      const plot = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      await plot("gear", "set", "School", "MDF", "UPS-1", "--model", "5PX1500RT2U", "--maker", "Eaton", "--description", "5PX UPS 1500VA 2U", "--units", "3");
      const doc = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      expect(ups(doc)).toMatchObject({ maker: "Eaton", partNumber: "5PX1500RT2U", units: 3 });
      await expect(plot("gear", "set", "School", "MDF", "UPS-1", "--model", "X", "--units", "0")).rejects.toThrow(/1 to 12 rack units/);
      // A box already typed takes --amps or --description alone; a catalog box needs --model.
      await plot("gear", "set", "School", "MDF", "UPS-1", "--amps", "12.5");
      const amped = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      expect(ups(amped)).toMatchObject({ maker: "Eaton", partNumber: "5PX1500RT2U", units: 3, amps: 12.5 });
      await expect(plot("gear", "set", "School", "MDF", "UPS-1", "--amps", "12.5")).rejects.toThrow(/already reads that way/);
      await expect(plot("gear", "set", "School", "MDF", "UPS-1", "--amps", "200")).rejects.toThrow(/0 to 80/);
      await expect(plot("gear", "set", "School", "MDF", "PDU-1", "--maker", "Eaton")).rejects.toThrow(/give --model/);
      // A typed part takes new words and a new furnisher without --model again (Davion gap 13).
      await plot("gear", "set", "School", "MDF", "UPS-1", "--description", "UPS 1500VA online", "--by", "others");
      const renamed = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      expect(ups(renamed)).toMatchObject({ maker: "Eaton", partNumber: "5PX1500RT2U", description: "UPS 1500VA online", units: 3 });
      // Back on Plot's pick, words alone have no part number to describe.
      await plot("gear", "set", "School", "MDF", "UPS-1", "--model", "plot");
      await expect(plot("gear", "set", "School", "MDF", "UPS-1", "--maker", "Eaton")).rejects.toThrow(/give --model/);
      await expect(plot("gear", "set", "School", "MDF", "UPS-1", "--model", "X", "--size", "big")).rejects.toThrow(/width x height/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
