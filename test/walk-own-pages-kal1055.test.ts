import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { readWalkFile } from "../src/document/walk-import.ts";
import { landed, walkOf } from "./walk-kit.ts";

/** KAL-1055: Walkthru names the page of the Plot job that each plan came from, so the walk comes back onto its own Sheets. */
type Spot = { id: string; tag: string; x: number; y: number; location?: string };

async function job(): Promise<PlotDocument> {
  const walk = await walkOf({ nodes: [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }, { id: "c2", tag: "C2", x: 0.6, y: 0.3 }] });
  return parsePlot(serializePlot((await landed(createProject({ name: "Oak" }), walk)).document));
}
const plan = (document: PlotDocument) => allSheets(document).find((sheet) => sheet.suitePage)!;

/** A second walk, made from the job's own plan: `cameFrom` is what Walkthru writes for it. */
async function back(document: PlotDocument, items: Spot[], cameFrom: Record<string, unknown> | undefined) {
  const pdf = await PDFDocument.create();
  pdf.addPage([1224, 792]);
  return readWalkFile(zipSync({
    "pages/P01.pdf": await pdf.save(),
    "package.json": strToU8(JSON.stringify({
      format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: "2026-12-30T00:00:00.000Z",
      job: { suiteJobId: "walk-2", name: "Oak again", source: { app: "walkthru", nativeId: "walk-2" } },
      pages: [{
        pageId: "P01", file: "pages/P01.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, title: "Plan",
        source: { app: "walkthru", nativeId: "floor-9" }, ...(cameFrom ? { cameFrom } : {}),
      }],
      items: items.map(({ id, tag, x, y, location }) => ({
        suiteId: id, tag, library: { categoryName: "Camera" }, pageId: "P01", position: { x, y }, ...(location ? { location } : {}),
        mediaIds: [], // A Node the walker drops is a device under its own id; one from the job file keeps the job's.
        source: { app: "walkthru", nativeId: id === "c3" ? id : `n-${id}` },
      })),
      annotations: [], media: [],
    })),
  }));
}
const same: Spot[] = [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }, { id: "c2", tag: "C2", x: 0.6, y: 0.3 }];
const from = (document: PlotDocument) => ({ app: "plot", jobId: document.project.id, nativeId: plan(document).id, part: "plan" });

it("lands a walk made from this job on the Sheet it came from, not on a second one", async () => {
  const before = await job();
  const { document, plan: review } = await landed(before, await back(before, [...same, { id: "c3", tag: "C3", x: 0.5, y: 0.5 }], from(before)));
  expect(review.pages).toMatchObject([{ isNew: false }]);
  expect(allSheets(document).filter((sheet) => sheet.viewport.underlay)).toHaveLength(allSheets(before).filter((sheet) => sheet.viewport.underlay).length);
  expect(document.devices.map((one) => one.name).sort()).toEqual(["C1", "C2", "C3"]);
  expect(new Set(document.devices.map((one) => one.placement.kind === "placed" && one.placement.sheetId))).toEqual(new Set([plan(before).id]));
  for (const id of ["c1", "c2"]) {
    const spot = (doc: PlotDocument) => doc.devices.find((one) => one.suiteId === id)!.placement;
    expect(spot(document)).toEqual(spot(before));
  }
});

it("lands it on that Sheet still when the Pages were numbered again since", async () => {
  const before = await job();
  const { id } = plan(before);
  const section = id[0]! as "B";
  const steps = [{ type: "createSheet", section, name: "Extra" }, { type: "moveSheet", sheetId: id, section, index: 9 }, { type: "renumberSheets", section }] as const;
  const moved = steps.reduce((document, action) => applyAction({ document, action }), before);
  expect(plan(moved).id).not.toBe(id);
  const { document, plan: review } = await landed(moved, await back(moved, [{ ...same[0]!, location: "Lobby" }, same[1]!], from(before)));
  expect(review.pages).toMatchObject([{ isNew: false }]);
  expect(document.devices.map((one) => one.placement.kind === "placed" && one.placement.sheetId)).toEqual([plan(moved).id, plan(moved).id]);
  expect(document.devices.find((one) => one.suiteId === "c1")!.fields?.location).toBe("Lobby");
});

it("treats a plan from another job as a new drawing", async () => {
  const before = await job();
  const { plan: review } = await landed(before, await back(before, same, { ...from(before), jobId: "another-job" }));
  expect(review.pages).toMatchObject([{ isNew: true }]);
});

it("doesn't bring back a device deleted here since the job was sent, and offers it", async () => {
  const before = await job();
  const edited = { ...before, devices: before.devices.filter((one) => one.suiteId !== "c2") } as PlotDocument;
  const { document, plan: review } = await landed(edited, await back(before, same, from(before)));
  expect(document.devices.map((one) => one.name)).toEqual(["C1"]);
  expect(review.deletedHere).toMatchObject([{ ticked: false }]);
});

it("fills a blank Location from the walk", async () => {
  const before = await job();
  const { document } = await landed(before, await back(before, [{ ...same[0]!, location: "Lobby" }, same[1]!], from(before)));
  expect(document.devices.find((one) => one.suiteId === "c1")!.fields?.location).toBe("Lobby");
});

it("tells Survey which of its drawings a walk's page started as, also after the job is saved and the walk comes again", async () => {
  const survey = { app: "survey", jobId: "p", nativeId: "doc-1:2" };
  const started = (document: PlotDocument) => {
    const saved = parsePlot(serializePlot(document));
    const pages = allSheets(saved).map((sheet) => ({ title: `${drawingNumber(sheet.id)} ${sheet.name}`, widthPt: 1224, heightPt: 792 }));
    return kvjobPackage(saved, pages, "2026-12-30T00:00:00.000Z").pages.flatMap((page) => (page.plan?.walk ? [page.plan.walk.fromSurvey] : []));
  };
  const empty = createProject({ name: "Oak" });
  const first = (await landed(empty, await back(empty, [], survey))).document;
  expect(started(first)).toEqual(["doc-1:2"]);
  expect(started((await landed(first, await back(first, same, survey))).document)).toEqual(["doc-1:2"]);
  expect(started((await landed(empty, await back(empty, same, undefined))).document)).toEqual([undefined]);
});
