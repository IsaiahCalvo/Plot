import { readFileSync } from "node:fs";
import { PDFArray, PDFDict, PDFDocument, PDFName, PDFRef } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, createProject, renderIssuePdf } from "../src/document/index.ts";
import { applyWithHistory, createHistory } from "../src/document/history.ts";
import { parsePlot, serializePlot } from "../src/document/model.ts";
import { dxfToPdf } from "../src/document/dxf-to-pdf.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { cleanLayersOff, filterPlanLayers, groupPlanLayers, nextLayersOff, parseLayersOff, planLayersKey } from "../src/document/plan-layers.ts";
import { pdfPlanLayers, turnPdfLayersOff } from "../src/document/pdf-plan-layers.ts";
import { hiddenLayerNames } from "../src/document/print-underlay-pdf.ts";
import { hideNamed, planLayersConfig, usedGroupIds } from "../src/sheet/plan-layers-pdfjs.ts";
import { planVectorsFromOps } from "../src/document/underlay-vectors.ts";

/**
 * Plan layers (KAL-749): the floor plan's own CAD layers switched off on a Page. The desk's draw is pdf.js in the
 * browser (seen at 1440 px in the scratch shots); here the model, the PDF side and the pdf.js config it hands over.
 */

const OFFICE = new Uint8Array(readFileSync("test/fixtures/dxf/layered-office.dxf"));
const LAYERS = ["A-WALL", "A-DOOR", "A-FURN", "A-ANNO-DIMS", "A-HATCH", "A-ANNO-TEXT"];
type Doc = ReturnType<typeof createProject>;

let officePdf: Promise<Uint8Array> | null = null;
const office = (): Promise<Uint8Array> => (officePdf ??= dxfToPdf(OFFICE, "layered-office.dxf").then((made) => made.bytes));

async function planned(): Promise<Doc> {
  const bytes = await office();
  const doc = await PDFDocument.load(bytes);
  const { width, height } = doc.getPage(0).getSize();
  const document = applyAction({ document: createProject({ name: "Layers Job" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  return applyAction({ document, action: { type: "placeUnderlay", sheetId: "B1", fileName: "layered-office.pdf", mimeType: "application/pdf", bytesBase64: encodeUnderlayBytes(bytes), page: 1, pageCount: 1, sourceWidth: width, sourceHeight: height } });
}
const underlayOf = (document: Doc) => document.sections.find((s) => s.letter === "B")!.sheets[0]!.viewport.underlay!;

async function pdfjs() {
  return (await import(/* @vite-ignore */ "pdfjs-dist/legacy/build/pdf.mjs")) as typeof import("pdfjs-dist");
}

describe("plan layers, the names", () => {
  it("keeps names trimmed, once each, in a steady order, and reads damaged values as none", () => {
    expect(cleanLayersOff([" A-FURN", "A-ANNO-DIMS", "A-FURN", 3, ""])).toEqual(["A-ANNO-DIMS", "A-FURN"]);
    expect(parseLayersOff(["A-FURN"])).toEqual(["A-FURN"]);
    expect(parseLayersOff("A-FURN")).toBeUndefined();
    expect(parseLayersOff([])).toBeUndefined();
    expect(planLayersKey({ layersOff: ["A-FURN"] })).toContain("A-FURN");
    expect(planLayersKey({})).toBe("");
  });

  it("lists one row per name, on when any group of that name starts on, and only the page's own", () => {
    const groups = [{ id: "1R", name: "A-WALL", on: true }, { id: "2R", name: "A-FURN", on: false }, { id: "3R", name: "A-FURN", on: true }, { id: "4R", name: "E-LITE", on: true }, { id: "5R", name: null, on: true }];
    expect(groupPlanLayers(groups)).toEqual([{ name: "A-WALL", on: true }, { name: "A-FURN", on: true }, { name: "E-LITE", on: true }]);
    expect(groupPlanLayers(groups, new Set(["1R", "2R"]))).toEqual([{ name: "A-WALL", on: true }, { name: "A-FURN", on: false }]);
    expect(filterPlanLayers(groupPlanLayers(groups), "furn")).toEqual([{ name: "A-FURN", on: true }]);
  });

  it("switches one name or a whole list", () => {
    expect(nextLayersOff([], ["A-FURN"], false)).toEqual(["A-FURN"]);
    expect(nextLayersOff(["A-FURN", "A-HATCH"], ["A-FURN"], true)).toEqual(["A-HATCH"]);
    expect(nextLayersOff(["A-HATCH"], LAYERS, false)).toEqual([...LAYERS].sort());
    expect(nextLayersOff(["A-HATCH", "GONE"], LAYERS, true)).toEqual(["GONE"]);
  });
});

describe("plan layers on the Page", () => {
  it("sets the list as one undo step, and undo puts every layer back", async () => {
    const history = createHistory();
    let document = await planned();
    history.checkpoint({ document, label: "Start" });
    document = applyWithHistory({ history, document, action: { type: "setPlanLayers", sheetId: "B1", off: ["A-FURN", "A-ANNO-DIMS"] }, label: "Plan layers" });
    expect(underlayOf(document).layersOff).toEqual(["A-ANNO-DIMS", "A-FURN"]);
    const back = history.undo()!.document;
    expect(underlayOf(back).layersOff).toBeUndefined();
    // An empty list takes the field away, so the job reads as one from before.
    const none = applyAction({ document, action: { type: "setPlanLayers", sheetId: "B1", off: [] } });
    expect("layersOff" in underlayOf(none)).toBe(false);
  });

  it("saves and opens again with the layers still off; an old job opens unchanged", async () => {
    const document = applyAction({ document: await planned(), action: { type: "setPlanLayers", sheetId: "B1", off: ["A-FURN"] } });
    const text = serializePlot(document);
    expect(underlayOf(parsePlot(text)).layersOff).toEqual(["A-FURN"]);
    const old = serializePlot(await planned());
    expect(old).not.toContain("layersOff");
    expect(underlayOf(parsePlot(old)).layersOff).toBeUndefined();
  });

  it("refuses a picture plan or a Page with none", () => {
    const document = applyAction({ document: createProject({ name: "Bare" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    expect(() => applyAction({ document, action: { type: "setPlanLayers", sheetId: "B1", off: ["A"] } })).toThrow(/PDF, DXF or DWG/);
  });
});

describe("plan layers in the PDF", () => {
  it("lists the placed page's layers with pdf-lib, as the file starts them", async () => {
    const doc = await PDFDocument.load(await office());
    expect(pdfPlanLayers(doc, 0)).toEqual(LAYERS.map((name) => ({ name, on: true })));
    turnPdfLayersOff(doc, ["A-FURN", "NOT-THERE"]);
    expect([...hiddenLayerNames(doc)]).toEqual(["A-FURN"]);
    expect(pdfPlanLayers(doc, 0).find((layer) => layer.name === "A-FURN")?.on).toBe(false);
  });

  it("keeps the layers he switched off hidden in the issued set", async () => {
    const document = applyAction({ document: await planned(), action: { type: "setPlanLayers", sheetId: "B1", off: ["A-FURN", "A-ANNO-DIMS"] } });
    const doc = await PDFDocument.load(await renderIssuePdf(document));
    const props = doc.catalog.lookup(PDFName.of("OCProperties"), PDFDict);
    const view = props.lookup(PDFName.of("D"), PDFDict);
    const nameOf = (ref: unknown): string => (doc.context.lookup(ref as PDFRef, PDFDict).lookup(PDFName.of("Name")) as unknown as { decodeText(): string }).decodeText();
    expect(view.lookup(PDFName.of("OFF"), PDFArray).asArray().map(nameOf).sort()).toEqual(["A-ANNO-DIMS", "A-FURN"]);
    // pdf.js, as a reader, starts them off, and the rest on.
    const pdf = await (await pdfjs()).getDocument({ data: (await renderIssuePdf(document)).slice(), isEvalSupported: false }).promise;
    const groups = [...(await pdf.getOptionalContentConfig())].map(([, group]) => [group.name, group.visible] as const);
    expect(groups.filter(([name]) => name === "A-FURN" || name === "A-ANNO-DIMS").every(([, on]) => !on)).toBe(true);
    expect(groups.filter(([name]) => name === "A-WALL").every(([, on]) => on)).toBe(true);
    await pdf.destroy();
  });

  it("issues every layer with none switched off", async () => {
    const doc = await PDFDocument.load(await renderIssuePdf(await planned()));
    const off = doc.catalog.lookupMaybe(PDFName.of("OCProperties"), PDFDict)?.lookupMaybe(PDFName.of("D"), PDFDict)?.lookupMaybe(PDFName.of("OFF"), PDFArray);
    expect(off?.size() ?? 0).toBe(0);
  });
});

describe("plan layers on the desk (pdf.js)", () => {
  it("hands pdf.js a config with his layers off, and none when every layer is on", async () => {
    const lib = await pdfjs();
    const pdf = await lib.getDocument({ data: (await office()).slice(), isEvalSupported: false }).promise;
    expect(await planLayersConfig(pdf, {})).toBeNull();
    const config = (await planLayersConfig(pdf, { layersOff: ["A-FURN"] }))!;
    const seen = [...config].map(([, group]) => [group.name, group.visible]);
    expect(seen).toContainEqual(["A-FURN", false]);
    expect(seen).toContainEqual(["A-WALL", true]);
    expect(hideNamed(config, ["NOT-THERE"])).toBe(0);
    await pdf.destroy();
  });

  it("finds the page's groups in its operator list, and snaps skip a hidden layer's lines", async () => {
    const lib = await pdfjs();
    const pdf = await lib.getDocument({ data: (await office()).slice(), isEvalSupported: false }).promise;
    const page = await pdf.getPage(1);
    const list = await page.getOperatorList();
    expect(usedGroupIds(list, lib.OPS.beginMarkedContentProps).size).toBe(6);
    const view = page.getViewport({ scale: 1 });
    const all = planVectorsFromOps(list, lib.OPS, view.transform, view);
    const config = (await planLayersConfig(pdf, { layersOff: ["A-FURN", "A-HATCH"] }))!;
    const fewer = planVectorsFromOps(list, lib.OPS, view.transform, view, (group) => config.isVisible(group as never));
    expect(fewer.count).toBeGreaterThan(0);
    expect(fewer.count).toBeLessThan(all.count);
    // Walls still snap: the outer wall's long side is there either way.
    const longest = (vec: typeof all): number => Math.max(...Array.from({ length: vec.count }, (_, i) => Math.hypot(vec.seg[i * 4 + 2]! - vec.seg[i * 4]!, vec.seg[i * 4 + 3]! - vec.seg[i * 4 + 1]!)));
    expect(longest(fewer)).toBeCloseTo(longest(all), 3);
    await pdf.destroy();
  });
});

describe("plot sheet plan-layers", () => {
  it("lists, hides, shows and refuses a name the plan lacks, one undo step each", async () => {
    const { mkdtempSync, rmSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const path = await import("node:path");
    const { runCommand } = await import("../src/agent/commands.ts");
    const root = mkdtempSync(path.join(tmpdir(), "plot-plan-layers-"));
    try {
      const run = async (...argv: string[]) => (await runCommand(root, argv)) as { ok: boolean; result?: { layers: { name: string; shows: boolean }[] }; error?: string };
      await run("job", "new", "Layers", "--name", "Layers");
      expect((await run("sheet", "plan", "Layers", "B01", "--file", path.resolve("test/fixtures/dxf/layered-office.dxf"))).ok).toBe(true);
      const shows = (reply: Awaited<ReturnType<typeof run>>) => Object.fromEntries(reply.result!.layers.map((layer) => [layer.name, layer.shows]));
      expect(shows(await run("sheet", "plan-layers", "Layers", "B01", "--list"))).toMatchObject({ "A-FURN": true, "A-WALL": true });
      expect(shows(await run("sheet", "plan-layers", "Layers", "B01", "--hide", "A-FURN,A-ANNO-DIMS"))).toMatchObject({ "A-FURN": false, "A-ANNO-DIMS": false, "A-WALL": true });
      expect(shows(await run("sheet", "plan-layers", "Layers", "B01", "--show", "A-FURN"))).toMatchObject({ "A-FURN": true, "A-ANNO-DIMS": false });
      expect((await run("sheet", "plan-layers", "Layers", "B01", "--hide", "NOPE")).error).toMatch(/no layer named NOPE/);
      await run("undo", "Layers");
      expect(shows(await run("sheet", "plan-layers", "Layers", "B01"))).toMatchObject({ "A-FURN": false, "A-ANNO-DIMS": false });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 30000);
});
