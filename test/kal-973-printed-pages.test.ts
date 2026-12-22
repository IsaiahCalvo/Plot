import { describe, expect, it } from "vitest";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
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
