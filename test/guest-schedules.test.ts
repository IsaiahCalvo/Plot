import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { guestScheduleKinds, setScheduleKindOfSheet, setScheduleKindsOnSheet, setScheduleSheetItems, setScheduleSheetsOf } from "../src/document/set-schedules/sheets.ts";

/**
 * A Section's short schedules ride a Section G schedule Sheet (2026-11-09, second look pass item 7):
 * a one-row Camera Schedule sat alone on N01 while G01 "Schedules" had room. Galaxy fitout P1's
 * "ACS Schedules" gathers the point, board and enclosure tables on one sheet the same way.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const step = (document: PlotDocument, action: Action): PlotDocument => applyAction({ document, action });
const job = (): PlotDocument => step(createProject({ name: "Guests" }), { type: "createSheet", section: "B", buildingFloor: 1 });
const drop = (document: PlotDocument, blockId: string, xIn: number, yIn = 3): PlotDocument => step(document, { type: "dropDevice", sheetId: "B1", blockId, xIn, yIn });
const sheet = (doc: PlotDocument, id: string): Sheet => allSheets(doc).find((one) => one.id === id)!;
const own = (doc: PlotDocument, kind: string): string[] => allSheets(doc).filter((one) => setScheduleKindOfSheet(one) === kind).map((one) => one.id);
const titles = (doc: PlotDocument, id: string): string[] =>
  setScheduleSheetItems(doc, sheet(doc, id)).flatMap((item) => (item.kind === "text" && item.bold && /Schedule$|Bill of Materials$|List$/.test(item.text) ? [item.text] : []));

describe("a Section's short schedules ride Section G's schedule Sheet", () => {
  it("prints a one-camera job's Camera Schedule under the Cable Schedule and the parts list on G01, with no N01", () => {
    const doc = drop(job(), "block-c", 4);
    expect(setScheduleKindsOnSheet(sheet(doc, "G1"))).toEqual(["cable", "bom", "camera"]);
    expect(titles(doc, "G1")).toEqual(["Cable Schedule", "Device Count and Bill of Materials", "Camera Schedule", "Patching Schedule"]);
    expect(sheet(doc, "G1").titleBlock.drawingTitle).toBe("Schedules");
    expect(own(doc, "camera")).toEqual([]);
    expect(setScheduleSheetsOf(allSheets(doc), "camera").map((one) => one.id)).toEqual(["G1"]);
    expect([...guestScheduleKinds(doc)]).toEqual(["camera"]);
  });

  it("points a note's {sheet:schedule:camera} at G01, and survives a save", () => {
    const doc = drop(job(), "block-c", 4);
    expect(resolveRef(doc, "sheet", "schedule:camera")).toMatchObject({ text: "G01", ok: true });
    const again = parsePlot(serializePlot(doc));
    expect(setScheduleKindsOnSheet(sheet(again, "G1"))).toEqual(["cable", "bom", "camera"]);
    expect(own(again, "camera")).toEqual([]);
  });

  it("gives it its own Sheet in its own Section when he asks, and lets it ride again", () => {
    const riding = drop(job(), "block-c", 4);
    const split = step(riding, { type: "setScheduleAlone", kind: "camera", alone: true });
    expect(own(split, "camera")).toEqual(["N1"]);
    expect(setScheduleKindsOnSheet(sheet(split, "G1"))).toEqual(["cable", "bom"]);
    const back = step(split, { type: "setScheduleAlone", kind: "camera", alone: false });
    expect(own(back, "camera")).toEqual([]);
    expect(setScheduleKindsOnSheet(sheet(back, "G1"))).toEqual(["cable", "bom", "camera"]);
  });

  it("says where the Camera Schedule went when its own Sheet folds away (Mt Vernon gap 5)", async () => {
    const { changesBetween } = await import("../src/agent/changes.ts");
    const split = step(drop(job(), "block-c", 4), { type: "setScheduleAlone", kind: "camera", alone: true });
    const back = step(split, { type: "setScheduleAlone", kind: "camera", alone: false });
    const changes = changesBetween(split, back);
    expect(changes.removed).toContain("Sheet N01");
    expect(changes.moved).toEqual(["Camera Schedule (was N01) is on G01 now"]);
    expect(changesBetween(back, split).moved).toBeUndefined();
  });

  it("moves a Section's schedules together and in order: the zone and amplifier schedules stay side by side", () => {
    let doc = drop(job(), "block-spk", 4);
    const speaker = doc.devices.find((device) => device.blockId === "block-spk")!;
    doc = step(doc, { type: "editScheduleField", deviceId: speaker.id, field: "zone", value: "1" });
    doc = drop(doc, "block-amp", 7);
    const kinds = setScheduleKindsOnSheet(sheet(doc, "G1"));
    expect(kinds).toEqual(["bom", "zones", "amps"]);
    expect(allSheets(doc).some((one) => one.id.startsWith("K") && setScheduleKindOfSheet(one) !== null)).toBe(false);
  });

  it("leaves a schedule in its own Section when no G Sheet has room for it", () => {
    let doc = job();
    for (let n = 0; n < 60; n += 1) doc = drop(doc, "block-c", 2 + (n % 20), 2 + Math.floor(n / 20) * 2);
    expect(own(doc, "camera")[0]).toBe("N1");
    expect(guestScheduleKinds(doc).size).toBe(0);
  });

  it("stays out of a G Sheet that holds his typed title", () => {
    let doc = step(job(), { type: "setScheduleAlone", kind: "camera", alone: true });
    doc = drop(doc, "block-c", 4);
    doc = step(doc, { type: "editTitleBlockField", sheetId: "G1", edit: { field: "drawingTitle", value: "Cables and Parts" } });
    doc = step(doc, { type: "setScheduleAlone", kind: "camera", alone: false });
    expect(own(doc, "camera")).toEqual(["N1"]);
    expect(sheet(doc, "G1").titleBlock.drawingTitle).toBe("Cables and Parts");
  });

  it("moves a Section's last short schedule when it sits alone on a second Sheet, and names a long schedule's last page for what rides it (look pass 8)", () => {
    // Kent Place: a nine-row Amplifier Schedule alone on K03 while G01 had room; Watchung and Saddle River:
    // a table under "Cable Schedule 2 of 2" that the Drawing List named nowhere.
    let doc = drop(job(), "block-amp", 7);
    for (let n = 0; n < 4; n += 1) {
      doc = drop(doc, "block-spk", 2 + n, 1);
      doc = step(doc, { type: "editScheduleField", deviceId: doc.devices.at(-1)!.id, field: "zone", value: String(n + 1) });
    }
    const named = (now: PlotDocument) => allSheets(now).filter((one) => /^[GK]/.test(one.id) && one.kind === "schedule").map((one) => `${one.id} ${one.titleBlock.drawingTitle}`);
    for (let n = 0; n < 46; n += 1) doc = drop(doc, "block-ic", 2 + (n % 25), 2 + Math.floor(n / 25));
    // The Intercom Schedule fills K1 with the zones under it; the amplifiers would open K2 for a few rows.
    expect(setScheduleKindsOnSheet(sheet(doc, "G1"))).toContain("amps");
    expect(named(doc).filter((one) => one.startsWith("K"))).toEqual(["K1 Intercom and Paging Schedules"]);
    for (let n = 46; n < 68; n += 1) doc = drop(doc, "block-ic", 2 + (n % 25), 2 + Math.floor(n / 25));
    expect(named(doc)).toEqual(["G1 Cable Schedule 1 of 2", "G2 Cable Schedule 2 of 2, Device Count and Bill of Materials", "K1 Intercom Schedule 1 of 2", "K2 Intercom Schedule 2 of 2 and other Schedules"]);
  }, 60000);
});

