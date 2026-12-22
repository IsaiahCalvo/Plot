import { describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { frontItems } from "../src/document/front-layout.ts";
import { titleBlockDrawingTitleText } from "../src/document/title-block-place.ts";
import { legendUnderRule } from "../src/document/typical-gen-input.ts";
import { planFloorName } from "../src/document/riser/riser-words.ts";
import { deviceField } from "../src/document/device.ts";
import { statusMarkRing, statusMarkWidthIn } from "../src/document/device-status.ts";
import { isPatchingSheet, patchingLinesOf, patchingPagesOf } from "../src/document/patching.ts";
import { regularWidthIn } from "../src/document/print-text.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { riserItemsForSheet } from "../src/document/riser/riser-sheets.ts";
import { allSheets } from "../src/document/sheet.ts";
import { act, riserSheets, schoolJob, withClosets } from "./riser-helpers.ts";

/** What a look at every printed page of eight real jobs turned up (KAL-973). */

const patchingSheets = (doc: PlotDocument): number => allSheets(doc).filter(isPatchingSheet).length;

describe("the Patching Schedule prints every row", () => {
  /** Thirty cameras with four cables each: 120 rows, where the Devices alone are 30. */
  const job = (): PlotDocument => {
    let doc = withClosets(schoolJob(1, { cameras: 30, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "buildPatchingSchedule" });
    const a1 = doc.cableTypes.find((type) => type.code === "A1")!;
    return act(doc, { type: "setDeviceCable", deviceIds: doc.devices.map((device) => device.id), value: { kind: "list", items: [{ cableTypeId: a1.id, count: 4 }] } });
  };

  it("gives a Device's further cables the pages they need", () => {
    const doc = job();
    expect(patchingLinesOf(doc).filter((line) => line.kind === "row")).toHaveLength(120);
    expect(patchingPagesOf(doc).length).toBeGreaterThan(1);
    expect(patchingSheets(doc)).toBe(patchingPagesOf(doc).length);
  });

  it("adds the missing pages to a job saved without them", () => {
    const doc = job();
    const first = allSheets(doc).find(isPatchingSheet)!;
    const short: PlotDocument = { ...doc, sections: doc.sections.map((section) => ({ ...section, sheets: section.sheets.filter((sheet) => !isPatchingSheet(sheet) || sheet.id === first.id) })) };
    expect(patchingSheets(short)).toBe(1);
    const opened = parsePlot(serializePlot(short));
    expect(patchingSheets(opened)).toBe(patchingPagesOf(opened).length);
  });
});

describe("a two-letter status mark", () => {
  it("holds its letters inside the ring, and leaves one letter in a circle", () => {
    const h = 0.18;
    expect(statusMarkWidthIn(regularWidthIn("E", 10), h)).toBe(h);
    for (const letters of ["OF", "RP"]) {
      const own = regularWidthIn(letters, 10);
      const w = statusMarkWidthIn(own, h);
      expect(w - own).toBeGreaterThan(0.06);
      const xs = statusMarkRing(1, 1, w, h).map((point) => point.x);
      expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(w);
    }
  });
});

describe("a controller at its door on the riser", () => {
  /** One AC12 over a door, with no cable typed: its Cable Schedule row runs A1 to the switch. */
  const job = (): PlotDocument => {
    let doc = withClosets(schoolJob(1, { cameras: 2, doors: 0 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-acp", xIn: 9, yIn: 3 });
    const panel = doc.devices.find((device) => device.blockId === "block-acp")!;
    doc = act(doc, { type: "setDevicesField", deviceIds: [panel.id], field: "model", value: "AC12" });
    doc = act(doc, { type: "setDevicesField", deviceIds: [panel.id], field: "location", value: "At door 104" });
    expect(deviceField(doc.devices.find((device) => device.id === panel.id)!, "location")).toBe("At door 104");
    return doc;
  };

  it("names the data cable its Cable Schedule row lists", () => {
    const group = buildRiserModel(job()).groups.find((one) => /Door Controller/.test(one.head))!;
    expect(group).toMatchObject({ codeText: "A1 (Typ.)", cableText: "(1) A1", missing: false });
  });
});

describe("a riser row close to its closet's feed", () => {
  it("bends into the feed with no line run on past either bend", () => {
    let doc = withClosets(schoolJob(2, { cameras: 2, doors: 3 }), [{ id: "mdf", name: "MDF", floor: 1 }]);
    doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-acp", xIn: 9, yIn: 3 });
    const items = riserItemsForSheet(doc, riserSheets(doc)[0]!);
    const paths = items.flatMap((item) => (item.kind === "path" ? [item] : []));
    // A bend into a trunk ends with its curve. What ran on past it stuck out where the next bend turned away.
    const intoTrunk = paths.filter((path) => path.trace?.kind === "group" && path.segments.some((segment) => segment.kind === "C"));
    expect(intoTrunk.length).toBeGreaterThan(0);
    for (const path of intoTrunk) expect(path.segments.at(-1)!.kind).toBe("C");
  });
});

describe("names on the pages of a job with several buildings", () => {
  it("reads no one floor off the title of a Sheet of several floors", () => {
    for (const title of ["Lindenwood Basement and Levels 1 and 2", "Lindenwood Levels 3, 4 and 5", "Basement & First Floor Plan", "Ground Floor / Mezzanine"]) expect(planFloorName(title)).toBeNull();
    expect(planFloorName("Ground Floor Plan")).toBe("Ground Floor");
    expect(planFloorName("Basement Plan")).toBe("Basement");
    expect(planFloorName("Second Floor Plan")).toBe("2nd Floor");
  });

  it("adds no floor to a title that names its levels", () => {
    const sheet = { kind: "plan" as const, name: "Lindenwood Levels 3, 4 and 5", building: "Lindenwood Elementary", wing: "", buildingFloor: 2, titleBlock: { drawingTitle: "Lindenwood Levels 3, 4 and 5" } };
    expect(titleBlockDrawingTitleText(sheet as Parameters<typeof titleBlockDrawingTitleText>[0])).toBe("Lindenwood Levels 3, 4 and 5");
  });

  it("prints each building's whole name over its count on the Legend", () => {
    const names = ["Lindenwood Elementary", "Harbor St Bldg 1", "Harbor St Bldg 2", "Mill Square", "Northfield East Middle"];
    let doc = act(createProject({ name: "Five schools" }), { type: "createFrontSheets" });
    names.forEach((building, at) => {
      doc = act(doc, { type: "createSheet", section: "B", buildingFloor: 1 });
      const id = `B${at + 1}`;
      doc = act(doc, { type: "setSheetBuilding", sheetId: id, building });
      doc = act(doc, { type: "dropDevice", sheetId: id, blockId: "block-c", xIn: 4, yIn: 3 });
    });
    const words = frontItems(doc, allSheets(doc).find((sheet) => sheet.kind === "legend")!).flatMap((item) => (item.kind === "text" ? [item.text] : []));
    expect(words.filter((word) => /^(Lin|Har|Mill|Nor).*\.\.\.$/.test(word))).toEqual([]);
    for (const word of ["Lindenwood", "Elementary", "Northfield"]) expect(words.join("|")).toContain(word);
  });
});

describe("a page of several floors", () => {
  it("names every floor its plans show", () => {
    const sheet = { kind: "plan" as const, name: "Annex", building: "Annex", wing: "", buildingFloor: 1, titleBlock: { drawingTitle: "Annex" } as never };
    const area = (buildingFloor: number) => ({ id: String(buildingFloor), xIn: 0, yIn: 0, widthIn: 1, heightIn: 1, buildingFloor }) as never;
    expect(titleBlockDrawingTitleText(sheet)).toBe("Annex — Floor 1");
    expect(titleBlockDrawingTitleText({ ...sheet, floorAreas: [area(-1), area(1), area(2)] })).toBe("Annex — Floors P1, 1 and 2");
  });
});

describe("the key to a cable label", () => {
  it("uses the letters the label prints with", () => {
    const legend = ["Cable Label:", "xx-Floor Number", "yy-Device Number"];
    expect(legendUnderRule(legend, [{ label: "DS-xx-yy" }], [{ label: "DS-yy-zz" }])).toEqual(["Cable Label:", "yy-Floor Number", "zz-Device Number"]);
    expect(legendUnderRule(legend, [{ label: "DS-xx-yy" }], [{ label: "DS-xx-yy" }])).toEqual(legend);
    expect(legendUnderRule(legend, [{ label: "D-xx-yy" }, { label: "D-xx-yy" }, { label: "IC-xx" }], [{ label: "D-yy-zz" }, { label: "D-yy-zz" }, { label: "IC-xx" }])).toEqual(legend);
  });
});
