import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { PDFDocument, degrees } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets } from "../src/document/sheet.ts";

const root = mkdtempSync(path.join(tmpdir(), "plot-field-walkthru-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const ok = async (...argv: string[]): Promise<any> => {
  const result = await runCommand(root, argv);
  expect(result.ok, JSON.stringify(result)).toBe(true);
  return (result as any).result;
};

// GitHub #534: a Walkthru page (P01) is the Sheet `plot job import-kvjob` made from it (B02), found by Sheet.suitePage.
describe("field changes on a walk imported from Walkthru", () => {
  const src = (nativeId: string) => ({ app: "walkthru", nativeId });
  const walk = (moveFirst = 0) => ({
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: "2026-11-24T12:00:00Z",
    job: { suiteJobId: "walk-534", name: "Walk 534", source: src("walk-534") },
    pages: [
      { pageId: "P01", file: "pages/set.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "1", source: src("floor-a:0") },
      { pageId: "P02", file: "pages/set.pdf", pageIndex: 1, widthPt: 1224, heightPt: 792, floor: "2", source: src("floor-b:1") },
    ],
    items: [
      { suiteId: "wt-1", tag: "C-1-01", library: { categoryName: "Cameras", typeName: "Verkada CD43" }, pageId: "P01", position: { x: 0.25 + moveFirst, y: 0.5 }, mediaIds: [], source: src("node-1") },
      { suiteId: "wt-2", tag: "C-2-01", library: { categoryName: "Cameras", typeName: "Verkada CD43" }, pageId: "P02", position: { x: 0.6, y: 0.4 }, mediaIds: [], source: src("node-2") },
    ],
    annotations: [],
    media: [],
  });
  const write = async (name: string, pkg: unknown): Promise<string> => {
    const made = await PDFDocument.create();
    made.addPage([1224, 792]);
    // P02's page is turned a quarter (/Rotate 90): Walkthru's spot is on the upright page, so it must read turned.
    made.addPage([1224, 792]).setRotation(degrees(90));
    const file = path.join(root, name);
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/set.pdf": await made.save() }));
    return file;
  };

  it("finds P01 and P02 on the Sheets the import made, with no 'on no page' notes", async () => {
    await ok("job", "new", "WT", "--name", "WT");
    const file = await write("walk-534.kvjob", walk());
    const imported = await ok("job", "import-kvjob", "WT", file);
    expect(imported.pages.map((p: any) => [p.page, p.sheet])).toEqual([["P01", "B02"], ["P02", "B03"]]);
    const after = readPlot(path.join(root, "WT", "WT.plt")).document;
    expect(allSheets(after).map((s) => s.suitePage).filter(Boolean)).toEqual(["walkthru:floor-a:0", "walkthru:floor-b:1"]);

    // The same walk read back: every Device is where the import put it, so nothing to change and no notes.
    const same = await ok("job", "field-changes", "WT", file);
    expect(same.notes ?? []).toEqual([]);
    expect(same.suggestions).toEqual([]);

    // A walk that moved C-1-01 on P01 and found C-2-02 on P02: the move lands on B02 and the found Device on B03.
    const base = walk(0.05);
    const found = { suiteId: "wt-3", tag: "C-2-02", library: { categoryName: "Cameras", typeName: "Verkada CD43" }, pageId: "P02", position: { x: 0.3, y: 0.3 }, mediaIds: [], source: src("node-3") };
    const moved = await write("walk-534-moved.kvjob", { ...base, items: [...base.items, found] });
    const listed = await ok("job", "field-changes", "WT", moved);
    expect(listed.notes ?? []).toEqual([]);
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["move", "new"]);
    expect(listed.suggestions[0].words).toMatch(/Move C-1-01 .+ on the printed B02/);
    expect(listed.suggestions[1].words).toBe("Add C-2-02 (Verkada CD43) the field found on B03");
  }, 180_000);

  it("never matches a Walkthru page id to a Plot drawing number, or a page no import made", async () => {
    // B01 is a Sheet of every new job; a Walkthru page called B01 that no import made is still on no page.
    await ok("job", "new", "WU", "--name", "WU");
    await ok("device", "add", "WU", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
    const pkg = walk();
    const stray = { ...pkg, pages: [{ ...pkg.pages[0], pageId: "B01", source: src("floor-z:0") }], items: [{ ...pkg.items[0], pageId: "B01" }] };
    const listed = await ok("job", "field-changes", "WU", await write("walk-534-stray.kvjob", stray));
    expect(listed.suggestions).toEqual([]);
    expect(listed.notes).toEqual(["C-1-01 is on no page of this job, so it is left out."]);
  }, 180_000);
});
