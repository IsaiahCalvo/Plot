import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import type { Sheet } from "../src/document/sheet.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { wallFieldPlan, wallFieldSet } from "../src/document/wall-fields/columns.ts";
import { enclosureScheduleRows } from "../src/document/wall-fields/sheets.ts";
import { currentRows } from "../src/document/wall-fields/draw-tables.ts";
import { packWall } from "../src/document/wall-fields/draw-wall.ts";
import type { ClosetGear } from "../src/document/wall-fields/gear.ts";
import { addActions, byActions, findBox, hideActions, modelActions, offsetActions, resetActions } from "../src/document/wall-fields/gear-actions.ts";
import { gearKey } from "../src/document/wall-fields/gear-overrides.ts";
import { choiceKey } from "../src/document/wall-fields/closet-choices.ts";
import { overridesOnSheet, overrideRows } from "../src/document/overrides-list.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** Slice 10 of docs/ui/ux-architecture/BUILD-PLAN.md: wall layout gear overrides. */

let school: PlotDocument | null = null;
/** The sample school with fiber between its closets, so each rack has its FE-1 (a CAT6 uplink takes no fiber enclosure, Nov 9 audit). */
function fibered(doc: PlotDocument): PlotDocument {
  const n1 = doc.cableTypes.find((type) => type.code === "N1")!;
  return (doc.riser?.backbones ?? []).reduce((next, line) => applyAction({ document: next, action: { type: "editBackbone", backboneId: line.id, cables: [{ cableTypeId: n1.id, count: 1 }] } as PlotAction }), doc);
}
const sample = (): PlotDocument => (school ??= fibered(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"))));
const run = (document: PlotDocument, actions: readonly PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const mdf = (doc: PlotDocument): ClosetGear => wallFieldPlan(doc).gear.find((one) => one.closet.key === "closet-mdf")!;
const sheet = (doc: PlotDocument, id: string): Sheet => doc.sections.flatMap((s) => s.sheets).find((one) => one.id === id)!;
const words = (doc: PlotDocument, closetKey: string): string[] =>
  wallFieldSet(doc).columns.filter((c) => c.closetKey === closetKey).flatMap((c) => c.column.drawing.prims.flatMap((p) => (p.t === "text" ? [p.s] : [])));

/** Isaiah's walk: MDF's network gear by EDC, then the three changes. */
function edited(): PlotDocument {
  let doc = run(sample(), [{ type: "setClosetSetting", closetKey: "closet-mdf", network: "edc" }]);
  doc = run(doc, modelActions(mdf(doc), findBox(mdf(doc), "UPS-1"), "UPS3000"));
  doc = run(doc, byActions(mdf(doc), findBox(mdf(doc), "PDU-1"), true));
  doc = run(doc, addActions(doc, mdf(doc), "FE"));
  return doc;
}

function expectAllThree(doc: PlotDocument): void {
  const gear = mdf(doc);
  const rack = gear.rack!.items;
  const ups = rack.find((g) => g.tag === "UPS-1")!;
  expect(ups.partNumber).toBe("SMT3000RM2U");
  expect(ups.hand).toEqual(["model"]);
  expect(ups.plot?.partNumber).toBe("SMX2000LVUS");
  expect(rack.find((g) => g.tag === "PDU-1")!.byOthers).toBe(true);
  expect(rack.find((g) => g.tag === "SW-1-01")!.byOthers).toBe(false);
  const fe = rack.filter((g) => g.kind === "fiberEnclosure").map((g) => g.tag);
  expect(fe).toEqual(["FE-1", "FE-2"]);
  // The drawing, its key and its tables read the result.
  const text = words(doc, "closet-mdf");
  expect(text.some((s) => s.includes("SMT3000RM2U"))).toBe(true);
  expect(text.some((s) => s.includes("SMX2000LVUS"))).toBe(false);
  expect(text.some((s) => /AP9562.*\(by others\)/.test(s))).toBe(true);
  expect(text.some((s) => s.startsWith("FE-2"))).toBe(true);
  expect(currentRows(gear).rows.some(([name]) => name === "UPS-1, SMT3000RM2U (feeds the rack)")).toBe(true);
}

describe("wall layout gear overrides", { timeout: 60000 }, () => {
  it("swaps MDF's UPS, marks the PDU by others and adds a fiber enclosure, and G02, its tables and G01 agree", () => {
    const base = sample();
    const doc = edited();
    expectAllThree(doc);
    // Plot draws the rest as before; the rack grows a unit for FE-2 and keeps its spare.
    expect(mdf(doc).rack!.items.length).toBe(mdf(base).rack!.items.length + 1);
    expect(Object.keys(doc.overrides ?? {}).sort()).toEqual([gearKey("closet-mdf", "add#1", "box"), choiceKey("closet-mdf", "network"), gearKey("closet-mdf", "pdu", "byOthers"), gearKey("closet-mdf", "ups", "model")]);
    // G01 lists the wall's enclosures; none of the three changes is one, so it reads as before.
    expect(enclosureScheduleRows(doc)).toEqual(enclosureScheduleRows(base));
  });

  it("keeps all three changes when a door is added later, and after save and reopen", async () => {
    const doc = edited();
    const root = mkdtempSync(path.join(tmpdir(), "plot-gear-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: doc, path: path.join(root, "School", "School.plt") });
      const reply = await runCommand(root, ["device", "add", "School", "--block", "CR", "--sheet", "B01", "--at", "20,16"]);
      expect(reply.ok, reply.ok ? "" : reply.error).toBe(true);
      const after = parsePlot(readFileSync(path.join(root, "School", "School.plt"), "utf8"));
      expect(after.devices.length).toBe(doc.devices.length + 1);
      expectAllThree(after);
      expectAllThree(parsePlot(serializePlot(after)));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);

  it("lists each change on the wall layout's page card and resets them one at a time", () => {
    const doc = edited();
    const rows = overridesOnSheet(doc, sheet(doc, "G2"));
    expect(rows.map((row) => row.words).sort()).toEqual([
      "Added FE-2 in MDF (120): Leviton 5R1UD-S12",
      "By others: PDU-1 in MDF (120)",
      "Changed UPS-1 in MDF (120) to APC SMT3000RM2U",
      // Plot is sold to any contractor (fix 160; KAL-612 fix 168, set 1 replay typed --by edc); owner OK 2026-12-02.
      "Rack, switches, UPS and PDU in MDF (120): by you",
    ]);
    expect(overridesOnSheet(doc, sheet(doc, "G3"))).toEqual([]);
    expect(overrideRows(doc).every((row) => row.used)).toBe(true);
    let next = doc;
    for (const row of rows) next = run(next, [{ type: "resetOverride", key: row.key }]);
    expect(next.overrides).toBeUndefined();
    // Plot's choice for the network gear is back too, and the riser's words with it.
    const plain = sample();
    expect(next.closets).toEqual(plain.closets);
    expect(mdf(next).rack!.items.map((g) => `${g.tag}:${g.partNumber}:${g.byOthers}`)).toEqual(mdf(plain).rack!.items.map((g) => `${g.tag}:${g.partNumber}:${g.byOthers}`));
  });

  it("hides a box and shows it again, moves a box on the plywood, and G01 reads a wall box by others", () => {
    const base = sample();
    let doc = run(base, hideActions(base, mdf(base), findBox(mdf(base), "NVR-1"), true));
    expect(mdf(doc).rack!.items.some((g) => g.tag === "NVR-1")).toBe(false);
    expect(mdf(doc).hidden!.map((g) => g.tag)).toEqual(["NVR-1"]);
    expect(words(doc, "closet-mdf").some((s) => s.startsWith("NVR-1"))).toBe(false);
    doc = run(doc, hideActions(doc, mdf(doc), findBox(mdf(doc), "NVR-1"), false));
    expect(doc.overrides).toBeUndefined();
    const lps = () => packWall(mdf(doc).wall).placed.find((p) => p.item.tag === "LPS-1-01")!;
    const before = lps();
    // 4 in right: the LPS sits 5.27 in from the plywood's edge since the 18U rack shrank to the SRW18USDP and the ACP fits under it.
    doc = run(doc, offsetActions(mdf(doc), findBox(mdf(doc), "LPS-1-01"), { dxIn: 4, dyIn: 10 }));
    expect([lps().x - before.x, lps().y - before.y]).toEqual([4, 10]);
    doc = run(doc, byActions(mdf(doc), findBox(mdf(doc), "LPS-1-01"), true));
    const row = enclosureScheduleRows(doc).find((one) => one.name === "LPS-1-01")!;
    expect(row.notes).toBe("By others");
    expect(overridesOnSheet(doc, sheet(doc, "G1")).map((one) => one.words)).toEqual(["Moved LPS-1-01 in MDF (120) 4 in right, 10 in down", "By others: LPS-1-01 in MDF (120)"]);
    // Setting Plot's own value drops the change.
    doc = run(doc, offsetActions(mdf(doc), findBox(mdf(doc), "LPS-1-01"), { dxIn: 0, dyIn: 0 }));
    doc = run(doc, byActions(mdf(doc), findBox(mdf(doc), "LPS-1-01"), false));
    expect(doc.overrides).toBeUndefined();
  });

  it("names a part typed over an added box by his words on G01, not the slot's (River Edge gap 23)", () => {
    let doc = run(sample(), [{ type: "setClosetSetting", closetKey: "closet-mdf", network: "edc" }]);
    doc = run(doc, addActions(doc, mdf(doc), "AL600", "PS-1"));
    expect(enclosureScheduleRows(doc).find((one) => one.name === "PS-1")!.description).toBe("Lock Power Enclosure");
    doc = run(doc, modelActions(mdf(doc), findBox(mdf(doc), "PS-1"), { partNumber: "24 VDC Adapter", maker: "ButterflyMX", description: "Intercom adapter, 24 VDC", widthIn: 5, heightIn: 3 }));
    const row = enclosureScheduleRows(doc).find((one) => one.name === "PS-1")!;
    expect([row.description, row.partNumber]).toEqual(["ButterflyMX Intercom adapter, 24 VDC", "24 VDC Adapter"]);
  });

  it("says plainly what it can't change", () => {
    const doc = sample();
    const gear = mdf(doc);
    expect(() => modelActions(gear, findBox(gear, "ACP-1-01"), "AC62")).toThrow("ACP-1-01 is a Block on the plan. Change it there.");
    expect(() => hideActions(doc, gear, findBox(gear, "LPS-1-01"), true)).toThrow("LPS-1-01 is part of ACP-1-01, a panel on the plan. Delete or move ACP-1-01 there.");
    expect(() => modelActions(gear, findBox(gear, "LPS-1-01"), "AL175ULX")).toThrow("plot panel supply <job> ACP-1-01 LPS1 --model");
    expect(() => modelActions(gear, findBox(gear, "RACK-1-01"), "RACK12")).toThrow(/plot closet wall --rack/);
    expect(() => modelActions(gear, findBox(gear, "UPS-1"), "PDU8S")).toThrow(/is a PDU, not a UPS/);
    expect(() => offsetActions(gear, findBox(gear, "UPS-1"), { dxIn: 2, dyIn: 0 })).toThrow(/sits in the rack/);
    expect(() => addActions(doc, gear, "AC43")).toThrow(/no box "AC43" you can add/);
    expect(() => addActions(doc, gear, "FE", "FE-1")).toThrow(/already has a box FE-1/);
    expect(() => findBox(gear, "UPS-9")).toThrow(/has no box UPS-9/);
    // A part number Plot does not know draws at Plot's size.
    const typed = run(doc, modelActions(gear, findBox(gear, "UPS-1"), "Eaton 5PX1500RT2U"));
    const ups = mdf(typed).rack!.items.find((g) => g.tag === "UPS-1")!;
    expect([ups.partNumber, ups.units, ups.maker]).toEqual(["Eaton 5PX1500RT2U", 2, ""]);
    expect(resetActions(typed, "closet-mdf")).toEqual([{ type: "resetOverrides", keys: [gearKey("closet-mdf", "ups", "model")] }]);
    // An old overrides store with a value Plot can't use is ignored, not fatal.
    const odd = parsePlot(serializePlot({ ...doc, overrides: { [gearKey("closet-mdf", "ups", "model")]: { value: { id: "NOPE" }, by: "cli", at: "2026-10-04T00:00:00.000Z" } } }));
    expect(mdf(odd).rack!.items.find((g) => g.tag === "UPS-1")!.partNumber).toBe("SMX2000LVUS");
  });
});

describe("plot gear", () => {
  it("lists, sets, adds, hides and resets boxes, and closet wall takes --rack", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-gear-cli-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: sample(), path: path.join(root, "School", "School.plt") });
      const plot = async (...argv: string[]) => {
        const reply = await runCommand(root, argv);
        if (!reply.ok) throw new Error(reply.error);
        return reply.result as Record<string, unknown>;
      };
      type Box = { slot: string; tag: string; model: string; by: string; why: string; hidden?: boolean; yourChanges?: string[] };
      const boxes = async () => ((await plot("gear", "list", "School", "MDF")).closets as { boxes: Box[] }[])[0]!.boxes;
      expect((await boxes()).find((b) => b.tag === "UPS-1")).toMatchObject({ slot: "ups", model: "SMX2000LVUS", by: "others", why: "Backs up the rack" });
      await plot("closet", "wall", "School", "MDF", "--network", "edc");
      await plot("gear", "set", "School", "MDF", "UPS-1", "--model", "SMT3000RM2U");
      await plot("gear", "set", "School", "MDF", "pdu", "--by", "others");
      await plot("gear", "add", "School", "MDF", "FE");
      await plot("gear", "hide", "School", "MDF", "NVR-1");
      const list = await boxes();
      expect(list.find((b) => b.tag === "UPS-1")).toMatchObject({ model: "SMT3000RM2U", yourChanges: ["model"] });
      expect(list.find((b) => b.tag === "PDU-1")!.by).toBe("others");
      expect(list.find((b) => b.tag === "FE-2")).toMatchObject({ slot: "add#1", why: "You added it" });
      expect(list.find((b) => b.tag === "NVR-1")!.hidden).toBe(true);
      const overrides = (await plot("override", "list", "School", "--page", "G02")).overrides as { words: string }[];
      expect(overrides.length).toBe(5);
      // A furnisher asked again succeeds with nothing changed, so Amity round 5's command list runs on (owner OK 2026-12-02).
      expect(await plot("gear", "set", "School", "MDF", "PDU-1", "--by", "others")).toMatchObject({ changed: false, note: "PDU-1 is already furnished by others. Nothing changed." });
      await expect(plot("gear", "set", "School", "MDF", "ACP-1-01", "--model", "AC62")).rejects.toThrow(/on the plan/);
      await plot("gear", "hide", "School", "MDF", "FE-2");
      expect((await boxes()).some((b) => b.tag === "FE-2")).toBe(false);
      await plot("gear", "reset", "School", "MDF", "UPS-1");
      expect((await boxes()).find((b) => b.tag === "UPS-1")!.model).toBe("SMX2000LVUS");
      await plot("gear", "reset", "School", "MDF");
      await expect(plot("gear", "reset", "School", "MDF")).rejects.toThrow(/no changes of yours/);
      await plot("closet", "wall", "School", "MDF", "--rack", "18U");
      expect(((await plot("closet", "list", "School")).closets as { name: string; rack: string }[]).find((c) => c.name === "MDF")!.rack).toBe("18");
      // A true 6U wall rack (Echogear 6U, EDC rack calculator); owner OK 2026-12-02 (fix 159).
      await expect(plot("closet", "wall", "School", "MDF", "--rack", "24")).rejects.toThrow(/--rack is auto, 6, 8, 12, 18 \(wall racks\), 18f \(18U floor rack on wheels\), 25, 42 \(floor cabinets\), existing or none/);
      // St John's gap 7: a floor cabinet, the design's Tripp Lite SR25UB.
      await plot("closet", "wall", "School", "MDF", "--rack", "25");
      const cabinet = ((await plot("gear", "list", "School", "MDF")).closets as { boxes: { slot: string; model: string; where: string }[] }[])[0]!.boxes.find((b) => b.slot === "rack")!;
      expect([cabinet.model, cabinet.where]).toEqual(["SR25UB", "rack"]);
      expect(((await plot("gear", "catalog", "School")).add as { id: string }[]).map((eq) => eq.id)).toContain("UPS3000");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 120_000);
});
