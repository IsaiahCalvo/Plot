import { applyAction } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { findSheet } from "../src/document/sheet.ts";
import { cameraView } from "../src/document/set-schedules/camera.ts";
import { bomSchedule } from "../src/document/set-schedules/bom.ts";
import { printedTagOverlaps } from "../src/document/print-devices.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { BUILTIN_PAGING_MUTE } from "../src/document/typicals-builtin-av.ts";
import { describe, expect, it } from "vitest";
import { checkTypicalSpec } from "../src/agent/check.ts";
import { defaultCableTypes, onDemandCableTypes } from "../src/document/cable-types.ts";
import { BUILTIN_AV_ROOM, BUILTIN_MEDIA, BUILTIN_OUTDOOR_AP } from "../src/document/typicals-builtin-media.ts";

describe("construction release media details", () => {
  it.each([...BUILTIN_MEDIA, BUILTIN_OUTDOOR_AP, BUILTIN_AV_ROOM, BUILTIN_PAGING_MUTE])("draws and checks $subtitle", (typical) => {
    const report = checkTypicalSpec(typical.wiring!);
    expect(report.pass, JSON.stringify(report)).toBe(true);
    expect(typical.parts.filter((part) => !part.byOthers).every((part) => part.partNumber)).toBe(true);
    expect(typical.parts.filter((part) => !part.byOthers).length).toBeGreaterThanOrEqual(2);
    const cables = new Set([...defaultCableTypes(), ...onDemandCableTypes()].map((item) => item.id));
    expect(typical.defaultCable.kind).toBe("list");
    if (typical.defaultCable.kind === "list") {
      expect(typical.defaultCable.items.every((item) => cables.has(item.cableTypeId))).toBe(true);
    }
  });

  it.each([["M92", "cable-n3"], ["M93", "cable-n1"], ["M94", "cable-n4"]])("%s counts only the fiber backbone as a field run", (code, cableTypeId) => {
    const typical = BUILTIN_MEDIA.find((item) => item.wiring?.code === code)!;
    expect(typical.defaultCable).toEqual({ kind: "list", items: [{ cableTypeId, count: 1 }] });
  });

  it("provides distinct legend codes for each cable choice", () => {
    const codes = [...defaultCableTypes(), ...onDemandCableTypes()].map((cable) => cable.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes).toEqual(expect.arrayContaining(["A1", "A4", "A13", "J2", "J3", "J4", "J5", "K2", "K3", "L", "N1", "N3", "N4", "U1H", "U1L"]));
  });
});



function placedJob() {
  let doc = newProjectDocument({ name: "Issue Checks" });
  for (const [blockId, xIn] of [["block-c", 4], ["block-c", 8], ["block-acp", 12]] as const) {
    doc = applyAction({ document: doc, action: { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn: 5 } });
  }
  return doc;
}

it("prints the FOV aim first and falls back to symbol rotation", () => {
  const doc = placedJob();
  const device = { ...doc.devices[0]!, rotationDeg: 100 };
  expect(cameraView(doc, { ...device, view: undefined }).heading).toBe("100°");
  expect(cameraView(doc, { ...device, view: { headingDeg: 225 } }).heading).toBe("225°");
  expect(cameraView(doc, { ...device, view: { headingDeg: 359.75 } }).heading).toBe("0°");
});

it("reconciles purchase counts with plotted field devices and controllers", () => {
  expect(bomSchedule(placedJob()).total?.[6]).toContain("2 field devices + 1 head-end controller = 3 devices");
});

it("warns when pinned tags print over each other", () => {
  const doc = placedJob();
  const sheet = findSheet(doc, "B01") ?? findSheet(doc, "B1")!;
  const [a, b, ...rest] = doc.devices;
  const pinned = { ...doc, tagStyle: "name" as const, devices: [
    { ...a!, tagAt: { dxIn: 0, dyIn: 1 } },
    { ...b!, placement: a!.placement, tagAt: { dxIn: 0, dyIn: 1 } },
    ...rest,
  ] };
  expect(printedTagOverlaps(doc, sheet)).toEqual([]);
  expect(printedTagOverlaps(pinned, sheet).map((pair) => pair.sort())).toContainEqual([a!.name, b!.name].sort());
});

it("copies a converter into an existing job and buys both transceivers", () => {
  let doc = applyAction({
    document: newProjectDocument({ name: "Media retrofit" }),
    action: { type: "dropDevice", sheetId: "B1", blockId: "block-ptp", xIn: 4, yIn: 5 },
  });
  doc = applyAction({ document: doc, action: {
    type: "copyLibraryTypical",
    typical: BUILTIN_MEDIA[0]!,
    cableTypes: builtinTypicalsLibrary().cableTypes,
    deviceIds: [doc.devices[0]!.id],
  } });
  expect(doc.cableTypes.some((cable) => cable.code === "J4")).toBe(true);
  const rows = bomSchedule(doc).groups.flatMap((group) => group.rows.map((row) => row.cells));
  expect(rows.filter((cells) => cells[4] === "VHW-HWPS-B").map((cells) => cells[5])).toEqual(["1"]);
  expect(rows.filter((cells) => cells[4] === "VHW-HWPS-C").map((cells) => cells[5])).toEqual(["1"]);
});

it("keeps the existing cellular, access and wired panic details in the library", () => {
  const { typicals } = builtinTypicalsLibrary();
  const detail = (code: string) => typicals.find((typical) => typical.wiring?.code === code)!;
  expect(detail("A1").defaultCable.kind).toBe("list");
  expect(detail("B6").wiring?.cables.some((cable) => cable.fireRelease)).toBe(true);
  expect(detail("A17").wiring?.cables.map((cable) => cable.code)).toContain("A1");
  expect(detail("C8").parts.length).toBeGreaterThan(0);
  expect(detail("M7").wiring?.cables.map((cable) => cable.code)).toEqual(expect.arrayContaining(["J2", "J3"]));
  expect(detail("M12").wiring?.cables.map((cable) => cable.code)).toContain("A1");
  expect(detail("I31").defaultCable).toEqual({ kind: "list", items: [{ cableTypeId: "cable-l3", count: 1 }] });
  expect(detail("I31").parts.some((part) => part.partNumber === "HUSD-15BL")).toBe(true);
});

it("uses singular BOM labels for one plotted field device", () => {
  const doc = placedJob();
  expect(bomSchedule({ ...doc, devices: [doc.devices[0]!] }).total?.[6])
    .toContain("1 field device + 0 head-end controllers = 1 device.");
});
