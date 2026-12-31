import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { allSheets, type Sheet } from "../src/document/sheet.ts";
import { decodeUnderlayBytes } from "../src/document/underlay.ts";
import { turnedPdfBytes } from "../src/document/turn-plan.ts";
import { planPrint, typedPrint } from "../src/document/walk-plans.ts";
import { landed, walkOf, type KitNode, type KitPage } from "./walk-kit.ts";

const nodes: KitNode[] = [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }];
const send = (page: Partial<KitPage>, sentAt = "2026-12-20T15:00:00.000Z") => walkOf({ nodes, sentAt, pages: [{ id: "page-1", ...page }] });
const reopened = (document: PlotDocument) => parsePlot(serializePlot(document));
const plan = (document: PlotDocument): Sheet => allSheets(document).find((sheet) => sheet.suitePage)!;
const underlay = (document: PlotDocument) => plan(document).viewport.underlay!;
const start = async (page: Partial<KitPage> = { draw: "Rev A" }) => reopened((await landed(createProject({ name: "Plans" }), await send(page))).document);
const row = { id: "plan:walkthru:page-1", kind: "plan", tag: "B01", words: "New version of the plan on B01" };

describe("a walk whose plan got a new version (KAL-1055)", () => {
  it("puts it under the Blocks, where the old one lay", async () => {
    const first = await start();
    const again = await landed(first, await send({ draw: "Rev B" }));
    expect(again.plan.changes).toEqual([{ ...row, ticked: true }]);
    expect(underlay(again.document).source.bytesBase64).not.toBe(underlay(first).source.bytesBase64);
    expect(underlay(again.document).placement).toEqual(underlay(first).placement);
    expect(again.document.devices).toEqual(first.devices);

    const third = await landed(reopened(again.document), await send({ draw: "Rev B" }));
    expect(third.plan.changes).toBeUndefined();
    expect(third.plan.actions).toEqual([]);
  });

  it("says nothing of the same plan, turned or saved again", async () => {
    const first = await start();
    expect((await landed(first, await send({ draw: "Rev A" }))).plan.actions).toEqual([]);
    const pdf = await PDFDocument.load(decodeUnderlayBytes(underlay(first).source.bytesBase64));
    pdf.setTitle("Saved again");
    expect(await planPrint(await pdf.save({ useObjectStreams: false }), 0)).toBe(await planPrint(decodeUnderlayBytes(underlay(first).source.bytesBase64), 0));
  });

  it("brings the words typed into the plan's own boxes, and only when they changed", async () => {
    const words = { ...row, words: "New words typed into the plan on B01" };
    const first = await start({ draw: "Rev A", typed: "Ann" });
    expect((await landed(first, await send({ draw: "Rev A", typed: "Ann" }))).plan.actions).toEqual([]);
    const again = await landed(first, await send({ draw: "Rev A", typed: "Bob" }));
    expect(again.plan.changes).toEqual([{ ...words, ticked: true }]);
    expect(again.document.devices).toEqual(first.devices);
    const pdf = await PDFDocument.load(decodeUnderlayBytes(underlay(again.document).source.bytesBase64));
    expect(await typedPrint(await pdf.save(), 0)).not.toBe("");

    // Left alone, the old words stay. Then the walker clears the box.
    const left = await landed(first, await send({ draw: "Rev A", typed: "Bob" }), {}, { ticks: { [row.id]: false } });
    expect(left.plan.actions).toEqual([]);
    expect((await landed(reopened(again.document), await send({ draw: "Rev A", typed: "" }))).plan.changes).toEqual([{ ...words, ticked: true }]);
  });

  it("knows the words of a job from before it kept them", async () => {
    const first = await start({ draw: "Rev A", typed: "Ann" });
    const older = { ...first, walks: first.walks!.map((walk) => ({ ...walk, plans: Object.fromEntries(Object.entries(walk.plans!).map(([id, { sent, here }]) => [id, { sent, here }])) })) };
    expect((await landed(older, await send({ draw: "Rev A", typed: "Ann" }))).plan.changes).toBeUndefined();
    expect((await landed(older, await send({ draw: "Rev A", typed: "Bob" }))).plan.changes).toHaveLength(1);
  });

  it("keeps every spot and the scale when the page is half as big again", async () => {
    const set = await start();
    const scaled = applyAction({ document: set, action: { type: "calibrateDrawingScale", sheetId: plan(set).id, a: { xIn: 2, yIn: 2 }, b: { xIn: 6, yIn: 2 }, length: "32'", apply: { kind: "thisPage" } } });
    const again = await landed(scaled, await send({ draw: "Rev B", size: 1.5 }));
    expect(again.plan.changes).toEqual([{ ...row, ticked: true }]);
    expect(underlay(again.document).source.width).toBeCloseTo(1836);
    expect(underlay(again.document).placement).toEqual(underlay(scaled).placement);
    expect(plan(again.document).viewport.drawingScale).toBe(plan(scaled).viewport.drawingScale);
    expect(underlay(again.document).pageScales).toEqual(underlay(scaled).pageScales);
  });

  it.each([90, 180, 270])("keeps the way up the page came, when it was turned %i in Walkthru and then got a new version", async (turn) => {
    const first = await start();
    const turned = reopened((await landed(first, await send({ draw: "Rev A", turn }))).document);
    for (const before of [first, turned]) {
      const again = await landed(before, await send({ draw: "Rev B", turn, size: 1.5 }));
      expect(again.plan.changes).toEqual([{ ...row, ticked: true }]);
      expect(underlay(again.document).placement).toEqual(underlay(first).placement);
      expect(again.document.devices).toEqual(first.devices);
      const pdf = await PDFDocument.load(decodeUnderlayBytes(underlay(again.document).source.bytesBase64));
      expect(pdf.getPage(0).getRotation().angle).toBe(0);
      expect((await landed(reopened(again.document), await send({ draw: "Rev B", turn, size: 1.5 }))).plan.changes).toBeUndefined();
    }
  });

  it.each([90, 180, 270])("takes the new version when all the designer did was turn the plan %i, and turns it the same", async (deg) => {
    const first = await start();
    let set = first;
    for (let turned = 0; turned < deg; turned += 90) {
      set = applyAction({ document: set, action: { type: "turnPlan", sheetId: plan(set).id, deg: 90, bytesBase64: await turnedPdfBytes(underlay(set), 90) } });
    }
    const mine = reopened(set);
    for (const size of [1, 1.5]) {
      const again = await landed(mine, await send({ draw: "Rev B", size }));
      expect(again.plan.changes).toEqual([{ ...row, ticked: true }]);
      expect(underlay(again.document).source.turned).toBe(deg);
      expect(underlay(again.document).placement).toEqual(underlay(mine).placement);
      expect(again.document.devices).toEqual(mine.devices);
      const pdf = await PDFDocument.load(decodeUnderlayBytes(underlay(again.document).source.bytesBase64));
      expect(pdf.getPage(0).getRotation().angle).toBe(deg);
    }
  });

  it.each([true, false])("moves a device off a plan the designer turned, also when nothing is left on that page or it is gone (page kept: %s)", async (kept) => {
    const two = [{ id: "page-1", draw: "Rev A" }, { id: "page-2", floor: "2", draw: "Upper" }];
    const walk = (page: string, pages: KitPage[] = two) => walkOf({ pages, nodes: [{ id: "n1", tag: "C-1", page, x: 0.4, y: 0.4 }, { id: "n2", tag: "C-2", page: "page-2", x: 0.6, y: 0.6 }] });
    const first = reopened((await landed(createProject({ name: "Two" }), await walk("page-1"))).document);
    const [from, to] = first.devices.map((one) => (one.placement as { sheetId: string }).sheetId);
    const { source } = allSheets(first).find((one) => one.id === from!)!.viewport.underlay!;
    const turned = reopened(applyAction({ document: first, action: { type: "turnPlan", sheetId: from!, deg: 90, bytesBase64: await turnedPdfBytes({ source }, 90) } }));
    const { plan: next, document } = await landed(turned, await walk("page-2", kept ? two : two.slice(1)));
    expect(next.changes?.filter((one) => one.kind === "move")).toMatchObject([{ tag: "C-1", ticked: true }]);
    expect(document.devices.map((one) => (one.placement as { sheetId: string }).sheetId)).toEqual([to, to]);
  });

  it("waits for a tick when the designer put another plan there", async () => {
    const first = await start();
    const other = await landed(createProject({ name: "Other" }), await send({ draw: "Architect's own" }));
    const { source } = underlay(other.document);
    const mine = reopened(applyAction({ document: first, action: { type: "placeUnderlay", sheetId: plan(first).id, fileName: "mine.pdf", mimeType: "application/pdf", bytesBase64: source.bytesBase64, sourceWidth: source.width, sourceHeight: source.height } }));
    const again = await landed(mine, await send({ draw: "Rev B" }));
    expect(again.plan.changes).toEqual([{ ...row, ticked: false, why: "You changed this plan here." }]);
    expect(underlay(again.document).source.bytesBase64).toBe(source.bytesBase64);
    const taken = await landed(mine, await send({ draw: "Rev B" }), {}, { ticks: { [row.id]: true } });
    expect(underlay(taken.document).source.bytesBase64).not.toBe(source.bytesBase64);
  });

  it("does not start ticked for an older file, or a job that kept no record of the plan", async () => {
    const first = await start({ draw: "Rev B" });
    expect((await landed(first, await send({ draw: "Rev A" }, "2026-12-19T15:00:00.000Z"))).plan.changes).toEqual([{ ...row, ticked: false, why: "This file is older than the last one." }]);
    const old = { ...first, walks: first.walks!.map(({ plans: _plans, ...one }) => one) };
    expect((await landed(old, await send({ draw: "Rev B" }))).plan.changes).toBeUndefined();
    expect((await landed(old, await send({ draw: "Rev C" }))).plan.changes).toEqual([{ ...row, ticked: false, why: "Plot can't tell if you changed this here." }]);
  });
});
