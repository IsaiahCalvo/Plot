import { fieldSuggestions } from "../src/document/field-changes.ts";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { PDFDocument, degrees } from "pdf-lib";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { kvjobZip } from "../src/document/kvjob.ts";
import { parsePlotValue } from "../src/document/model.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { LAYER_FIELD_MARKS } from "../src/document/layers.ts";
import { deviceField } from "../src/document/device.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, readWalkFile, shownSpot } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";

/** KAL-616: a walk from Walkthru comes into a Plot job as plan Sheets and Devices. */
const root = mkdtempSync(path.join(tmpdir(), "plot-walk-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r)).toBe(true); return r.result; };
const doc = () => readPlot(path.join(root, "W", "W.plt")).document;

/** A PDF of `count` pages, 17 x 11 in, as Walkthru's walk pages are. */
async function pdf(count: number): Promise<Uint8Array> {
  const made = await PDFDocument.create();
  for (let i = 0; i < count; i += 1) made.addPage([1224, 792]).drawText(`Walk page ${i + 1}`, { x: 72, y: 700, size: 24 });
  return made.save();
}

const walkEvidence = {
  notes: "Audio note 1\nAudio note 2",
  description: "Lobby camera",
  checklist: { summary: "Mount verified", mountVerified: true },
};
const src = (nativeId: string) => ({ app: "walkthru", nativeId });
const item = (suiteId: string, tag: string, pageId: string, x: number, y: number, library: Record<string, string>, more: Record<string, unknown> = {}) => ({ suiteId, tag, library, pageId, position: { x, y }, mediaIds: [], source: src(`node-${suiteId}`), ...more });

/** What Walkthru writes for a walk of two pages: page 1 its own PDF, page 2 the second page of a two-page PDF. */
async function walkFile(): Promise<string> {
  const pkg = {
    format: "kalvoe.job", version: 1, sourceApp: "walkthru", exportedAt: "2026-11-17T12:00:00Z",
    job: { suiteJobId: "walk-1", name: "Collier walk", source: src("walk-1") },
    pages: [
      { pageId: "P1", file: "pages/first.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, building: "Main", wing: "North", floor: "1", title: "First Floor Plan", source: src("page-a") },
      { pageId: "P2", file: "pages/set.pdf", pageIndex: 1, widthPt: 1224, heightPt: 792, floor: "2", source: src("page-b") },
    ],
    items: [
      item("sd-1", "C-1-01", "P1", 0.25, 0.5, { categoryName: "Cameras", typeName: "Verkada CD43" }, { ...walkEvidence, notes: ["Audio note 1", "Audio note 2"], location: "Lobby", wing: "East", mediaIds: ["m1", "traversal", "page"] }),
      item("sd-2", "CR-1-01", "P1", 0.75, 0.5, { categoryName: "Doors", typeName: "CR" }, { wing: "North", notes: "Check door swing" }),
      item("sd-3", "", "P1", 0.5, 0.25, { categoryName: "Cameras", typeName: "Verkada CD53" }),
      item("sd-4", "C-1-01", "P2", 0.5, 0.5, { categoryName: "Cameras", typeName: "Verkada CD43" }),
      item("sd-5", "WAP-2-01", "P2", 0.2, 0.2, { categoryName: "WAPs" }),
      item("sd-6", "FA-1", "P1", 0.1, 0.1, { categoryName: "Fire alarm", typeName: "Pull station" }),
      item("sd-7", "FA-2", "P2", 0.1, 0.9, { categoryName: "Fire alarm", typeName: "Pull station" }),
    ],
    annotations: [
      { id: "pin-1", kind: "pin", pageId: "P1", position: { x: 0.2, y: 0.2 } },
      { id: "note-1", kind: "note", pageId: "P1", position: { x: 0.3, y: 0.3 }, text: "Check ceiling" },
      { id: "callout-1", kind: "callout", pageId: "P1", points: [{ x: 0.4, y: 0.4 }, { x: 0.45, y: 0.45 }], text: "Door" },
      { id: "line-1", kind: "line", pageId: "P1", points: [{ x: 0.1, y: 0.1 }, { x: 0.2, y: 0.2 }] },
      { kind: "unsupported", pageId: "P1" },
    ],
    media: [
      { mediaId: "m1", kind: "photo", file: "media/m1.jpg" },
      { mediaId: "traversal", file: "media/../package.json" },
      { mediaId: "page", file: "pages/first.pdf" },
    ],
  };
  const file = path.join(root, "walk.kvjob");
  writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "media/m1.jpg": new Uint8Array([0, 1, 255]), "media/../package.json": strToU8("invalid media"), "pages/first.pdf": await pdf(1), "pages/set.pdf": await pdf(2) }));
  return file;
}

it("drops unsafe paths on PLT load and generates independent ZIP paths on export", async () => {
  await ok("job", "new", "MediaPaths", "--name", "MediaPaths");
  await ok("device", "add", "MediaPaths", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  const original = readPlot(path.join(root, "MediaPaths", "MediaPaths.plt")).document;
  const device = original.devices[0]!;
  const unsafe = {
    ...original,
    devices: [{
      ...device,
      jobAttachments: [
        { mediaId: "../package.json", file: "media/../package.json", bytesBase64: "AQI=" },
        { mediaId: "pages/plan.pdf", file: "pages/plan.pdf", bytesBase64: "AwQ=" },
      ],
    }],
  };
  expect(parsePlotValue(unsafe).devices[0]?.jobAttachments).toEqual([]);
  const { bytes, package: manifest } = await kvjobZip(unsafe, await renderIssuePdf(original, { kind: "all" }));
  const files = unzipSync(bytes);
  expect(files["media/../package.json"]).toBeUndefined();
  expect(files["pages/plan.pdf"]).toBeUndefined();
  expect(JSON.parse(strFromU8(files["package.json"]!)).format).toBe("kalvoe.job");
  expect(manifest.media.map((entry) => entry.file)).toEqual([
    "media/item-2e2e2f7061636b6167652e6a736f6e",
    "media/item-70616765732f706c616e2e706466",
  ]);
  expect(files[manifest.media[0]!.file!]).toEqual(new Uint8Array([1, 2]));
  expect(files[manifest.media[1]!.file!]).toEqual(new Uint8Array([3, 4]));
}, 60_000);

describe("plot job import-kvjob: a walk from Walkthru", () => {
  // #723 (from PR 725, KAL-892): a Node far off its plan stopped the import with "Drop the Block in the Viewport".
  async function walkWith(name: string, position: { x: number; y: number }): Promise<string> {
    const files = unzipSync(readFileSync(await walkFile()));
    const manifest = JSON.parse(strFromU8(files["package.json"]!));
    manifest.items[0].position = position;
    files["package.json"] = strToU8(JSON.stringify(manifest));
    const file = path.join(root, `${name}.kvjob`);
    writeFileSync(file, zipSync(files));
    return file;
  }

  it("keeps the valid pages and devices when one node is far outside its plan (#723)", async () => {
    await ok("job", "new", "Outside", "--name", "Outside");
    for (const [name, position] of [["minus5", { x: -5, y: 99 }], ["huge", { x: 1e9, y: -1e9 }]] as const) {
      const result = await ok("job", "import-kvjob", "Outside", await walkWith(name, position), "--dry-run");
      expect(result.pages).toHaveLength(2);
      expect(result.devices).toBe(4);
      expect(result.notes).toContain("C-1-01 is outside its plan, so Plot left it out.");
    }
    expect(readPlot(path.join(root, "Outside", "Outside.plt")).document.devices).toHaveLength(0);
  });

  it("still brings in a node just past the plan's edge (#723 control)", async () => {
    await ok("job", "new", "Edge", "--name", "Edge");
    const result = await ok("job", "import-kvjob", "Edge", await walkWith("edge", { x: 1.01, y: 0.5 }), "--dry-run");
    expect(result.devices).toBe(5);
    expect(result.notes.join(" ")).not.toContain("outside its plan");
  });

  it("lists what it would do on a dry run, then brings the pages and Devices in, once", async () => {
    await ok("job", "new", "W", "--name", "W");
    const file = await walkFile();
    const dry = await ok("job", "import-kvjob", "W", file, "--dry-run");
    expect(dry.dryRun).toBe(true);
    expect(dry.pages).toEqual([{ page: "P1", sheet: "B02", title: "Main First Floor Plan" }, { page: "P2", sheet: "B03", title: "Second Floor Plan" }]);
    expect(dry.devices).toBe(5);
    expect(dry.byBlock).toEqual({ "Verkada CD43": 2, CR: 1, "Verkada CD53": 1, WAP: 1 });
    expect(dry.notInJob).toMatchObject([{ category: "Fire alarm, Pull station", count: 2, tags: ["FA-1", "FA-2"] }]);
    // No Fire alarm Category here: any Block in a Category may be picked for it.
    expect(dry.notInJob[0].blocks).toContain("Verkada CD43");
    expect(dry.alreadyHere).toEqual({ count: 0, tags: [] });
    expect(dry.notes.join(" ")).toMatch(/had no Tag/);
    expect(dry.notes.join(" ")).toMatch(/C-1-01 is already used in this job\. The new device in Cameras is /);
    expect(dry.notes.join(" ")).toMatch(/mark has no supported shape or page/);
    expect(dry.notes.filter((note: string) => note.includes("unsafe file path"))).toEqual([
      "Media traversal has an unsafe file path, so Plot left it out.",
      "Media page has an unsafe file path, so Plot left it out.",
    ]);
    expect(doc().devices).toHaveLength(0);

    const done = await ok("job", "import-kvjob", "W", file);
    expect(done.changed).toBe(true);
    expect(done.label).toBe("Import walk Collier walk");
    const after = doc();
    const b02 = allSheets(after).find((s) => drawingNumber(s.id) === "B02")!;
    const b03 = allSheets(after).find((s) => drawingNumber(s.id) === "B03")!;
    expect([b02.building, b02.wing, b02.buildingFloor, b02.suitePage]).toEqual(["Main", "North", 1, "walkthru:page-a"]);
    expect([b03.buildingFloor, b03.suitePage]).toEqual([2, "walkthru:page-b"]);
    expect(b02.viewport.underlay?.source.fileName).toBe("first.pdf");
    expect(b03.viewport.underlay?.source.pageCount).toBe(1);
    expect(after.devices).toHaveLength(5);
    const bySuite = (id: string) => after.devices.find((d) => d.suiteId === id)!;
    expect(bySuite("sd-1").name).toBe("C-1-01");
    expect(deviceField(bySuite("sd-1"), "location")).toBe("Lobby");
    expect(bySuite("sd-1").fieldEvidence).toEqual(walkEvidence);
    expect(bySuite("sd-1").description).toBe("Lobby camera\n\nAudio note 1\nAudio note 2\n\nChecklist: Mount verified");
    expect(bySuite("sd-2").description).toBe("Check door swing");
    expect(bySuite("sd-1").wing).toBe("East");
    expect(b02.shapes.filter((shape) => shape.layerId === LAYER_FIELD_MARKS).map((shape) => shape.id).sort())
      .toEqual(["field-mark-callout-1", "field-mark-line-1", "field-mark-note-1", "field-mark-pin-1"]);
    expect(b02.shapes.find((shape) => shape.id === "field-mark-callout-1")?.geom.kind).toBe("callout");
    const { kvjob } = await ok("job", "export-kvjob", "W");
    const exported = unzipSync(readFileSync(path.join(root, kvjob)));
    const manifest = JSON.parse(strFromU8(exported["package.json"]!));
    const exportedCamera = manifest.items.find((entry: { suiteId: string }) => entry.suiteId === "sd-1");
    expect(exportedCamera).toMatchObject({ ...walkEvidence, mediaIds: ["m1"] });
    const exportedDoor = manifest.items.find((entry: { suiteId: string }) => entry.suiteId === "sd-2");
    expect(exportedDoor.notes).toBe("Check door swing");
    expect(exportedDoor).not.toHaveProperty("description");
    expect(manifest.media).toEqual([{ mediaId: "m1", kind: "photo", file: "media/item-6d31.jpg", suiteId: "sd-1" }]);
    expect(exported["media/item-6d31.jpg"]).toEqual(new Uint8Array([0, 1, 255]));
    expect(bySuite("sd-2").wing).toBeUndefined();
    expect(bySuite("sd-4").name).not.toBe("C-1-01");
    expect(bySuite("sd-3").name).toMatch(/^C-1-/);
    // The spot on the page lands on the same spot of the plan placed under it.
    const plan = b02.viewport.underlay!.placement;
    const at = bySuite("sd-1").placement as { xIn: number; yIn: number };
    expect(at.xIn).toBeCloseTo(plan.xIn + 0.25 * plan.widthIn, 3);
    expect(at.yIn).toBeCloseTo(plan.yIn + 0.5 * plan.heightIn, 3);

    const again = await ok("job", "import-kvjob", "W", file);
    expect(again.changed).toBe(false);
    expect(again.alreadyHere.count).toBe(5);
    expect(again.alreadyHere.tags).toEqual(["C-1-01", "CR-1-01", bySuite("sd-3").name, bySuite("sd-4").name, "WAP-2-01"]);
    expect(again.pages.every((p: any) => p.already)).toBe(true);
    expect(allSheets(doc()).length).toBe(allSheets(after).length);
    expect(doc().devices).toHaveLength(5);
  }, 60_000);

  it("refuses a file that is not a Walkthru walk, with a plain reason", async () => {
    expect(() => readWalkFile(zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", sourceApp: "survey" })) }))).toThrow(/comes from Survey.*supports Plot and Walkthru files.*Use Import field changes/);
    expect(() => readWalkFile(strToU8("not a zip"))).toThrow(/not a job file/);
    const bad = await run("job", "import-kvjob", "W", path.join(root, "missing.kvjob"));
    expect(bad.ok).toBe(false);
  });

  it("takes a job that began in Survey, and still refuses field changes of a Plot job (KAL-1055)", () => {
    const fromSurvey = (app: string) => zipSync({ "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", sourceApp: "survey", job: { suiteJobId: "j", name: "J", source: { app, nativeId: "j", version: 1 } }, pages: [], items: [] })) });
    expect(readWalkFile(fromSurvey("survey")).pkg.job?.name).toBe("J");
    expect(() => readWalkFile(fromSurvey("plot"))).toThrow(/comes from Survey.*Use Import field changes/);
  });

  it("names a Survey page by its drawing, with no file ending, and says which page of a longer file (KAL-1055)", async () => {
    const page = (pageId: string, title: string) => ({ pageId, file: "pages/p.pdf", title, source: { app: "survey", nativeId: pageId } });
    const pkg = { format: "kalvoe.job", sourceApp: "survey", job: { suiteJobId: "j", name: "J", source: { app: "survey", nativeId: "j" } }, pages: [page("aaa:1", "Ground floor.pdf"), page("bbb:1", "Plans.pdf"), page("bbb:2", "Plans.pdf")], items: [] };
    const plan = await planWalkImport(newProjectDocument({ name: "J" }), readWalkFile(zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/p.pdf": await pdf(1) })));
    expect(plan.pages.map((made) => made.title)).toEqual(["Ground floor", "Plans, page 1", "Plans, page 2"]);
  });

  it("shows the counts in the desk's review window", () => {
    const html = renderWalkReviewHtml({
      source: "Collier walk",
      plan: { pages: [{ page: "P1", sheet: "B02", title: "First Floor Plan", isNew: true }], devices: [{ tag: "C-1-01", block: "Verkada CD43", sheet: "B02", suiteId: "sd-1" }], byBlock: [{ block: "Verkada CD43", count: 1 }], notInJob: [{ category: "Fire alarm", count: 2, tags: ["FA-1"], choices: [{ blockId: "b-fa", name: "FA Pull" }] }], alreadyHere: { count: 3, tags: [] }, notes: ["A note"], actions: [{ type: "clearSelection" }] },
    });
    expect(html).toContain("Not in this job");
    expect(html).toContain("Already here");
    expect(html).toContain("data-wr-import");
    expect(html).toContain("Verkada CD43");
    expect(html).toContain(`data-wr-pick="Fire alarm"`);
    expect(html).toContain(`<option value="b-fa">FA Pull</option>`);
  });

  it("keeps Category rows in stable order when picking Blocks (#569) without saying Not in this job 0 (#550)", () => {
    const base = { pages: [], devices: [], byBlock: [], alreadyHere: { count: 0, tags: [] }, notes: [], actions: [{ type: "clearSelection" as const }] };
    const choices = [{ blockId: "b-1", name: "Block one" }];
    const picked = (category: string) => ({ category, count: 0, tags: [], choices, blockId: "b-1", block: "Block one" });
    const heads = (html: string) => [...html.matchAll(/<h3>([^<]+) <span class="num">(\d+)<\/span><\/h3>/g)].map((m) => `${m[1]} ${m[2]}`);
    const pickOrder = (html: string) => [...html.matchAll(/data-wr-pick="([^"]+)"/g)].map((m) => m[1]);
    // The tester's walk: Camera, Door and Intercom, all three with a Block picked.
    const all = renderWalkReviewHtml({ source: "RT Camden QA", plan: { ...base, notInJob: [picked("Camera"), picked("Door"), picked("Intercom")] } });
    expect(heads(all)).toEqual(["Block for each Category 3"]);
    expect(all).not.toContain("Not in this job");
    expect(pickOrder(all)).toEqual(["Camera", "Door", "Intercom"]);
    expect(all).toContain("Pick a Block to bring a Category in, or leave it out.");
    // Picking the first category must NOT jump it below the second unpicked category (#569).
    const mixed = renderWalkReviewHtml({ source: "Walk", plan: { ...base, notInJob: [picked("Quokka Sensor"), { category: "Wombat Camera", count: 2, tags: ["W-1", "W-2"], choices }] } });
    expect(heads(mixed)).toEqual(["Block for each Category 2"]);
    expect(pickOrder(mixed)).toEqual(["Quokka Sensor", "Wombat Camera"]);
    expect(mixed).toContain("2 devices are still left out.");
    expect(mixed.match(/wr-hint/g)).toHaveLength(1);
    expect(mixed).toContain('id="wr-pick-0"');
    expect(mixed).toContain('id="wr-pick-1"');
  });

  it("takes a walk as Walkthru sends it: a Category with no Type, a turned page, a picture page and Walkthru's own notes", async () => {
    await ok("job", "new", "T", "--name", "T");
    const made = await PDFDocument.create();
    made.addPage([1224, 792]);
    made.addPage([792, 612]).setRotation(degrees(90));
    const pkg = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      job: { suiteJobId: "walk-2", name: "Turned walk", source: src("walk-2") },
      pages: [
        { pageId: "P01", file: "pages/P01.pdf", pageIndex: 1, widthPt: 792, heightPt: 612, title: "Level 2", source: src("f1:1") },
        { pageId: "P02", file: "pages/P02.heic", pageIndex: 0, widthPt: 400, heightPt: 300, title: "Roof", source: src("f2:0") },
      ],
      // Walkthru has no Category Types: a Camera comes with its Category alone.
      items: [item("t-1", "C-2-01", "P01", 0.1, 0.2, { categoryName: "Cameras" }), item("t-2", "WAP-2-01", "P01", 0.1, 0.2, { categoryName: "WAPs" })],
      annotations: [], media: [],
      notes: ["P02 (\"Roof\") is a HEIC picture, not a PDF. It is saved as it is: pages/P02.heic."],
    };
    const file = path.join(root, "turned.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/P01.pdf": await made.save(), "pages/P02.heic": new Uint8Array([1, 2, 3]) }));
    const dry = await ok("job", "import-kvjob", "T", file, "--dry-run");
    expect(dry.notes[0]).toMatch(/is a HEIC picture/);
    expect(dry.notes.join(" ")).toMatch(/P02 is left out: it is a HEIC picture, and Plot reads PDF pages only/);
    const cameras = dry.notInJob.find((one: any) => one.category === "Cameras");
    expect(cameras.blocks).toEqual(expect.arrayContaining(["Verkada CD43", "Verkada CD53"]));
    expect(cameras.blocks).not.toContain("WAP");
    expect((await run("job", "import-kvjob", "T", file, "--block", "Cameras=WAP")).ok).toBe(false);
    expect((await run("job", "import-kvjob", "T", file, "--block", "Doors=CR")).ok).toBe(false);

    const done = await ok("job", "import-kvjob", "T", file, "--block", "Cameras=Verkada CD53");
    expect(done.byBlock).toEqual({ "Verkada CD53": 1, WAP: 1 });
    expect(done.notInJob).toMatchObject([{ category: "Cameras", count: 0, block: "Verkada CD53" }]);
    const d = readPlot(path.join(root, "T", "T.plt")).document;
    const sheet = allSheets(d).find((one) => one.suitePage === "walkthru:f1:1")!;
    const plan = sheet.viewport.underlay!.placement;
    // The page shows turned a quarter, so it stands taller than wide.
    expect(plan.heightIn).toBeGreaterThan(plan.widthIn);
    // Walkthru measures on the upright page: 0.1 across and 0.2 down is 0.8 across and 0.1 down as it shows.
    const at = d.devices.find((one) => one.suiteId === "t-1")!.placement as { xIn: number; yIn: number };
    expect(d.devices.find((one) => one.suiteId === "t-1")!.name).toBe("C-2-01");
    expect(at.xIn).toBeCloseTo(plan.xIn + 0.8 * plan.widthIn, 3);
    expect(at.yIn).toBeCloseTo(plan.yIn + 0.1 * plan.heightIn, 3);
  });

  it("turns a spot measured on the upright page to the page as it shows", () => {
    const p = { x: 0.1, y: 0.2 };
    expect(shownSpot(p, 0)).toEqual(p);
    expect(shownSpot(p, 90)).toEqual({ x: 0.8, y: 0.1 });
    expect(shownSpot(p, 180).x).toBeCloseTo(0.9);
    expect(shownSpot(p, 270)).toEqual({ x: 0.2, y: 0.9 });
  });

  it("parses First Floor, Second Floor and Cellar cleanly and keeps unparsed floor words in untitled Sheet names (#530)", async () => {
    await ok("job", "new", "FL", "--name", "FL");
    const pkg = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      job: { suiteJobId: "walk-fl", name: "Floors walk", source: src("walk-fl") },
      pages: [
        { pageId: "P01", file: "pages/p.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, floor: "Cellar", source: src("fl-1") },
        { pageId: "P02", file: "pages/p.pdf", pageIndex: 1, widthPt: 1224, heightPt: 792, floor: "First Floor", source: src("fl-2") },
        { pageId: "P03", file: "pages/p.pdf", pageIndex: 2, widthPt: 1224, heightPt: 792, floor: "Second Floor", source: src("fl-3") },
        { pageId: "P04", file: "pages/p.pdf", pageIndex: 3, widthPt: 1224, heightPt: 792, floor: "Cellar mezzanine", source: src("fl-4") },
      ],
      items: [], annotations: [], media: [],
    };
    const file = path.join(root, "floors.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/p.pdf": await pdf(4) }));
    const done = await ok("job", "import-kvjob", "FL", file);
    const sheets = allSheets(readPlot(path.join(root, "FL", "FL.plt")).document);
    const bySuite = (k: string) => sheets.find((s) => s.suitePage === k)!;
    expect(bySuite("walkthru:fl-1").buildingFloor).toBe(-1);
    expect(bySuite("walkthru:fl-2").buildingFloor).toBe(1);
    expect(bySuite("walkthru:fl-3").buildingFloor).toBe(2);
    expect(bySuite("walkthru:fl-4").name).toBe("Cellar mezzanine Plan");
    // Only the truly unreadable label emits a fallback note.
    expect(done.notes.filter((n: string) => n.includes("can't read"))).toHaveLength(1);
    expect(done.notes.join(" ")).toContain("Cellar mezzanine");
  });

  it("imports both items when a walk file repeats a suiteId from Duplicate page in an empty job (#578)", async () => {
    await ok("job", "new", "DUP", "--name", "DUP");
    const sharedSuiteId = "20b8e348-935e-4385-a408-0eb10d897777";
    const pkg = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      job: { suiteJobId: "walk-dup", name: "Pass77 Page QA", source: src("walk-dup") },
      pages: [
        { pageId: "P01", file: "pages/p1.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, building: "Pass80 Hall", floor: "1", title: "Original", source: src("orig-page") },
        { pageId: "P02", file: "pages/p2.pdf", pageIndex: 0, widthPt: 1224, heightPt: 792, title: "Copy", source: src("copy-page") },
      ],
      items: [
        // Duplicate copy listed first with no place fields; original listed second with wing + location.
        { suiteId: sharedSuiteId, tag: "CR-1-01", library: { categoryName: "Doors", typeName: "CR" }, pageId: "P02", position: { x: 0.3, y: 0.4 }, mediaIds: [], source: src("7903aa0e-copy") },
        { suiteId: sharedSuiteId, tag: "CR-1-01", library: { categoryName: "Doors", typeName: "CR" }, pageId: "P01", position: { x: 0.3, y: 0.4 }, building: "Pass80 Hall", wing: "East", floor: "1", location: "Main Entry", mediaIds: [], source: src("e04f6743-orig") },
      ],
      annotations: [], media: [],
    };
    const file = path.join(root, "dup-page.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)), "pages/p1.pdf": await pdf(1), "pages/p2.pdf": await pdf(1) }));

    const dry = await ok("job", "import-kvjob", "DUP", file, "--dry-run");
    expect(dry.alreadyHere).toEqual({ count: 0, tags: [] });
    expect(dry.devices).toBe(2);

    const done = await ok("job", "import-kvjob", "DUP", file);
    expect(done.changed).toBe(true);
    expect(done.alreadyHere).toEqual({ count: 0, tags: [] });
    const after = readPlot(path.join(root, "DUP", "DUP.plt")).document;
    expect(after.devices).toHaveLength(2);
    const p1Sheet = allSheets(after).find((s) => s.suitePage === "walkthru:orig-page")!;
    const p2Sheet = allSheets(after).find((s) => s.suitePage === "walkthru:copy-page")!;
    const onP1 = after.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === p1Sheet.id)!;
    const onP2 = after.devices.find((d) => d.placement.kind === "placed" && d.placement.sheetId === p2Sheet.id)!;
    expect(onP1).toBeDefined();
    expect(onP2).toBeDefined();
    expect(onP1.suiteId).not.toBe(onP2.suiteId);
    expect(onP1.wing).toBe("East");
    expect(deviceField(onP1, "location")).toBe("Main Entry");

    const unchanged = fieldSuggestions(after, pkg).suggestions;
    expect(unchanged.filter((s) => s.kind === "move" || s.kind === "location" || s.kind === "new")).toEqual([]);
    const returned = {
      ...pkg,
      sourceApp: "survey",
      items: pkg.items.map((item) => ({ ...item, position: { x: item.position.x + 0.05, y: item.position.y } })),
    };
    const walkMoves = fieldSuggestions(after, { ...returned, sourceApp: "walkthru" }).suggestions.filter((s) => s.kind === "move");
    const surveyMoves = fieldSuggestions(after, returned).suggestions.filter((s) => s.kind === "move");
    expect(walkMoves.map((s) => s.deviceId)).toEqual([onP2.id, onP1.id]);
    expect(surveyMoves).toEqual(walkMoves);

    // Re-importing the exact same .kvjob recognizes both devices as already here and adds nothing.
    const again = await ok("job", "import-kvjob", "DUP", file);
    expect(again.changed).toBe(false);
    expect(again.alreadyHere.count).toBe(2);
    expect(readPlot(path.join(root, "DUP", "DUP.plt")).document.devices).toHaveLength(2);
  });
});
