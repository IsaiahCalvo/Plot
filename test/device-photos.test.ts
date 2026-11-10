import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { renderDraftPdf, type PrintDocument } from "../src/document/print.ts";
import { photoGrid, PHOTOS_PER_PAGE } from "../src/document/photo-page/photo-layout.ts";
import { photoCardsOnSheet, photoCellsOnSheet, photoItemsForSheet } from "../src/document/photo-page/photo-sheets.ts";
import { sheetDeleteRefusal } from "../src/document/sheet-actions.ts";

/**
 * A site photo per Device and the photo pages that print them (competitor gap
 * (a), polish plan: System Surveyor keeps a photo on each element).
 */

// A 1 px PNG; the sizes typed beside it stand in for a wide photo.
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const image = { mimeType: "image/png", bytesBase64: PNG, widthPx: 2, heightPx: 1 };
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
const drop = (xIn: number): PlotAction => ({ type: "dropDevice", sheetId: "B1", blockId: "block-vk-cd43", xIn, yIn: 5 }) as PlotAction;
const photoSheets = (doc: PlotDocument) => doc.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "photos");
const idOf = (doc: PlotDocument, name: string): string => doc.devices.find((device) => device.name === name)!.id;

function job(count: number): PlotDocument {
  return act(newProjectDocument({ name: "Photo Job" }), ...Array.from({ length: count }, (_, index) => drop(2 + index * 0.6)));
}

describe("Device photos", () => {
  it("a job with no photo has no photo page; the first photo adds P01 with the Device's tag, model, Sheet and note", () => {
    let doc = job(2);
    expect(photoSheets(doc)).toHaveLength(0);
    doc = act(doc, { type: "setDevicePhoto", deviceId: idOf(doc, "C-1-02"), image, note: "  Mount left of\nthe conduit " });
    const sheets = photoSheets(doc);
    expect(sheets.map((sheet) => sheet.id)).toEqual(["P1"]);
    expect(sheets[0]!.titleBlock.drawingTitle).toBe("Device Photos");
    expect(doc.sections.find((section) => section.letter === "P")!.title).toBe("Photos");
    const [card] = photoCardsOnSheet(doc, sheets[0]!);
    expect(card).toMatchObject({ tag: "C-1-02", note: "Mount left of the conduit" });
    expect(card!.what).toContain("CD43");
    expect(card!.where).toContain("B01");
    const items = photoItemsForSheet(doc, sheets[0]!);
    expect(items.filter((item) => item.kind === "picture")).toHaveLength(1);
    expect(items.some((item) => item.kind === "text" && item.bold && item.text === "C-1-02")).toBe(true);
  });

  it("fits the whole photo in its box, never cropped or stretched", () => {
    let doc = job(1);
    doc = act(doc, { type: "setDevicePhoto", deviceId: idOf(doc, "C-1-01"), image });
    const items = photoItemsForSheet(doc, photoSheets(doc)[0]!);
    const box = items.find((item) => item.kind === "box")!;
    const picture = items.find((item) => item.kind === "picture")!;
    if (box.kind !== "box" || picture.kind !== "picture") throw new Error("no photo drawn");
    expect(picture.w / picture.h).toBeCloseTo(2, 5);
    expect(picture.x).toBeGreaterThanOrEqual(box.x);
    expect(picture.x + picture.w).toBeLessThanOrEqual(box.x + box.w + 1e-9);
    expect(picture.y).toBeGreaterThanOrEqual(box.y);
    expect(picture.y + picture.h).toBeLessThanOrEqual(box.y + box.h + 1e-9);
  });

  it("cuts the page into fewer, larger boxes for a job with few photos, and the same way on every page", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 30].map((total) => photoGrid(total))).toEqual([
      { columns: 1, rows: 1 }, { columns: 2, rows: 1 }, { columns: 3, rows: 1 }, { columns: 2, rows: 2 },
      { columns: 3, rows: 2 }, { columns: 3, rows: 2 }, { columns: 4, rows: 2 }, { columns: 4, rows: 2 }, { columns: 4, rows: 2 },
    ]);
    let doc = job(PHOTOS_PER_PAGE + 1);
    for (const device of doc.devices) doc = act(doc, { type: "setDevicePhoto", deviceId: device.id, image });
    const [first, second] = photoSheets(doc).map((sheet) => photoCellsOnSheet(doc, sheet));
    expect(second).toHaveLength(1);
    expect(second![0]).toMatchObject({ x: first![0]!.x, y: first![0]!.y, w: first![0]!.w, h: first![0]!.h });
  });

  it("starts a second Sheet when one is full, and drops it when the photos go", () => {
    let doc = job(PHOTOS_PER_PAGE + 1);
    for (const device of doc.devices) doc = act(doc, { type: "setDevicePhoto", deviceId: device.id, image });
    expect(photoSheets(doc).map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Device Photos 1 of 2", "Device Photos 2 of 2"]);
    expect(photoCardsOnSheet(doc, photoSheets(doc)[1]!).map((card) => card.tag)).toEqual([`C-1-0${PHOTOS_PER_PAGE + 1}`]);
    doc = act(doc, { type: "setDevicePhoto", deviceId: doc.devices.at(-1)!.id, image: null });
    expect(photoSheets(doc).map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Device Photos"]);
    for (const device of doc.devices) doc = act(doc, { type: "setDevicePhoto", deviceId: device.id, image: null });
    expect(photoSheets(doc)).toHaveLength(0);
    expect(doc.photos).toBeUndefined();
  });

  it("a deleted Device's photo leaves the page", () => {
    let doc = job(2);
    doc = act(doc, { type: "setDevicePhoto", deviceId: idOf(doc, "C-1-01"), image }, { type: "setDevicePhoto", deviceId: idOf(doc, "C-1-02"), image });
    const kept = idOf(doc, "C-1-02");
    doc = act(doc, { type: "deleteDevice", deviceId: idOf(doc, "C-1-01") } as PlotAction);
    expect(photoCardsOnSheet(doc, photoSheets(doc)[0]!).map((card) => card.deviceId)).toEqual([kept]);
  });

  it("keeps the note when the picture is replaced, and changes the note alone", () => {
    let doc = job(1);
    const deviceId = idOf(doc, "C-1-01");
    doc = act(doc, { type: "setDevicePhoto", deviceId, image, note: "North wall" }, { type: "setDevicePhoto", deviceId, image: { ...image, widthPx: 4 } });
    expect(doc.photos).toMatchObject([{ note: "North wall", image: { widthPx: 4 } }]);
    doc = act(doc, { type: "setDevicePhotoNote", deviceId, note: "South wall" });
    expect(doc.photos![0]!.note).toBe("South wall");
    expect(() => act(doc, { type: "setDevicePhoto", deviceId, image: { ...image, mimeType: "image/gif" } })).toThrow(/JPEG or a PNG/);
  });

  it("saves and opens with its photos and pages, will not delete a photo Sheet by hand, and prints it", async () => {
    let doc = job(1);
    doc = act(doc, { type: "setDevicePhoto", deviceId: idOf(doc, "C-1-01"), image, note: "Lobby" });
    const again = parsePlot(serializePlot(doc));
    expect(again.photos).toEqual(doc.photos);
    expect(photoSheets(again).map((sheet) => sheet.id)).toEqual(["P1"]);
    expect(sheetDeleteRefusal(photoSheets(again)[0]!)).toMatch(/photo/);
    const pdf = await renderDraftPdf(again as unknown as PrintDocument, "P1");
    const text = Buffer.from(pdf).toString("latin1");
    expect(text).toContain("/Subtype /Image");
  });
});
