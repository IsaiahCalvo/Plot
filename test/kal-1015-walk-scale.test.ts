import { PDFDocument } from "pdf-lib";
import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { pageScaleNotes } from "../src/agent/commands-plan.ts";
import { applyActionsInOneSync } from "../src/document/model.ts";
import { kvjobPackage } from "../src/document/kvjob.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { newSpeakerTap } from "../src/document/paging-speaker-default.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { closetNamesClear } from "../src/document/walk-closets.ts";
import { withEdcBlockDefaults } from "../src/document/block-defaults.ts";

/** KAL-1015: a walk's plan that prints its scale goes on at that scale, so cables get lengths. */
async function walk(size: [number, number], notes: readonly string[], inPerRealIn?: unknown, annotations: readonly unknown[] = []) {
  const made = await PDFDocument.create({ updateMetadata: false });
  // The same file each time: a PDF carries the second it was made, and a run that crossed one failed.
  made.setCreationDate(new Date("2026-12-27T12:00:00Z"));
  const page = made.addPage(size);
  notes.forEach((note, i) => page.drawText(note, { x: 72, y: 72 + 40 * i, size: 14 }));
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: "2026-12-27T12:00:00Z",
    job: { suiteJobId: "walk-1", name: "School", source: { app: "walkthru", nativeId: "walk-1" } },
    pages: [{ pageId: "P1", file: "pages/a.pdf", pageIndex: 0, widthPt: size[0], heightPt: size[1], floor: "1", ...(inPerRealIn === undefined ? {} : { inPerRealIn }), source: { app: "walkthru", nativeId: "a" } }],
    items: [], annotations,
  };
  return readWalkFile(zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/a.pdf": await made.save() }));
}
const job = () => newProjectDocument({ name: "School", firstPlan: false });
async function plan(size: [number, number], notes: readonly string[], scaleNotes: typeof pageScaleNotes | undefined = pageScaleNotes, inPerRealIn?: unknown) {
  const before = job();
  const made = await planWalkImport(before, await walk(size, notes, inPerRealIn), {}, { scaleNotes });
  const after = made.after ?? applyActionsInOneSync(before, made.actions);
  const sheet = allSheets(after).find((one) => one.suitePage)!;
  return { notes: made.notes.filter((note) => /scale/.test(note)), sheet };
}
const EIGHTH = "SCALE: 1/8\" = 1'-0\"";

describe("a walk's plan and its printed scale", () => {
  it("goes on at the scale the page prints, and says so", async () => {
    const { notes, sheet } = await plan([3024, 2160], [EIGHTH]);
    expect(sheet.viewport.underlay?.source).toBeTruthy();
    expect(sheet.viewport.underlay?.pageScales[0]?.paperInPerWorldIn).toBeGreaterThan(0);
    expect(notes).toEqual([expect.stringMatching(/^Plot read the scale printed on a plan: B\d+ at 1\/8" = 1'-0"\. Measure one known length to check it\.$/)]);
  });
  it("takes the scale set in Walkthru before the one printed, on a small page too, and says nothing (KAL-1016)", async () => {
    for (const size of [[3024, 2160], [1224, 792]] as [number, number][]) {
      const { notes, sheet } = await plan(size, [EIGHTH], undefined, 1 / 192);
      const underlay = sheet.viewport.underlay!;
      expect(underlay.source.printed).toBeCloseTo(1 / 192, 6);
      expect(underlay.pageScales[0]!.paperInPerWorldIn).toBeGreaterThan(0);
      expect(notes).toEqual([]);
    }
    expect((await plan([3024, 2160], [EIGHTH], pageScaleNotes, 0)).notes).toHaveLength(1);
  });
  it.each([
    ["two scales", [3024, 2160], [EIGHTH, "SCALE: 1/4\" = 1'-0\""]],
    ["a half size copy", [1224, 792], [EIGHTH]],
    ["no scale", [3024, 2160], ["First floor"]],
  ] as const)("asks as before on a page with %s", async (_why, size, notes) => {
    const made = await plan([...size], notes);
    expect(made.notes).toEqual([]);
    expect(made.sheet.viewport).toEqual((await plan([...size], notes, undefined)).sheet.viewport);
  });
});

it("a roof stair's speaker takes the indoor tap, and one on the roof does not", () => {
  const doc = job();
  const host = { ...doc, stencil: withEdcBlockDefaults(doc.stencil) };
  const speaker = (location: string) => ({ id: "s", blockId: "block-spk", name: "SPK-4-01", description: "", fields: { zone: "8 Halls", location } }) as never;
  const library = host.stencil.blocks.find((block) => block.id === "block-spk")!.defaultTypicalId;
  const withTypical = { ...host, typicals: [{ id: library, library: { id: library } }] } as never;
  expect(newSpeakerTap(withTypical, speaker("West roof stair"), () => true)).toBe("2 W @ 25 V");
  expect(newSpeakerTap(withTypical, speaker("Roof"), () => true)).toBeNull();
});

it("stands a closet's name beside its spot when a walk's device sits on it", () => {
  const doc = job();
  const sheet = { ...allSheets(applyActionsInOneSync(doc, [{ type: "createSheet", section: "B", name: "First floor", buildingFloor: 1 }])).find((one) => one.id === "B1")! };
  const steps = [
    { type: "addCloset", closet: { id: "c", name: "MDF 106", buildingFloor: 1, room: "" } },
    { type: "placeClosetSpot", closetId: "c", sheetId: "B1", at: { xIn: 10, yIn: 10 } },
  ] as const;
  const place = (drops: { sheetId: string; xIn: number; yIn: number }[]) => closetNamesClear(doc, steps as never, new Map([["P1", sheet]]), drops)[1] as { at: unknown; label?: { yIn: number } };
  expect(place([{ sheetId: "B1", xIn: 20, yIn: 20 }]).label).toBeUndefined();
  const moved = place([{ sheetId: "B1", xIn: 10.3, yIn: 10.1 }]);
  expect(moved.at).toEqual({ xIn: 10, yIn: 10 });
  expect(moved.label).toBeDefined();
});

it("says where the walk's page sits on its Sheet, so Survey can move what is drawn on it (KAL-1055)", async () => {
  const corners = [{ x: 0.2, y: 0.3 }, { x: 0.6, y: 0.7 }];
  const mark = { id: "m1", pageId: "P1", shape: "rectangle", points: corners, source: { app: "walkthru", nativeId: "m1" } };
  const before = job();
  const made = await planWalkImport(before, await walk([1224, 792], [], undefined, [mark]), {}, {});
  const after = made.after ?? applyActionsInOneSync(before, made.actions);
  const titled = (document: typeof after) => allSheets(document).filter((one) => one.suitePage).map((one) => ({ title: `${drawingNumber(one.id)} ${one.name}`, widthPt: 1224, heightPt: 792 }));
  const pkg = kvjobPackage(after, titled(after), "2026-12-30T12:00:00Z");
  const { walk: at } = pkg.pages[0]!.plan!;
  expect([at!.widthPt, at!.heightPt]).toEqual([1224, 792]);
  // The plan keeps its shape, and the mark Plot sends sits where that says.
  expect(at!.box.width).toBeCloseTo(at!.box.height, 5);
  const sent = (pkg.annotations as unknown as { id: string; points: { x: number; y: number }[] }[]).find((one) => one.id === "field-mark-m1")!.points;
  const xs = sent.map((point) => point.x), ys = sent.map((point) => point.y);
  expect([Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map((n) => n.toFixed(4)))
    .toEqual([corners[0]!.x * at!.box.width + at!.box.x, corners[0]!.y * at!.box.height + at!.box.y, corners[1]!.x * at!.box.width + at!.box.x, corners[1]!.y * at!.box.height + at!.box.y].map((n) => n.toFixed(4)));
  // A plan with no walk behind it says nothing.
  const own = applyActionsInOneSync(job(), [{ type: "createSheet", section: "B", name: "First floor", buildingFloor: 1 }]);
  expect(kvjobPackage(own, [{ title: "B01 First floor", widthPt: 1224, heightPt: 792 }], "2026-12-30T12:00:00Z").pages[0]!.plan).toEqual(expect.not.objectContaining({ walk: expect.anything() }));
});
