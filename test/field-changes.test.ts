import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { LAYER_FIELD_MARKS } from "../src/document/layers.ts";
import { renderFieldReviewHtml } from "../src/sheet/field-review.ts";
import { blockForItem, markupShape, sameSuggestions, type FieldSuggestion } from "../src/document/field-changes.ts";
import { shapeTextHeightIn } from "../src/document/print-text.ts";
import { deviceSuiteId } from "../src/document/device.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";

/** KAL-619: Survey's field changes come back to Plot as suggestions the designer accepts. */
const root = mkdtempSync(path.join(tmpdir(), "plot-field-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const doc = (): any => readPlot(path.join(root, "F", "F.plt")).document;

describe("field changes from Survey", () => {
  it("takes picked changes as the job reads now, and none of them when one is gone or different (KAL-1005)", () => {
    const tag = (n: number, deviceId: string, newTag: string): FieldSuggestion => ({ kind: "tag", n, deviceId, newTag, words: newTag });
    const now = [tag(1, "d2", "C-2"), tag(2, "d3", "C-3")];
    expect(sameSuggestions([tag(4, "d3", "C-3")], now)).toEqual([now[1]]);
    expect(sameSuggestions([tag(1, "d1", "C-1"), tag(2, "d2", "C-2")], now)).toBeNull();
  });

  it("lists a move, a retag, a new Location, a found Device and a red line, then accepts them in one step", async () => {
    await ok("job", "new", "F", "--name", "F");
    await ok("device", "add", "F", "--block", "block-c", "--sheet", "B01", "--at", "5,5", "--at", "9,5");
    await ok("job", "export-kvjob", "F");
    const sent = unzipSync(new Uint8Array(readFileSync(path.join(root, "F", "F.kvjob"))));
    const pkg = JSON.parse(strFromU8(sent["package.json"]!));
    const [one, two] = pkg.items;
    const page = pkg.pages.find((p: any) => p.pageId === one.pageId);
    // What Survey sends back: the same package, from Survey, with the field's changes.
    const back = {
      ...pkg,
      sourceApp: "survey",
      items: [
        { ...one, position: { x: one.position.x + 0.05, y: one.position.y } },
        { ...two, tag: "C-1-09", location: "Gym" },
        { suiteId: "survey-marker-10", tag: "C-1-10", library: { categoryName: one.library.categoryName, typeName: one.library.typeName }, pageId: page.pageId, position: { x: 0.5, y: 0.5 }, mediaIds: [], source: { app: "survey" } },
      ],
      annotations: [
        { kind: "markup", shape: "cloud", pageId: page.pageId, points: [{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }], author: "Field tech" },
        { kind: "markup", shape: "text", pageId: page.pageId, points: [{ x: 0.4, y: 0.4 }], text: "Conduit here" },
      ],
    };
    const file = path.join(root, "back.kvjob");
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(back)) }));
    const listed = await ok("job", "field-changes", "F", file);
    expect(listed.from).toBe("survey");
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["move", "tag", "location", "new", "redline", "redline"]);
    expect(listed.suggestions[0].words).toMatch(/^Move C-1-01 /);
    expect(listed.suggestions[3].words).toMatch(/^Add C-1-10 /);
    // A page of another drawing is named as a person knows it, never by its id.
    const other = { ...back, pages: [{ ...page, pageId: "70c79cbb:1", title: "F - B02 Site plan.pdf", source: { app: "survey", nativeId: "70c79cbb:1" } }],
      items: [{ ...one, pageId: "70c79cbb:1", position: { x: 0.9, y: 0.9 } }], annotations: [{ ...back.annotations[0], pageId: "70c79cbb:1" }] };
    writeFileSync(path.join(root, "other.kvjob"), zipSync({ "package.json": strToU8(JSON.stringify(other)) }));
    const left = (await ok("job", "field-changes", "F", path.join(root, "other.kvjob"))).notes;
    expect(left.join(" ")).toContain("moved to F - B02 Site plan, which is not in this job");
    expect(left.join(" ")).not.toContain("70c79cbb");
    const before = doc().devices.find((d: any) => d.name === "C-1-01").placement;
    await ok("job", "field-changes", "F", file, "--accept", "all");
    const after = doc();
    const moved = after.devices.find((d: any) => d.name === "C-1-01").placement;
    expect(moved.xIn).toBeGreaterThan(before.xIn);
    expect(after.devices.some((d: any) => d.name === "C-1-09")).toBe(true);
    expect(after.devices).toHaveLength(3);
    // The found Device keeps the Tag and the shared id Survey gave it, so reading the file again does not add it twice.
    expect(after.devices.find((d: any) => d.name === "C-1-10")?.suiteId).toBe("survey-marker-10");
    const marks = after.sections.flatMap((s: any) => s.sheets).flatMap((s: any) => s.shapes).filter((shape: any) => shape.layerId === LAYER_FIELD_MARKS);
    expect(marks.map((m: any) => m.geom.kind).sort()).toEqual(["cloud", "text"]);
    expect(marks.every((m: any) => m.stroke.color === "#d32f2f")).toBe(true);
    // Read again, the same file has nothing left but what was not taken: the job matches the field now.
    const again = await ok("job", "field-changes", "F", file);
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("move");
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("tag");
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("redline");
    expect(again.suggestions.map((s: any) => s.kind)).not.toContain("new");
  }, 180_000);

  it("refuses a file that is not a job file", async () => {
    const bad = path.join(root, "bad.kvjob");
    writeFileSync(bad, "not a zip");
    const r = await runCommand(root, ["job", "field-changes", "F", bad]);
    expect(r.ok).toBe(false);
    expect((r as any).error).toMatch(/not a job file/);
  });
});

describe("what Survey sends that Plot reads", () => {
  it("finds a found Device's Block by library id first, then by names, then by a Category's one Block", async () => {
    const d = doc();
    const block = d.stencil.blocks.find((b: any) => b.categoryId)!;
    const category = d.stencil.categories.find((c: any) => c.id === block.categoryId)!;
    const withIds = { ...d, stencil: { ...d.stencil, blocks: d.stencil.blocks.map((b: any) => (b.id === block.id ? { ...b, libraryEntryId: "lib-type-1" } : b)) } };
    expect(blockForItem(withIds, { library: { typeEntryId: "lib-type-1", typeName: "Something else" } })?.id).toBe(block.id);
    expect(blockForItem(d, { library: { categoryName: category.name, typeName: block.name } })?.id).toBe(block.id);
    expect(blockForItem(d, { library: { categoryName: "No such Category", typeName: block.name } })).toBeUndefined();
    const inCategory = d.stencil.blocks.filter((b: any) => b.categoryId === category.id);
    expect(blockForItem(d, { library: { categoryName: category.name } })?.id).toBe(inCategory.length === 1 ? block.id : undefined);
  });

  it("draws a pen stroke along its whole path and an ellipse as a closed ring", () => {
    const d = doc();
    const sheet = allSheets(d).find((s: any) => s.kind === "plan") ?? allSheets(d)[0]!;
    const page = { pageId: "B01", widthPt: 2592, heightPt: 1728 };
    const pen = markupShape(sheet, page, { kind: "markup", shape: "pen", pageId: "B01", points: [{ x: 0.2, y: 0.2 }, { x: 0.25, y: 0.22 }, { x: 0.3, y: 0.2 }] }, "p1")!;
    expect(pen.geom.kind).toBe("pen");
    expect((pen.geom as any).points).toHaveLength(3);
    const ring = markupShape(sheet, page, { kind: "markup", shape: "ellipse", pageId: "B01", points: [{ x: 0.2, y: 0.2 }, { x: 0.4, y: 0.3 }] }, "e1")!;
    expect(ring.geom).toMatchObject({ kind: "polyline", closed: true });
  });

  it("uses Survey's 1 PDF pt move threshold so 2 pt moves are suggested and 0.5 pt stays put (#529)", async () => {
    const d = doc();
    const sheet = allSheets(d).find((s: any) => s.kind === "plan") ?? allSheets(d)[0]!;
    const device = d.devices.find((one: any) => one.placement.kind === "placed" && one.placement.sheetId === sheet.id)!;
    const { pageFraction } = await import("../src/document/kvjob.ts");
    const { planToPaper, sheetViewports } = await import("../src/document/viewports.ts");
    const { fieldSuggestions } = await import("../src/document/field-changes.ts");
    const paper = planToPaper(sheetViewports(sheet)[0]!, device.placement);
    const runAt = (widthPt: number, heightPt: number, movePt: number) => {
      const origin = pageFraction(paper, widthPt, heightPt);
      const pkg = {
        format: "kalvoe.job",
        sourceApp: "survey",
        pages: [{ pageId: "B01", widthPt, heightPt, source: { app: "plot", nativeId: sheet.id } }],
        items: [{ suiteId: device.suiteId || device.id, tag: device.name, pageId: "B01", position: { x: origin.x + movePt / widthPt, y: origin.y } }],
      };
      return fieldSuggestions(d, pkg).suggestions.filter((s) => s.kind === "move");
    };
    // Arch D (36x24 in = 2592x1728 pt): 0.5 pt stays put, 2 pt (~0.028 in, under old 0.05 in) is suggested.
    expect(runAt(2592, 1728, 0.5)).toHaveLength(0);
    expect(runAt(2592, 1728, 2)).toHaveLength(1);
    expect(runAt(2592, 1728, 6)).toHaveLength(1);
    // 11x17 (1224x792 pt): same 1 PDF pt rule on the exported page.
    expect(runAt(1224, 792, 0.5)).toHaveLength(0);
    expect(runAt(1224, 792, 2)).toHaveLength(1);
  });

  it("matches Walkthru-originated pages via Sheet.suitePage so send-back moves and redlines are suggested (#534)", async () => {
    const base = doc();
    const origSheet = allSheets(base).find((s: any) => s.kind === "plan") ?? allSheets(base)[0]!;
    const device = base.devices.find((one: any) => one.placement.kind === "placed" && one.placement.sheetId === origSheet.id)!;
    const withSuitePage = {
      ...base,
      sections: base.sections.map((section: any) => ({
        ...section,
        sheets: section.sheets.map((s: any) => (s.id === origSheet.id ? { ...s, suitePage: "walkthru:floor-1:0" } : s)),
      })),
    };
    const { pageFraction } = await import("../src/document/kvjob.ts");
    const { planToPaper, sheetViewports } = await import("../src/document/viewports.ts");
    const { fieldSuggestions } = await import("../src/document/field-changes.ts");
    const paper = planToPaper(sheetViewports(origSheet)[0]!, device.placement);
    const origin = pageFraction(paper, 2592, 1728);
    // Survey send-back keeps Walkthru pageId "P01" and source { app: "walkthru", nativeId: "floor-1:0" }.
    const pkg = {
      format: "kalvoe.job",
      sourceApp: "survey",
      pages: [{ pageId: "P01", widthPt: 2592, heightPt: 1728, source: { app: "walkthru", nativeId: "floor-1:0" } }],
      items: [{ suiteId: device.suiteId || device.id, tag: device.name, pageId: "P01", position: { x: origin.x + 62 / 2592, y: origin.y - 19 / 1728 } }],
      annotations: [{ kind: "markup", shape: "cloud", pageId: "P01", points: [{ x: 0.2, y: 0.2 }, { x: 0.3, y: 0.3 }], author: "Grok" }],
    };
    const { suggestions, notes } = fieldSuggestions(withSuitePage, pkg);
    expect(notes).toEqual([]);
    expect(suggestions.map((s) => s.kind)).toEqual(["move", "redline"]);
    expect(suggestions[0]).toMatchObject({ kind: "move", sheetId: origSheet.id });
    expect(suggestions[1]).toMatchObject({ kind: "redline", sheetId: origSheet.id });

    // Also matches when suitePage was stored by Walkthru pageId ("walkthru:P01").
    const withPageIdKey = {
      ...base,
      sections: base.sections.map((section: any) => ({
        ...section,
        sheets: section.sheets.map((s: any) => (s.id === origSheet.id ? { ...s, suitePage: "walkthru:P01" } : s)),
      })),
    };
    const resByPageId = fieldSuggestions(withPageIdKey, {
      ...pkg,
      pages: [{ pageId: "P01", widthPt: 2592, heightPt: 1728, source: { app: "walkthru" } }],
    });
    expect(resByPageId.suggestions.map((s) => s.kind)).toEqual(["move", "redline"]);
  });
});

describe("the desk's Field changes window", () => {
  it("groups the suggestions, ticks the ones it can accept, and says when nothing changed", () => {
    const html = renderFieldReviewHtml({
      source: "Survey",
      notes: [],
      suggestions: [
        { n: 1, kind: "move", words: "Move C-1-01 0.40 in on the printed B01, where the field put it", deviceId: "d1", sheetId: "B1", dxIn: 1, dyIn: 0 },
        { n: 2, kind: "new", words: "The field found X-1 (Widget) on B01. No Block in this job matches it, so add it by hand", sheetId: "B1", at: { xIn: 1, yIn: 1 }, blockId: null, newTag: "X-1" },
      ],
    });
    expect(html).toContain("Field changes from Survey");
    expect(html).toContain("Moved <span class=\"num\">1</span>");
    expect(html).toContain("Found in the field");
    expect(html).toMatch(/data-fr-pick="1" checked/);
    expect(html).toMatch(/data-fr-pick="2" disabled/);
    expect(html).toContain("Accept 1");
    const none = renderFieldReviewHtml({ source: "Survey", notes: [], suggestions: [] });
    expect(none).toContain("the job already matches the field");
    expect(none).not.toContain("data-fr-accept");
    // Plot #547: every item left out is not "already matches".
    const allOut = renderFieldReviewHtml({ source: "Survey", notes: ["IC-1-01 is on no page of this job, so it is left out.", "D-1-01 is on no page of this job, so it is left out."], suggestions: [] });
    expect(allOut).not.toContain("already matches");
    expect(allOut).toContain("all 2 items are on pages it doesn't have");
    expect(allOut).toContain("Import the walk into this job first");
  });
});

it("previews and saves Survey evidence on the matching device", async () => {
  await ok("job", "new", "Evidence", "--name", "Evidence");
  await ok("device", "add", "Evidence", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  const plot = path.join(root, "Evidence", "Evidence.plt");
  const getDevice = () => readPlot(plot).document.devices[0]!;
  const device = getDevice();
  const suiteId = deviceSuiteId(device);
  const packagePath = "Evidence/return.kvjob";
  const save = (fields: Record<string, unknown>) => {
    writeFileSync(path.join(root, packagePath), zipSync({
      "package.json": strToU8(JSON.stringify({
        format: "kalvoe.job", sourceApp: "survey", items: [{ suiteId, ...fields }],
      })),
    }));
  };
  save({ description: "North entry", notes: "Conduit is blocked", checklist: { summary: "2 of 3 complete" } });
  const preview = await ok("job", "field-changes", "Evidence", packagePath);
  expect(preview.suggestions).toHaveLength(1);
  expect(JSON.stringify(preview)).toContain("2 of 3 complete");
  expect(getDevice().description).toBe("");
  await ok("job", "field-changes", "Evidence", packagePath, "--accept", "all");
  expect(getDevice().description).toBe("North entry\n\nConduit is blocked\n\nChecklist: 2 of 3 complete");
  expect((await ok("job", "field-changes", "Evidence", packagePath)).suggestions).toHaveLength(0);
  save({ description: " ", notes: "", checklistSummary: " " });
  expect((await ok("job", "field-changes", "Evidence", packagePath)).suggestions).toHaveLength(0);
  expect(getDevice().description).toContain("North entry");
});

it("round-trips accepted Survey evidence and editable redlines through a second package", async () => {
  await ok("job", "new", "TwoHop", "--name", "TwoHop");
  await ok("device", "add", "TwoHop", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  await ok("sheet", "add", "TwoHop", "--section", "B", "--name", "Second Floor", "--floor", "2");
  const manifest = async () => {
    const { kvjob } = await ok("job", "export-kvjob", "TwoHop");
    return JSON.parse(strFromU8(unzipSync(readFileSync(path.join(root, kvjob)))["package.json"]!));
  };
  const first = await manifest();
  const checklistAnswers = Array.from({ length: 25 }, (_, index) => ({
    id: `question-${index}`, label: `Question ${index}`, selection: [false, 0, "Complete"][index % 3]!,
  }));
  const evidence = { description: "North entry", notes: "Blocked conduit", checklist: { summary: "2 of 3", checked: ["power", "cable"] }, checklistAnswers };
  const position = { x: 0.11234567, y: 0.71234567 };
  const points = [{ x: 0.3, y: 0.3 }, { x: 0.35, y: 0.4 }];
  const line = { kind: "markup", id: "field-mark-shared", shape: "line", pageId: "B01", points, color: "#ff0000" };
  const otherLine = { ...line, pageId: "B02" };
  const send = (pkg: object, accept = true) => {
    writeFileSync(path.join(root, "TwoHop", "return.kvjob"), zipSync({
      "package.json": strToU8(JSON.stringify({ ...pkg, sourceApp: "survey" })),
    }));
    return ok("job", "field-changes", "TwoHop", "TwoHop/return.kvjob", ...(accept ? ["--accept", "all"] : []));
  };
  await send({ ...first, items: [{ ...first.items[0], ...evidence, position }], annotations: [line, line, otherLine] });
  const second = await manifest();
  expect(second.items[0]).toMatchObject(evidence);
  expect(second.items[0].checklistAnswers).toEqual(checklistAnswers);
  expect(second.items[0].position).toEqual(position);
  expect(second.annotations.filter((mark: { kind?: string }) => mark.kind === "markup")).toEqual([line, otherLine]);
  expect((await send(second)).changed).toBe(false);
  const jitter = { ...line, points: [{ x: points[0]!.x + 0.00005, y: points[0]!.y }, points[1]!] };
  expect((await send({ ...second, annotations: [jitter, otherLine] }, false)).suggestions).toEqual([]);

  const edited = { ...line, shape: "text", text: "Reroute conduit", points: [points[0]], color: "#123456" };
  const edit = { ...second, annotations: [edited, otherLine] };
  expect((await send(edit, false)).suggestions).toMatchObject([{ kind: "redline-update" }]);
  await send(edit);
  expect((await manifest()).annotations).toEqual([edited, otherLine]);
  expect((await send(edit, false)).suggestions).toEqual([]);

  const readMark = () => allSheets(readPlot(path.join(root, "TwoHop", "TwoHop.plt")).document).find((sheet) => drawingNumber(sheet.id) === line.pageId)!
    .shapes.find((shape) => shape.id === line.id)!.geom;
  const longer = { ...edited, text: "Reroute conduit across the corridor and enter the next room" };
  await send({ ...second, annotations: [longer, otherLine] });
  // A note too long for one 4 in line wraps in a 4 in column, its box as tall as its lines (Plot #732).
  expect(readMark()).toMatchObject({ kind: "text", text: longer.text, widthIn: 4, heightIn: shapeTextHeightIn(longer.text, 4) });
  expect(shapeTextHeightIn(longer.text, 4)).toBeGreaterThan(0.3);

  const bent = { ...edited, shape: "callout", points: [points[0], { x: 0.33, y: 0.36 }, points[1]] };
  await send({ ...second, annotations: [bent, otherLine] });
  expect(readMark()).toHaveProperty("knee");
  const straight = { ...bent, text: longer.text, points };
  await send({ ...second, annotations: [straight, otherLine] });
  expect(readMark()).toMatchObject({ kind: "callout", text: longer.text, widthIn: 4, heightIn: shapeTextHeightIn(longer.text, 4) });
  expect(readMark()).not.toHaveProperty("knee");

  // Survey says how each mark looks: a note keeps its size and gets no border, a box at an angle stays at its angle.
  const corner = (x: number, y: number) => ({ x, y });
  const note = { ...line, id: "field-mark-note", shape: "text", points: [corner(0.2, 0.2)], text: "Confirm height", style: { fontSize: 16, padding: 4 },
    box: [corner(0.2, 0.2), corner(0.4, 0.2), corner(0.4, 0.23), corner(0.2, 0.23)] };
  const tilted = { ...line, id: "field-mark-tilted", shape: "rectangle", rotationDeg: 30, style: { width: 3, fill: "#ffee00" },
    points: [corner(0.5, 0.5), corner(0.55, 0.55), corner(0.53, 0.6), corner(0.48, 0.55)] };
  const looked = { ...second, annotations: [edited, otherLine, note, tilted] };
  await send(looked);
  const shapes = allSheets(readPlot(path.join(root, "TwoHop", "TwoHop.plt")).document).find((sheet) => drawingNumber(sheet.id) === "B01")!.shapes;
  const drawn = (id: string) => shapes.find((shape) => shape.id === id)!;
  expect(drawn("field-mark-note").geom).toMatchObject({ kind: "text", background: "none", weight: "regular" });
  expect((drawn("field-mark-note").geom as { sizePt: number }).sizePt).toBeGreaterThan(8);
  expect(drawn("field-mark-tilted")).toMatchObject({ geom: { kind: "polyline", closed: true }, fill: { kind: "solid", color: "#ffee00" } });
  expect((await send(looked, false)).suggestions).toEqual([]);
  await send({ ...second, annotations: [edited, otherLine], inspectedMarkups: [{ pageId: "B01", id: "field-mark-note" }, { pageId: "B01", id: "field-mark-tilted" }] });

  const omitted = { ...second, annotations: [otherLine] };
  expect((await send(omitted, false)).suggestions).toEqual([]);
  const deletion = { ...omitted, inspectedMarkups: [{ pageId: line.pageId, id: line.id }] };
  expect((await send(deletion, false)).suggestions).toMatchObject([{ kind: "redline-remove", words: "Delete red line on B01" }]);
  const fallback = { ...deletion, pages: second.pages.map((page: { pageId: string }) =>
    page.pageId === line.pageId ? { ...page, source: undefined } : page) };
  expect((await send(fallback, false)).suggestions).toMatchObject([{ kind: "redline-remove", words: "Delete red line on B01" }]);
  await send(fallback);
  expect((await manifest()).annotations).toEqual([otherLine]);
  expect((await send(deletion, false)).suggestions).toEqual([]);

  const after = readPlot(path.join(root, "TwoHop", "TwoHop.plt")).document;
  expect(after.devices[0]?.description).toBe("North entry\n\nBlocked conduit\n\nChecklist: 2 of 3");
  expect(allSheets(after).flatMap((sheet) => sheet.shapes).filter((shape) => shape.layerId === LAYER_FIELD_MARKS)).toHaveLength(1);
}, 120_000);

it.each(["field-changes", "import-kvjob"])("names the jobs root when %s rejects a relative package path", async (command) => {
  const result = await runCommand(root, ["job", command, "Evidence", "../return.kvjob"]);
  expect(result.ok).toBe(false);
  expect(JSON.stringify(result)).toContain(root);
  expect(JSON.stringify(result)).toContain("Copy or save");
});
