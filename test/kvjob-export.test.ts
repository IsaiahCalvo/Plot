import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, unzipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { pageFraction } from "../src/document/kvjob.ts";

/** KAL-617, Plot's side: a job as the suite's .kvjob package (KAL-558 v1), the file a Survey Project opens. */
const root = mkdtempSync(path.join(tmpdir(), "plot-kvjob-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };

describe("plot job export-kvjob", () => {
  it("writes each page of the set, and each Device with a Category as an item Survey can place", async () => {
    await ok("job", "new", "K", "--name", "Kv School");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "K", "--block", "C", "--sheet", "B01", "--at", "9,6");
    const result = await ok("job", "export-kvjob", "K");
    expect(result.kvjob).toBe(path.join("K", "Kv School.kvjob"));
    const files = unzipSync(readFileSync(path.join(root, result.kvjob)));
    const pkg = JSON.parse(strFromU8(files["package.json"]!));
    expect(pkg).toMatchObject({ format: "kalvoe.job", version: 1, sourceApp: "plot", job: { name: "Kv School" } });
    expect(pkg.pages.length).toBe(result.pages);
    for (const page of pkg.pages) {
      const pdf = await PDFDocument.load(files[page.file]!);
      expect(pdf.getPageCount()).toBe(1);
      expect(Math.round(pdf.getPage(0).getWidth())).toBe(Math.round(page.widthPt));
    }
    const b01 = pkg.pages.find((page: any) => page.pageId === "B01");
    expect(b01).toMatchObject({ floor: "1", source: { app: "plot" } });
    expect(pkg.items.map((item: any) => item.tag).sort()).toEqual(["C-1-01", "C-1-02"]);
    const [first, second] = pkg.items.sort((a: any, b: any) => a.tag.localeCompare(b.tag));
    expect(first).toMatchObject({ pageId: "B01", floor: "1", library: { categoryName: expect.any(String), typeName: expect.any(String) }, source: { app: "plot", version: 1 } });
    expect(first.suiteId).toBe(first.source.nativeId);
    // The second camera sits right of and below the first on the plan, and so on its page.
    expect(second.position.x).toBeGreaterThan(first.position.x);
    expect(second.position.y).toBeGreaterThan(first.position.y);
    const library = JSON.parse(strFromU8(files["library.json"]!));
    expect(library.some((entry: any) => entry.kind === "category" && entry.name === first.library.categoryName)).toBe(true);
  }, 240_000);

  it("imports a Plot export once and keeps its placed Blocks (#787)", async () => {
    await ok("job", "new", "RoundTripSource", "--name", "Round trip source");
    await ok("device", "add", "RoundTripSource", "--block", "C", "--sheet", "B01", "--at", "5,5");
    const exported = await ok("job", "export-kvjob", "RoundTripSource");
    await ok("job", "new", "RoundTripTarget", "--name", "Round trip target");
    const first = await ok("job", "import-kvjob", "RoundTripTarget", exported.kvjob);
    expect(first).toMatchObject({ from: "plot", devices: 1, notInJob: [] });
    const repeat = await ok("job", "import-kvjob", "RoundTripTarget", exported.kvjob);
    expect(repeat).toMatchObject({ from: "plot", devices: 0, alreadyHere: { count: 1 }, changed: false });
  }, 120_000);

  it("puts a layout point on an 11x17 page where the scaled-down Arch D layout prints it", () => {
    expect(pageFraction({ xIn: 18, yIn: 12 }, 1224, 792)).toEqual({ x: 0.5, y: 0.5 });
    expect(pageFraction({ xIn: 0, yIn: 0 }, 2592, 1728)).toEqual({ x: 0, y: 0 });
    const corner = pageFraction({ xIn: 0, yIn: 0 }, 1224, 792);
    // 11x17 is wider for its height than Arch D: the layout fills the height, with a margin each side.
    expect(corner.y).toBe(0);
    expect(corner.x).toBeGreaterThan(0);
  });

  it("writes canonical floor labels (R, M1, LL, G, P1) instead of raw numeric codes (Survey #1598)", async () => {
    const { applyAction } = await import("../src/document/index.ts");
    const { newProjectDocument } = await import("../src/document/new-project.ts");
    const { GROUND_FLOOR, LOWER_LEVEL, ROOF_FLOOR } = await import("../src/document/floor-label.ts");
    const { kvjobPackage } = await import("../src/document/kvjob.ts");
    const cases: Array<[number, string]> = [
      [ROOF_FLOOR, "R"],
      [1.5, "M1"],
      [LOWER_LEVEL, "LL"],
      [GROUND_FLOOR, "G"],
      [-1, "P1"],
      [2, "2"],
    ];
    for (const [buildingFloor, expected] of cases) {
      let document = newProjectDocument({ name: "Floors" });
      document = applyAction({ document, action: { type: "setSheetBuildingFloor", sheetId: "B1", buildingFloor } });
      document = applyAction({ document, action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 5, yIn: 5 } });
      const pkg = kvjobPackage(document, [{ title: "B01 Plan", widthPt: 1224, heightPt: 792 }], "2026-11-25T12:00:00Z");
      expect(pkg.pages[0]!.floor).toBe(expected);
      expect(pkg.items[0]!.floor).toBe(expected);
    }
  });
});
