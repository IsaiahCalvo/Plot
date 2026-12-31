import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { readWalkFile } from "../src/document/walk-import.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** One walk went to this job and to Survey, each on its own. Then Survey's drawings come here (KAL-1055). */
const nodes = [
  { id: "c1", tag: "C1", page: "f1:0", x: 0.2, y: 0.3, notes: ["Line one", "Line two"] }, { id: "c2", tag: "", page: "f1:0", x: 0.6, y: 0.3 },
  { id: "d1", tag: "D1", page: "f1:1", x: 0.3, y: 0.4 },
];
const box = (id: string, x: number, more = {}) => ({ kind: "markup", id, pageId: "P1", color: "#ff0000", shape: "rectangle", points: [{ x, y: 0.5 }, { x: x + 0.1, y: 0.5 }, { x: x + 0.1, y: 0.6 }, { x, y: 0.6 }], ...more });
const walk = () => walkOf({ pages: [{ id: "f1:0" }, { id: "f1:1" }], nodes, marks: [box("m1", 0.1), box("m2", 0.4)] } as Parameters<typeof walkOf>[0]);
const reopened = (document: PlotDocument) => parsePlot(serializePlot(document));
const job = async () => reopened((await landed(createProject({ name: "Oak" }), await walk())).document);
const plans = (document: PlotDocument): Sheet[] => allSheets(document).filter((sheet) => sheet.viewport.underlay);
const marks = (document: PlotDocument) => plans(document).flatMap((sheet) => sheet.shapes);
const device = (document: PlotDocument, id: string) => document.devices.find((one) => one.suiteId === id)!;

type Item = { id: string; tag: string; page: number; x: number; y: number; [key: string]: unknown };
const items: Item[] = [
  { id: "c1", tag: "C1", page: 1, x: 0.2, y: 0.3, notes: "Line one\n\nLine two" }, { id: "c2", tag: "Camera", walkTag: "", page: 1, x: 0.6, y: 0.3 }, { id: "d1", tag: "D1", page: 2, x: 0.3, y: 0.4 },
];
const from = (nativeId: string) => ({ cameFrom: { app: "walkthru", jobId: "walk-1", nativeId } });
/** Survey draws a mark again in its own numbers, and says which part the crew changed. */
const drawn = (id: string, x: number, more: object) => box(`survey-${id}`, x + 0.0004, { ...from(id), ...more });

async function survey({ told = true, sent = items, annotations = [drawn("m1", 0.1, { untouched: true }), drawn("m2", 0.4, { untouched: true })] as unknown[] } = {}) {
  const pdf = await PDFDocument.create();
  pdf.addPage([1224, 792]);
  const bytes = await pdf.save();
  return readWalkFile(zipSync({
    "pages/P1.pdf": bytes, "pages/P2.pdf": bytes,
    "package.json": strToU8(JSON.stringify({
      format: "kalvoe.job", version: 1, sourceApp: "survey", exportedAt: "2026-12-30T00:00:00.000Z", job: { suiteJobId: "project-1", name: "Oak field", source: { app: "survey", nativeId: "project-1" } },
      pages: [1, 2].map((n) => ({ pageId: `P${n}`, file: `pages/P${n}.pdf`, pageIndex: 0, widthPt: 1224, heightPt: 792, title: `Oak walk, page ${n}`, source: { app: "survey", nativeId: `doc:${n}` }, ...(told ? from(`f1:${n - 1}`) : {}) })),
      items: sent.map(({ id, page, x, y, ...rest }) => ({ suiteId: id, library: { categoryName: "Camera" }, pageId: `P${page}`, position: { x, y }, mediaIds: [], source: { app: "survey", nativeId: `s-${id}` }, ...rest })),
      annotations, media: [],
    })),
  }));
}

describe("a walk that went to Plot and to Survey on its own (KAL-1055)", () => {
  it("lands Survey's drawings on the walk's own Pages, and changes nothing the crew left alone", async () => {
    const before = await job();
    const { document, plan } = await landed(before, await survey());
    expect(plan.pages.map(({ isNew }) => isNew)).toEqual([false, false]);
    expect(plans(document)).toHaveLength(plans(before).length);
    expect(document.devices.map(({ suiteId, name, placement }) => [suiteId, name, placement])).toEqual(before.devices.map(({ suiteId, name, placement }) => [suiteId, name, placement]));
    expect(marks(document)).toEqual(marks(before));
    expect(plan.changes ?? []).toEqual([]);
  });

  it("knows a drawing from before Survey said so by the devices on it", async () => {
    const before = await job();
    const { document } = await landed(before, await survey({ told: false, annotations: [] }));
    expect(plans(document)).toHaveLength(plans(before).length);
    expect(document.devices.map(({ placement }) => placement)).toEqual(before.devices.map(({ placement }) => placement));
  });

  it("offers only what the crew changed, once, and the walk sent again keeps it", async () => {
    const before = await job();
    const sent = items.map((item) => (item.id === "d1" ? { ...item, notes: "No power." } : item.id === "c2" ? { ...item, tag: "C9", walkTag: undefined } : item));
    const crew = () => survey({ sent, annotations: [drawn("m1", 0.1, { color: "#0000ff", changedParts: ["look"], changedFacts: [] }), drawn("m2", 0.4, { untouched: true })] });
    const { document, plan } = await landed(before, await crew());
    expect(plan.changes?.map(({ kind }) => kind).sort()).toEqual(["marks", "note", "tag"]);
    expect(device(document, "d1").description).toContain("No power.");
    const after = marks(document);
    expect(after).toHaveLength(2);
    expect(after[1]).toEqual(marks(before)[1]);
    expect(after[0]!.geom).toEqual(marks(before)[0]!.geom);
    expect(after[0]).not.toEqual(marks(before)[0]);

    const twice = await landed(reopened(document), await crew());
    expect(twice.plan.changes ?? []).toEqual([]);
    const again = await landed(reopened(document), await walk());
    expect(marks(again.document)).toEqual(after);
    expect(device(again.document, "d1").description).toContain("No power.");
  });

  it("keeps out a device deleted here, with no pin in its place, and offers it", async () => {
    const before = await job();
    const edited = reopened(applyAction({ document: before, action: { type: "deleteDevice", deviceId: device(before, "d1").id } }));
    const { document, plan } = await landed(edited, await survey());
    expect(document.devices).toHaveLength(2);
    expect(marks(document)).toHaveLength(2);
    expect(plan.deletedHere).toMatchObject([{ ticked: false }]);
  });

  it("still lands a drawing that started in Survey as a new Page", async () => {
    const before = await job();
    const { document } = await landed(before, await survey({ told: false, annotations: [], sent: [{ id: "x1", tag: "X1", page: 1, x: 0.5, y: 0.5 }] }));
    expect(plans(document)).toHaveLength(plans(before).length + 2);
  });
});
