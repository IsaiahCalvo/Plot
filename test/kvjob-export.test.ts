import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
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

  it("brings a Plot export back as plans, with no title block inside a title block (#882)", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { allSheets } = await import("../src/document/sheet.ts");
    const { pdfPlanLayers } = await import("../src/document/pdf-plan-layers.ts");
    const { decodeUnderlayBytes } = await import("../src/document/underlay.ts");
    await ok("job", "new", "Nest", "--name", "Nest");
    await ok("device", "add", "Nest", "--block", "C", "--sheet", "B01", "--at", "5,5");
    await ok("device", "add", "Nest", "--block", "CR", "--sheet", "B01", "--at", "9,6");
    const exported = await ok("job", "export-kvjob", "Nest");
    const pkg = JSON.parse(strFromU8(unzipSync(readFileSync(path.join(root, exported.kvjob)))["package.json"]!));
    const b01 = pkg.pages.find((page: any) => page.pageId === "B01");
    expect(b01.plan).toMatchObject({ itemLayers: ["Cameras", "Doors"], notes: { layer: "Keynotes" } });
    expect(pkg.pages.filter((page: any) => page.plan)).toEqual([b01]);

    await ok("job", "new", "Nested", "--name", "Nested");
    const back = await ok("job", "import-kvjob", "Nested", exported.kvjob);
    expect(back.pages).toEqual([{ page: "B01", sheet: "B02", title: "First Floor Plan" }]);
    expect(back.notes.join(" ")).toMatch(/plan pages only.*left out A01, A02, A03/);

    const from = readPlot(path.join(root, "Nest", "Nest.plt")).document;
    const to = readPlot(path.join(root, "Nested", "Nested.plt")).document;
    const sheet = allSheets(to).find((one) => one.suitePage?.startsWith("plot:"))!;
    const plan = sheet.viewport.underlay!;
    // The plan is the drawing's frame alone, and it fills the new Page's frame, so nothing moves or changes size.
    expect(plan.source.width).toBeCloseTo(b01.plan.box.width * b01.widthPt, 1);
    expect(plan.source.height).toBeCloseTo(b01.plan.box.height * b01.heightPt, 1);
    for (const was of from.devices) {
      const now = to.devices.find((device) => device.name === was.name)!;
      if (was.placement.kind !== "placed" || now.placement.kind !== "placed") throw new Error("Not placed");
      expect(now.placement.xIn).toBeCloseTo(was.placement.xIn, 2);
      expect(now.placement.yIn).toBeCloseTo(was.placement.yIn, 2);
    }
    // The picture's own symbols, tags and Keynotes are off: the Devices draw them.
    if (plan.source.kind !== "pdf") throw new Error("Not a PDF plan");
    const drawn = pdfPlanLayers(await PDFDocument.load(decodeUnderlayBytes(plan.source.bytesBase64)), 0).map((layer) => layer.name);
    expect(drawn).toEqual(expect.arrayContaining(["Cameras", "Doors", "Keynotes"]));
    expect(plan.layersOff).toEqual(["Cameras", "Doors", "Keynotes"]);
  }, 240_000);

  it("keeps a plan's Drawing Scale, and its view cones hidden or shown (KAL-1016)", async () => {
    const { readPlot } = await import("../src/document/plot-store.ts");
    const { allSheets } = await import("../src/document/sheet.ts");
    const { planScaleOf } = await import("../src/document/enlarged-plans.ts");
    const { isLayerHidden, LAYER_VIEW_CONES } = await import("../src/document/layers.ts");
    const paper = await PDFDocument.create();
    paper.addPage([2592, 1728]);
    writeFileSync(path.join(root, "plan.pdf"), await paper.save());
    await ok("job", "new", "Scaled", "--name", "Scaled");
    await ok("sheet", "plan", "Scaled", "B01", "--file", path.join(root, "plan.pdf"), "--printed", `1/8" = 1'-0"`, "--scale", `3/64" = 1'-0"`);
    await ok("device", "add", "Scaled", "--block", "C", "--sheet", "B01", "--at", "5,5");
    const exported = await ok("job", "export-kvjob", "Scaled");
    const zip = unzipSync(readFileSync(path.join(root, exported.kvjob)));
    const pkg = JSON.parse(strFromU8(zip["package.json"]!));
    const page = pkg.pages.find((one: any) => one.pageId === "B01");
    // As the 11x17 page prints it: 3/64 of an inch for each real foot.
    expect(page.plan.inPerRealIn).toBeCloseTo(3 / 64 / 12, 8);
    expect(page.plan.viewCones).toBe(true);
    page.plan.viewCones = false;
    writeFileSync(path.join(root, "hidden.kvjob"), zipSync({ ...zip, "package.json": strToU8(JSON.stringify(pkg)) }));

    const from = allSheets(readPlot(path.join(root, "Scaled", "Scaled.plt")).document).find((sheet) => sheet.id === page.source.nativeId)!;
    for (const [name, file, hidden] of [["Shown", exported.kvjob, false], ["Hidden", path.join(root, "hidden.kvjob"), true]] as const) {
      await ok("job", "new", name, "--name", name);
      await ok("job", "import-kvjob", name, file);
      const back = allSheets(readPlot(path.join(root, name, `${name}.plt`)).document).find((sheet) => sheet.suitePage?.startsWith("plot:"))!;
      expect(planScaleOf(back)! / planScaleOf(from)!).toBeCloseTo(1, 3);
      expect(back.viewport.underlay!.pageScales[0]!.label).toBe(`3/64" = 1'-0"`);
      expect(isLayerHidden(back.layerStates, LAYER_VIEW_CONES)).toBe(hidden);
    }
  }, 240_000);

  it("keeps a symbol in the plan's picture when no Device takes its place (#882)", async () => {
    const { planWalkImport, readWalkFile } = await import("../src/document/walk-import.ts");
    const { newProjectDocument } = await import("../src/document/new-project.ts");
    const { strToU8, zipSync } = await import("fflate");
    await ok("job", "new", "Partly", "--name", "Partly");
    await ok("device", "add", "Partly", "--block", "C", "--sheet", "B01", "--at", "5,5");
    const exported = await ok("job", "export-kvjob", "Partly");
    const files = unzipSync(readFileSync(path.join(root, exported.kvjob)));
    const pkg = JSON.parse(strFromU8(files["package.json"]!));
    pkg.items[0].library = { categoryName: "Fire alarm", typeName: "Pull station" };
    const plan = await planWalkImport(newProjectDocument({ name: "Other" }), readWalkFile(zipSync({ ...files, "package.json": strToU8(JSON.stringify(pkg)) })));
    expect(plan.notInJob).toHaveLength(1);
    expect(plan.actions.filter((action) => action.type === "setPlanLayers").flatMap((action) => action.off)).not.toContain("Cameras");

    // A file from before Plot wrote `plan`: every plan had the usual frame, so the title block stays out all the same.
    const { box } = pkg.pages.find((page: any) => page.plan).plan;
    for (const page of pkg.pages) delete page.plan;
    const old = await planWalkImport(newProjectDocument({ name: "Old" }), readWalkFile(zipSync({ ...files, "package.json": strToU8(JSON.stringify(pkg)) })));
    expect(old.pages.map((page) => page.page)).toEqual(["B01"]);
    expect(old.actions.some((action) => action.type === "setPlanLayers")).toBe(false);
    expect(old.actions.find((action) => action.type === "placeUnderlay")).toMatchObject({ sourceWidth: expect.closeTo(box.width * 1224, 1), sourceHeight: expect.closeTo(box.height * 792, 1) });
    expect(old.notes.join(" ")).toContain("An older Plot made this file");
  }, 240_000);

  it("knows a Plot job that Survey sent back from any other package (#882)", async () => {
    const { plotReturnJobId } = await import("../src/document/field-changes.ts");
    const job = { suiteJobId: "job-1", source: { app: "plot" } };
    expect(plotReturnJobId({ sourceApp: "survey", job })).toBe("job-1");
    expect(plotReturnJobId({ sourceApp: "plot", job })).toBeUndefined();
    expect(plotReturnJobId({ sourceApp: "survey", job: { ...job, source: { app: "survey" } } })).toBeUndefined();
  });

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
