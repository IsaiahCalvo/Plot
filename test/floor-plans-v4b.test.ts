import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction } from "../src/document/index.ts";
import { parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { deviceRuns } from "../src/document/pathways.ts";
import { pickByCrossing, pickByWindow } from "../src/document/select.ts";
import { allSheets, viewportBoxInches } from "../src/document/sheet.ts";
import { fanShifts, stacksOn } from "../src/document/device-fan.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { figureOperators } from "../src/document/print-figures.ts";
import { clipOf } from "../src/document/edit-arrange.ts";
import { picksOn } from "../src/document/edit-shared.ts";

const demo = (): PlotDocument => parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
const sheetOf = (document: PlotDocument, id = "B1") => allSheets(document).find((sheet) => sheet.id === id)!;
const idOf = (document: PlotDocument, name: string) => document.devices.find((device) => device.name === name)!.id;
const p = (xIn: number, yIn: number) => ({ xIn, yIn });
const ROUTE = [p(23.8, 13.97), p(23.8, 15.1), p(15.93, 15.1), p(15.93, 8.72), p(16.3, 8.72), p(16.3, 6.5), p(18.74, 6.5), p(18.74, 4.97)];

function withHomeRun(): PlotDocument {
  return applyAction({ document: demo(), action: { type: "drawPathway", sheetId: "B1", id: "hr", kind: "homeRun", toLabel: "IDF-1", points: ROUTE } });
}
const route = (document: PlotDocument) => sheetOf(document).pathways!.find((item) => item.id === "hr")!;
const moveDevice = (document: PlotDocument, name: string, dxIn: number, dyIn: number, pathwayIds?: string[]) =>
  applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: [idOf(document, name)], dxIn, dyIn, ...(pathwayIds ? { pathwayIds } : {}) } });

describe("a route point follows its Device", () => {
  it("moves the point on a served Device's glyph, and the length follows", () => {
    const before = withHomeRun();
    const lengthBefore = deviceRuns(allSheets(before), before.devices).get(idOf(before, "C-1-03"))!.lengthFt;
    const after = moveDevice(before, "C-1-03", 0, -1);
    expect(route(after).points[0]).toEqual(p(23.8, 12.97));
    expect(route(after).points.slice(1)).toEqual(ROUTE.slice(1));
    const lengthAfter = deviceRuns(allSheets(after), after.devices).get(idOf(after, "C-1-03"))!.lengthFt;
    expect(lengthAfter).toBeGreaterThan(lengthBefore!);
  });

  it("moves a home run's closet end with the panel it lands on", () => {
    const after = moveDevice(withHomeRun(), "ACP-1-01", 1, 0);
    expect(route(after).points.at(-1)!.xIn).toBeCloseTo(19.74);
    expect(route(after).points.at(-2)).toEqual(p(18.74, 6.5));
  });

  it("leaves a route alone for a Device it does not serve", () => {
    const before = withHomeRun();
    const after = moveDevice(before, "WAP-1-01", 0.5, 0.5);
    expect(route(after).points).toEqual(route(before).points);
  });

  it("does not bend a picked route twice when it rides the same move", () => {
    const after = moveDevice(withHomeRun(), "C-1-03", 1, 0, ["hr"]);
    expect(route(after).points).toEqual(ROUTE.map((point) => p(point.xIn + 1, point.yIn)));
  });

  it("undoes in one step with the move", () => {
    const before = withHomeRun();
    const after = moveDevice(before, "C-1-02", 0.4, 0);
    expect(route(after).points[4]!.xIn).toBeCloseTo(16.7);
    expect(route(before).points[4]).toEqual(p(16.3, 8.72));
  });
});

describe("edit verbs carry routes", () => {
  const verb = (document: PlotDocument, edit: object) => applyAction({ document, action: { type: "editVerb", sheetId: "B1", edit } as never });

  it("Move takes a picked route along once", () => {
    const before = withHomeRun();
    const items = [{ kind: "device", id: idOf(before, "C-1-03") }, { kind: "pathway", id: "hr" }];
    const after = verb(before, { verb: "move", items, dxIn: 0.5, dyIn: 0.25 });
    expect(route(after).points).toEqual(ROUTE.map((point) => p(point.xIn + 0.5, point.yIn + 0.25)));
  });

  it("Rotate turns a picked route about the center", () => {
    const before = withHomeRun();
    const center = p(18, 10);
    const after = verb(before, { verb: "rotate", items: [{ kind: "pathway", id: "hr" }], deg: 90, center });
    const first = route(after).points[0]!;
    // (23.8, 13.97) turned 90° clockwise on the page about (18, 10).
    expect(first.xIn).toBeCloseTo(18 - 3.97);
    expect(first.yIn).toBeCloseTo(10 + 5.8);
  });

  it("Copy makes a new route that serves the copied Devices only", () => {
    const before = withHomeRun();
    const c3 = idOf(before, "C-1-03");
    const after = verb(before, { verb: "copy", items: [{ kind: "device", id: c3 }, { kind: "pathway", id: "hr" }], dxIn: 0, dyIn: 0.5 });
    const routes = sheetOf(after).pathways!;
    expect(routes).toHaveLength(2);
    const copy = routes.find((item) => item.id !== "hr")!;
    expect(copy.points[0]).toEqual(p(23.8, 14.47));
    expect(copy.deviceIds).toHaveLength(1);
    expect(copy.deviceIds[0]).not.toBe(c3);
    expect(after.devices.find((device) => device.id === copy.deviceIds[0])!.blockId).toBe("block-c");
    const picked = after.selection.kind === "pick" ? after.selection.items : [];
    expect(picked).toContainEqual({ kind: "pathway", id: copy.id });
  });

  it("Paste drops a copied route with its Devices", () => {
    const before = withHomeRun();
    const items = [{ kind: "device" as const, id: idOf(before, "C-1-01") }, { kind: "pathway" as const, id: "hr" }];
    const clip = clipOf(picksOn(sheetOf(before), before.devices, items));
    expect(clip.pathways).toHaveLength(1);
    const after = verb(before, { verb: "paste", clip, dxIn: 0.25, dyIn: 0.25 });
    const copy = sheetOf(after).pathways!.find((item) => item.id !== "hr")!;
    expect(copy.points[2]).toEqual(p(16.18, 15.35));
    expect(copy.deviceIds).toHaveLength(1);
  });
});

describe("window and crossing select pick routes", () => {
  it("a window takes a route only when the whole route is inside", () => {
    const document = withHomeRun();
    const input = { sheet: sheetOf(document), devices: document.devices, groups: [] };
    expect(pickByWindow({ ...input, x0: 15, y0: 4, x1: 24, y1: 16 })).toContainEqual({ kind: "pathway", id: "hr" });
    expect(pickByWindow({ ...input, x0: 15, y0: 4, x1: 20, y1: 16 })).not.toContainEqual({ kind: "pathway", id: "hr" });
  });

  it("a crossing takes a route when a leg enters it, not when only its bounds do", () => {
    const document = withHomeRun();
    const input = { sheet: sheetOf(document), devices: document.devices, groups: [] };
    expect(pickByCrossing({ ...input, x0: 23.5, y0: 14, x1: 24, y1: 14.5 })).toContainEqual({ kind: "pathway", id: "hr" });
    // Inside the route's bounds, but clear of every leg.
    expect(pickByCrossing({ ...input, x0: 19, y0: 10, x1: 20, y1: 11 })).not.toContainEqual({ kind: "pathway", id: "hr" });
  });
});

describe("two Devices on one spot", () => {
  /** C-1-02 dropped on C-1-01's spot. */
  const stacked = (): PlotDocument => {
    const document = demo();
    return applyAction({ document, action: { type: "moveDevices", sheetId: "B1", deviceIds: [idOf(document, "C-1-02")], dxIn: 15.925 - 16.3, dyIn: 15.095 - 8.72 } });
  };

  it("draws both symbols side by side, centered on the spot", () => {
    const document = stacked();
    const shifts = fanShifts(document.devices, "B1");
    const a = shifts.get(idOf(document, "C-1-01"))!;
    const b = shifts.get(idOf(document, "C-1-02"))!;
    expect(a.dxIn).toBeLessThan(0);
    expect(b.dxIn).toBeGreaterThan(0);
    expect(b.dxIn - a.dxIn).toBeGreaterThanOrEqual(0.25);
    expect(shifts.has(idOf(document, "C-1-03"))).toBe(false);
  });

  it("leaves the Device's own point alone", () => {
    const document = stacked();
    const c2 = document.devices.find((device) => device.name === "C-1-02")!;
    expect(c2.placement.kind === "placed" && c2.placement.xIn).toBeCloseTo(15.925);
  });

  it("gives a quiet note when the set goes out, and none for a plan with no stack", () => {
    expect(setWarnings(demo()).some((warning) => warning.kind === "sameSpot")).toBe(false);
    const note = setWarnings(stacked()).find((warning) => warning.kind === "sameSpot")!;
    expect(setWarningText(note)).toBe("C-1-01 and C-1-02 sit on one spot on B01. The plan shows them side by side. Move one if you meant two spots.");
  });

  it("finds a stack among many Devices quickly", () => {
    const many = Array.from({ length: 600 }, (_, i) => ({
      id: `d${i}`,
      placement: { kind: "placed" as const, sheetId: "B1", xIn: (i % 30) * 0.5 + (i === 599 ? -0.5 : 0), yIn: Math.floor(i / 30) * 0.5, widthIn: 0.25, heightIn: 0.25 },
    })) as never[];
    const started = performance.now();
    expect(stacksOn(many, "B1")).toHaveLength(1);
    expect(performance.now() - started).toBeLessThan(100);
  });
});

describe("symbol color on the PDF", () => {
  it("keeps color by default; black is a per-job option, off until asked (Isaiah, 2026-10-02)", () => {
    const own = figureOperators("camera" as never, 1, 1, 0.25, 0.25);
    const colors = [...own.matchAll(/^([\d.]+) ([\d.]+) ([\d.]+) (rg|RG)$/gm)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    expect(colors.some((c) => c !== "0 0 0" && c !== "1 1 1")).toBe(true);
    let document = demo();
    expect(document.blackSymbols).toBeUndefined();
    document = applyAction({ document, action: { type: "setSymbolStyle", blackSymbols: true } });
    expect(document.blackSymbols).toBe(true);
    // A size change leaves the choice alone, and it survives a save.
    document = applyAction({ document, action: { type: "setSymbolStyle", tagSizePt: 10 } });
    expect(parsePlot(serializePlot(document)).blackSymbols).toBe(true);
    document = applyAction({ document, action: { type: "setSymbolStyle", blackSymbols: false } });
    expect(document).not.toHaveProperty("blackSymbols");
  });
});

describe("the black symbols option", () => {
  it("turns the ink black, a colored fill grey and the pale fill white", () => {
    const ops = figureOperators("camera" as never, 1, 1, 0.25, 0.25, "black");
    const colors = [...ops.matchAll(/^([\d.]+) ([\d.]+) ([\d.]+) (rg|RG)$/gm)].map((m) => `${m[1]} ${m[2]} ${m[3]}`);
    expect(colors.length).toBeGreaterThan(0);
    expect(colors.every((c) => c === "0 0 0" || c === "1 1 1" || c === "0.702 0.702 0.702")).toBe(true);
    expect(colors).toContain("0 0 0");
  });
});

describe("a copy keeps its original's properties", () => {
  it("carries the Typical, cable and camera view, but not the port, address or MAC", () => {
    let document = demo();
    const c3 = idOf(document, "C-1-03");
    document = applyAction({ document, action: { type: "setDeviceView", deviceId: c3, view: { headingDeg: 45 } } as never });
    const original = document.devices.find((device) => device.id === c3)!;
    const after = applyAction({ document, action: { type: "editVerb", sheetId: "B1", edit: { verb: "copy", items: [{ kind: "device", id: c3 }], dxIn: 0, dyIn: 0.5 } } as never });
    const copy = after.devices.find((device) => device.id !== c3 && device.blockId === original.blockId && device.placement.kind === "placed" && original.placement.kind === "placed" && Math.abs(device.placement.yIn - (original.placement.yIn + 0.5)) < 1e-6)!;
    expect(copy.typical).toEqual(original.typical);
    expect(copy.cable).toEqual(original.cable);
    expect(copy.view).toEqual(original.view);
    expect(copy.patch.ip).toBe("");
    expect(copy.patch.mac).toBe("");
    expect(copy.name).not.toBe(original.name);
  });
});

describe("an empty bubble half", () => {
  it("prints -- as Schneider's do beside a code, the name alone when both are empty, and still counts as empty for turning bubbles on", async () => {
    const { bubbleWordsOf, bubbleTextOf } = await import("../src/document/tag-bubble.ts");
    const device = { ...demo().devices[0]!, cable: null, typical: null };
    expect(bubbleTextOf({ devices: [device] } as never, device).cable).toBe("");
    const words = bubbleWordsOf({ devices: [device], typicals: [], cableTypes: [] } as never, device);
    expect(words).toEqual({ name: device.name, cable: "", typical: "", nameOnly: true });
    const zoned = { ...device, status: "existing", fields: { ...device.fields, zone: "7 Pink" } };
    // The only one-code tag in the job: its code stands alone under the name (second look pass, item 3).
    expect(bubbleWordsOf({ devices: [zoned], typicals: [], cableTypes: [] } as never, zoned as never)).toEqual({ name: device.name, cable: "ZN7", typical: "", lone: "cable" });
    // A job with the cable missing on one tag and the Typical on another keeps Schneider's "--", each code on its own side.
    const other = demo().devices.find((one) => one.typical && one.id !== device.id)!;
    const bare = { ...other, cable: null };
    expect(bubbleWordsOf({ ...demo(), devices: [zoned, bare] } as never, zoned as never)).toEqual({ name: device.name, cable: "ZN7", typical: "--" });
  });
});

describe("a match line through the Notes list", () => {
  it("gets a quiet note at Issue, and none when it stays clear", () => {
    let doc = applyAction({ document: demo(), action: { type: "addNotes", sheetId: "B1" } });
    doc = applyAction({ document: doc, action: { type: "addNoteItem", sheetId: "B1", text: "Verify mounting height." } });
    const sheet = sheetOf(doc);
    const view = viewportBoxInches(sheet);
    const frame = sheet.notes!;
    // The frame in Viewport inches: its middle, and a spot well clear of it.
    const mid = p(frame.xIn - view.x + frame.widthIn / 2, frame.yIn - view.y + frame.heightIn / 2);
    const clearX = mid.xIn > view.w / 2 ? 1 : view.w - 1;
    const line = (x: number) => applyAction({ document: doc, action: { type: "drawMatchLine", sheetId: "B1", a: p(x, 0.5), b: p(x, view.h - 0.5), targetSheetId: "B2" } as never });
    expect(setWarnings(line(clearX)).some((w) => w.kind === "matchOverNotes")).toBe(false);
    const crossed = setWarnings(line(mid.xIn)).find((w) => w.kind === "matchOverNotes")!;
    expect(setWarningText(crossed)).toBe("A match line on B01 runs through the Notes list. Move the line or the list so the notes read.");
  });
});
