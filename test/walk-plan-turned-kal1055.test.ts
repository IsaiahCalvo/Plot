import { expect, it } from "vitest";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { leveledPlanBytes } from "../src/document/level-plan.ts";
import { applyAction, createProject, parsePlot, serializePlot, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { turnedPdfBytes } from "../src/document/turn-plan.ts";
import { landed, walkOf } from "./walk-kit.ts";

/**
 * KAL-1055: Survey puts what the crew drew on a walk's page back on its spot by `plan.walk`. A plan the designer turned
 * says how far, about the middle of the box, and the box and size are the page's from before the turn.
 */
const NODES = [{ id: "c1", tag: "C1", x: 0.2, y: 0.3 }, { id: "c2", tag: "C2", x: 0.6, y: 0.35 }, { id: "c3", tag: "C3", x: 0.45, y: 0.6 }];
const sheetOf = (doc: PlotDocument) => allSheets(doc).find((sheet) => sheet.suitePage)!;
const kept = (doc: PlotDocument) => parsePlot(serializePlot(doc));

async function quarter(doc: PlotDocument, deg: 90 | -90): Promise<PlotDocument> {
  const sheet = sheetOf(doc);
  return kept(applyAction({ document: doc, action: { type: "turnPlan", sheetId: sheet.id, deg, bytesBase64: await turnedPdfBytes(sheet.viewport.underlay!, deg) } }));
}
async function level(doc: PlotDocument, deg: number): Promise<PlotDocument> {
  const sheet = sheetOf(doc);
  return kept(applyAction({ document: doc, action: { type: "levelPlan", sheetId: sheet.id, deg, baked: await leveledPlanBytes(sheet.viewport.underlay!, deg) } as PlotAction }));
}

const PAPER = { widthPt: 2592, heightPt: 1728 };
function sent(doc: PlotDocument) {
  const sheet = sheetOf(doc);
  const pkg = kvjobPackage(doc, allSheets(doc).map((one) => ({ title: `${drawingNumber(one.id)} ${one.name}`, ...PAPER })), "2026-12-30T00:00:00.000Z");
  return pkg.pages.map((page) => page.plan?.walk).find((walk) => walk?.page === sheet.suitePage)!;
}
/** Where a spot of the walk's page is on the printed Sheet, read as Survey reads it. */
function spot(walk: ReturnType<typeof sent>, at: { x: number; y: number }) {
  const { box, turn = 0 } = walk;
  const middle = { x: (box.x + box.width / 2) * PAPER.widthPt, y: (box.y + box.height / 2) * PAPER.heightPt };
  const [dx, dy] = [(at.x - 0.5) * box.width * PAPER.widthPt, (at.y - 0.5) * box.height * PAPER.heightPt];
  const [cos, sin] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
  return { x: middle.x + dx * cos - dy * sin, y: middle.y + dx * sin + dy * cos };
}
const placed = (doc: PlotDocument, id: string) => doc.devices.find((one) => one.suiteId === id)!.placement as { xIn: number; yIn: number };

/** The step between two Devices, on the Sheet and by what is sent: the same length, the same way. */
function agrees(doc: PlotDocument) {
  const walk = sent(doc);
  for (const [a, b] of [[NODES[0]!, NODES[1]!], [NODES[1]!, NODES[2]!]] as const) {
    const [from, to] = [placed(doc, a.id), placed(doc, b.id)];
    const [was, now] = [spot(walk, a), spot(walk, b)];
    const angle = (x: number, y: number) => Math.atan2(y, x);
    const off = angle(now.x - was.x, now.y - was.y) - angle(to.xIn - from.xIn, to.yIn - from.yIn);
    expect(Math.abs(Math.sin(off))).toBeLessThan(0.002);
    expect(Math.cos(off)).toBeGreaterThan(0.99);
    expect(Math.hypot(now.x - was.x, now.y - was.y) / (72 * Math.hypot(to.xIn - from.xIn, to.yIn - from.yIn))).toBeCloseTo(1, 2);
  }
  return walk;
}
const start = async () => kept((await landed(createProject({ name: "Oak" }), await walkOf({ pages: [{ id: "f1", draw: "Plan" }], nodes: NODES }))).document);

it("says how far a plan is turned, by quarters and by any angle, one after the other", async () => {
  let doc = await start();
  const first = agrees(doc);
  expect(first.turn).toBeUndefined();
  const steps: [() => Promise<PlotDocument>, number][] = [
    [() => quarter(doc, 90), 90], [() => level(doc, 4), 94], [() => quarter(doc, -90), 4], [() => level(doc, -10), 354], [() => quarter(doc, 90), 84],
  ];
  for (const [step, turn] of steps) {
    doc = await step();
    const walk = agrees(doc);
    expect(walk.turn).toBeCloseTo(turn, 6);
    // The page itself, as the walk has it.
    expect([walk.widthPt, walk.heightPt]).toEqual([first.widthPt, first.heightPt]);
  }
});

it("says nothing of a turn that was taken back", async () => {
  const doc = await quarter(await quarter(await start(), 90), -90);
  expect(agrees(doc).turn).toBeUndefined();
  expect(agrees(await level(await level(doc, 5), -5)).turn).toBeUndefined();
});
