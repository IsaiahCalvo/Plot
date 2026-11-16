// KAL-670: what blind tests 03 (Del Campo, i-PRO), 04 (Amity, LENS-3) and 05 (NWR7, LENSSPKR2) found Plot lacked.
import { describe, expect, it } from "vitest";
import { catalogProduct } from "../src/document/typical-gen/presets/camera-swap.ts";
import { lensForModel } from "../src/document/typical-gen/camera-lens.ts";
import { IPRO_CAMERA_BLOCK_IDS, defaultStencil } from "../src/document/device.ts";
import { IPRO_CAMERA_BLOCKS } from "../src/document/typicals-builtin-cameras.ts";
import { findBlockRef } from "../src/agent/refs.ts";
import { applyAction, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { edcSoldAs, productNamedIn } from "../src/document/systems/products.ts";
import { lensDevices } from "../src/document/systems/lens-roles.ts";
import { lensRiser } from "../src/document/systems/lens-riser.ts";
import { lensWall } from "../src/document/gear-model/lens-head.ts";
import { closetsOf } from "../src/document/wall-fields/closets.ts";
import { setScheduleOf } from "../src/document/set-schedules/index.ts";
import { blockPlainName } from "../src/document/block-words.ts";

const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (blockId: string, xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 }) as PlotAction;
const model = (doc: PlotDocument, index: number, value: string): PlotDocument => act(doc, { type: "editScheduleField", deviceId: doc.devices[index]!.id, field: "model", value } as PlotAction);
const blockRows = (doc: PlotDocument) => bomSchedule(doc).groups.find((group) => group.heading === "Blocks")!.rows.map((row) => row.cells);

describe("i-PRO WV-S4576LA and WV-S32402-F2L (blind test 03)", () => {
  it("knows the S32402-F2L as an indoor compact dome with its data sheet power and lens", () => {
    const cam = catalogProduct("WV-S32402-F2L")!;
    expect(cam.power).toBe("802.3af Class 0, 8.6 W");
    expect(cam.exterior ?? false).toBe(false);
    expect(lensForModel("i-PRO WV-S32402-F2L")).toBeTruthy();
    expect(catalogProduct("WV-QJB502A-W")?.what).toBe("Base Bracket");
  });

  it("gives each a Block whose Typical draws that camera", () => {
    for (const model of ["WV-S4576LA", "WV-S32402-F2L"]) {
      const block = IPRO_CAMERA_BLOCK_IDS.find(([, m]) => m === model);
      expect(block, model).toBeTruthy();
      const typical = IPRO_CAMERA_BLOCKS.find((b) => b.model === model)!;
      expect(typical.blockId).toBe(block![0]);
      expect(typical.spec.parts.find((p) => p.id === "CAM")?.keyText ?? "").toContain(model);
    }
  });

  it("hangs the S32402-F2L from an indoor ceiling on its QJB502A-W, with no surge protector", () => {
    const spec = IPRO_CAMERA_BLOCKS.find((b) => b.model === "WV-S32402-F2L")!.spec;
    expect(spec.code).toBe("N40");
    const views = (spec.context as { views?: { mount: string; exterior?: boolean }[] }).views ?? [];
    expect(views.map((v) => v.mount)).toEqual(["surface"]);
    expect(views.some((v) => v.exterior)).toBe(false);
    expect(spec.parts.map((p) => p.keyText ?? "").join(" ")).toContain("WV-QJB502A-W");
    expect(JSON.stringify(spec.parts)).not.toMatch(/ditek|surge/i);
  });

  it("finds an i-PRO or Hanwha Block by its bare model, as a Verkada one", () => {
    const document = { stencil: defaultStencil() } as Parameters<typeof findBlockRef>[0];
    expect(findBlockRef(document, "WV-S32402-F2L").name).toBe("i-PRO WV-S32402-F2L");
    expect(findBlockRef(document, "wv-s4576la").name).toBe("i-PRO WV-S4576LA");
    expect(findBlockRef(document, "WV-S4576L").name).toBe("i-PRO WV-S4576L");
    expect(findBlockRef(document, "QNV-C8083R").name).toBe("Hanwha QNV-C8083R");
    expect(findBlockRef(document, "CD53").name).toBe("Verkada CD53");
  });
});

describe("LENSSPKR2 is Bogen's S86T725PG8WVR (blind test 05)", () => {
  it("knows EDC's number, the survey tool's BOG- name and Bogen's part as one speaker", () => {
    expect(edcSoldAs("LENSSPKR2")).toMatchObject({ maker: "Bogen", model: "S86T725PG8WVR", edcPart: "LENSSPKR2" });
    expect(edcSoldAs("BOG-S86T725PG8WVR")?.edcPart).toBe("LENSSPKR2");
    expect(productNamedIn("Bogen S86T725PG8WVR")?.edcPart).toBe("LENSSPKR2");
    // EDC's own stock with no maker part stays EDC's: LENSSPKR8 is the wall speaker (NWR7 notes, Specialty Steel calculator).
    expect(edcSoldAs("LENSSPKR8")).toBeNull();
    expect(productNamedIn("LENSSPKR8")?.maker).toBe("Eastern DataComm");
  });

  it("buys Bogen's part and still names EDC's number on the Bill of Materials", () => {
    let doc = act(newProjectDocument({ name: "Add-on" }), drop("block-spk", 3), drop("block-spk", 5));
    doc = model(doc, 0, "LENSSPKR2");
    doc = model(doc, 1, "LENSSPKR2");
    const row = blockRows(doc).find((cells) => cells[4] === "S86T725PG8WVR")!;
    expect(row).toBeTruthy();
    expect(row[2]).toContain("EDC LENSSPKR2");
    expect(row[3]).toBe("Bogen");
    expect(row[5]).toBe("2");
  });
});

describe("LENS-3 (blind test 04, Amity Orange)", () => {
  const orange = (): PlotDocument => {
    let doc = act(newProjectDocument({ name: "Orange" }), drop("block-lens-3", 2), drop("block-st-i", 4), drop("block-lens3-wr", 6), drop("block-lens3-wr", 7), drop("block-lens3-horn", 8), drop("block-lens3-solar", 9), drop("block-lens3-ant", 10));
    doc = model(doc, 3, "LENSWRO1");
    return doc;
  };

  it("is the LENS-2 board with the wireless base station: same strobe circuits, its own name", () => {
    const doc = orange();
    expect(lensDevices(doc).find((x) => x.device.blockId === "block-lens-3")?.role).toBe("head2");
    const riser = lensRiser(doc);
    expect(riser.title).toBe("LENS-3 Riser");
    expect(riser.boxes.find((b) => b.id === "head")?.text).toContain("LENS-3 Controller");
    const wall = lensWall(doc as never, closetsOf(doc as never))!;
    expect(wall.boxes[0]!.equipment.partNumber).toBe("LENSBASE3A");
    const head = setScheduleOf(doc as never, "lens").groups[0]!.rows[0]!.cells;
    expect(head.slice(3, 7)).toEqual(["LENS-3 Controller and Wireless Base Station", "Eastern DataComm", "LENS-3", "LENSBASE3A"]);
  });

  it("buys each wireless part by EDC's number, and names the choices where the quote sells more than one", () => {
    const rows = blockRows(orange());
    const part = (block: string) => rows.filter((cells) => cells[0] === block).map((cells) => [cells[2], cells[4]]);
    expect(part("LENS-3")).toEqual([["LENS-3 Controller Cabinet with Wireless Notification Base Station", "LENSBASE3A"]]);
    expect(part("WHN")).toEqual([["LENS-3 Wireless Horn Speaker (Indoor/Outdoor)", "LENSHORN1"]]);
    expect(part("ANT")).toEqual([["LENS-3 Large Antenna Assembly", "LENSANTEXT"]]);
    expect(part("WR")).toContainEqual(["LENS-3 Outdoor RF Receiver", "LENSWRO1"]);
    expect(part("WR")).toContainEqual(["LENS-3 RF Receiver, model to pick: LENSWRI1, LENSWRO1, LENSWRPAG", ""]);
    expect(part("SPC")).toEqual([["LENS-3 Solar Panel Charger, model to pick: LENSSP1, LENSSP3", ""]]);
    const parts = bomSchedule(orange()).groups.flatMap((group) => group.rows.map((row) => row.cells[4]));
    expect(parts).toContain("LENSINTTEL3");
    expect(parts).not.toContain("LENSINTTEL2");
  });

  it("reads each wireless Block by its job on the Legend", () => {
    const blocks = defaultStencil().blocks;
    const word = (id: string) => { const block = blocks.find((b) => b.id === id)!; return blockPlainName(block, block.name); };
    expect([word("block-lens3-wr"), word("block-lens3-horn"), word("block-lens3-solar"), word("block-lens3-ant")]).toEqual(["LENS-3 RF Receiver", "LENS-3 Wireless Horn", "LENS-3 Solar Panel Charger", "LENS-3 Antenna"]);
  });
});

describe("the Nyquist phone Amity's paging quote sold (blind test 04)", () => {
  it("reads EDC's LENSNQPHONB as Bogen's NQ-T1000", () => {
    expect(edcSoldAs("LENSNQPHONB")).toMatchObject({ maker: "Bogen", model: "NQ-T1000", poeW: 6.49 });
    expect(productNamedIn("NQ-T1000")?.edcPart).toBe("LENSNQPHONB");
  });
});
