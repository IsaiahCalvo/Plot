import { describe, expect, it } from "vitest";
import { applyAction, createProject, encodeUnderlayBytes, findSheet, scheduleRowsOf } from "../src/document/index.ts";
import { deleteToast, keepDeleteChoice } from "../src/document/delete-choice.ts";
import { MIN_FIT_SCALE, titleBlockOverflows, titleFieldFit } from "../src/document/title-block-fit.ts";
import { titleBlockPrintLayout } from "../src/document/print-title-block-layout.ts";
import { makePng } from "./underlay-fixtures.ts";
import { noAutoSchedules } from "./no-auto-schedules.ts";

function placed() {
  let d = applyAction({ document: noAutoSchedules(createProject({ name: "Review 4" })), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  const png = makePng({ width: 16, height: 16, r: 0, g: 0, b: 0 });
  d = applyAction({
    document: d,
    action: { type: "placeUnderlay", sheetId: "B1", fileName: "p.png", mimeType: "image/png", bytesBase64: encodeUnderlayBytes(png), sourceWidth: 16, sourceHeight: 16 },
  });
  const blockId = "block-c";
  d = applyAction({ document: d, action: { type: "dropDevice", sheetId: "B1", blockId, xIn: 5, yIn: 4 } });
  d = applyAction({ document: d, action: { type: "drawLine", sheetId: "B1", a: { xIn: 1, yIn: 1 }, b: { xIn: 3, yIn: 1 } } });
  return d;
}

describe("Move plan (critique 4, finding 1)", () => {
  it("carries the Devices and Shapes with the Underlay", () => {
    const d = placed();
    const u = findSheet(d, "B1")!.viewport.underlay!.placement;
    const moved = applyAction({ document: d, action: { type: "movePlan", sheetId: "B1", dxIn: 0.5, dyIn: -0.25 } });
    const device = moved.devices[0]!.placement;
    expect(device.kind === "placed" && [device.xIn, device.yIn]).toEqual([5.5, 3.75]);
    const line = findSheet(moved, "B1")!.shapes[0]!.geom;
    expect(line.kind === "line" && [line.a.xIn, line.a.yIn]).toEqual([1.5, 0.75]);
    expect(findSheet(moved, "B1")!.viewport.underlay!.placement.xIn).toBeCloseTo(u.xIn + 0.5);
  });

  it("moves the Underlay alone when the work's Layers are locked", () => {
    let d = placed();
    for (const layerId of [d.devices[0]!.layerId, findSheet(d, "B1")!.shapes[0]!.layerId]) {
      d = applyAction({ document: d, action: { type: "setSheetLayerLocked", sheetId: "B1", layerId, locked: true } });
    }
    const u = findSheet(d, "B1")!.viewport.underlay!.placement;
    const moved = applyAction({ document: d, action: { type: "movePlan", sheetId: "B1", dxIn: 0.5, dyIn: 0 } });
    const device = moved.devices[0]!.placement;
    expect(device.kind === "placed" && device.xIn).toBe(5);
    expect(findSheet(moved, "B1")!.viewport.underlay!.placement.xIn).toBeCloseTo(u.xIn + 0.5);
  });
});

describe("Delete choice survives undo (critique 4, finding 5)", () => {
  it("keeps the current choice on the restored document", () => {
    const d = placed();
    const restored = { ...d, deviceDeleteMode: "resequence" as const };
    expect(keepDeleteChoice(restored, { ...d, deviceDeleteMode: "gap" }).deviceDeleteMode).toBe("gap");
  });

  it("names the Device and the renumbered tags in the toast", () => {
    const a = { id: "a", name: "C-1-02" } as never;
    const b = { id: "b", name: "C-1-03" } as never;
    const after = [{ id: "b", name: "C-1-02" }] as never;
    expect(deleteToast([a, b], after, [{ kind: "device", id: "a" }])).toBe("Deleted C-1-02 · renumbered 1 tag");
  });
});

describe("Title block shrink to fit (critique 4, finding 3)", () => {
  it("fits the firm's usual Systems Description on one line", () => {
    const fit = titleFieldFit("systemsDescription", "Security and Access Control");
    expect(fit.overflows).toBe(false);
    expect(fit.scale).toBeLessThan(1);
    expect(fit.scale).toBeGreaterThanOrEqual(MIN_FIT_SCALE);
  });

  it("prints it on one line at the fitted size, so nothing lands on Sheet in Set", () => {
    const layout = titleBlockPrintLayout({
      systemsDescription: "Security and Access Control", sheetInSet: "1 of 1", drawingSize: "Arch D", drawingNumber: "B01", drawingScale: "NTS",
      projectName: "Riverside Clinic", site: "", address: "", drawingTitle: "First Floor Security Plan", forRecord: false, revisions: [],
      companyAddress: "", companyPhone: "", companySite: "", legalLine: "",
    });
    const lines = layout.texts.filter((t) => /Security|Access|Control/.test(t.text) && !/Plan/.test(t.text));
    expect(lines).toHaveLength(1);
    expect(lines[0]!.sizePt).toBeLessThan(19.5);
  });

  it("keeps a short field at full size and lists one that cannot fit", () => {
    expect(titleFieldFit("systemsDescription", "Security").scale).toBe(1);
    let d = placed();
    d = applyAction({ document: d, action: { type: "editTitleBlockField", sheetId: "B1", edit: { field: "systemsDescription", value: "Security, Access Control, Intrusion Detection, Fire Alarm, Nurse Call, Paging and CCTV" } } });
    const sheets = d.sections.flatMap((s) => s.sheets);
    expect(titleBlockOverflows(sheets).map((o) => o.label)).toEqual(["Systems Description"]);
  });
});

describe("Door Schedule sees the architect's doors (critique 4, finding 7)", () => {
  function hardware() {
    let d = applyAction({ document: noAutoSchedules(createProject({ name: "Doors" })), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    for (const [blockId, xIn, yIn] of [["block-cr", 5, 5], ["block-dc", 5.2, 5], ["block-cr", 15, 9], ["block-dc", 25, 12]] as const) {
      d = applyAction({ document: d, action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn } });
    }
    return d;
  }

  it("makes one door row of a reader and contact that sit together", () => {
    const rows = scheduleRowsOf(hardware(), "door");
    expect(rows.map((row) => row.tag)).toEqual(["CR-1-01", "CR-1-02", "DC-1-02"]);
    expect(rows[0]).toMatchObject({ reader: "CR-1-01", contact: "DC-1-01", door: "B01 door" });
    expect(rows[1]).toMatchObject({ reader: "", contact: "" });
  });

  it("joins hardware that names the same door, wherever it sits", () => {
    let d = hardware();
    for (const name of ["CR-1-02", "DC-1-02"]) {
      const device = d.devices.find((item) => item.name === name)!;
      d = applyAction({ document: d, action: { type: "editScheduleField", deviceId: device.id, field: "door", value: "Lobby 101" } });
    }
    const rows = scheduleRowsOf(d, "door");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toMatchObject({ tag: "CR-1-02", door: "Lobby 101", reader: "CR-1-02", contact: "DC-1-02" });
  });
});
