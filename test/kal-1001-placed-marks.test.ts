import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFNumber, PDFString } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, renderIssuePdf, serializePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { cleanWebAddress, NOTE_SIDE_IN, placedWord, STAMPS, STAMP_H_IN, STAMP_W_IN } from "../src/document/placed-marks.ts";
import { allSheets } from "../src/document/sheet.ts";
import { svgForShape } from "../src/sheet/draw-ui.ts";
import { linkGoToLabel } from "../src/sheet/place-marks.ts";
import { armedStamp, pendingLink, placePrompt } from "../src/sheet/place-state.ts";
import { styleFactsOf } from "../src/sheet/selection-bar-style.ts";
import { pageOfTyped } from "../src/shell/link-dialog.ts";
import { dotRowHtml } from "../src/shell/note-dialog.ts";
import { stampCardHtml } from "../src/shell/stamp-card.ts";

const job = (): PlotDocument => newProjectDocument({ name: "Marks", jobNumber: "26-000" });
const act = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((now, action) => applyAction({ document: now, action }), document);
const shapesOn = (document: PlotDocument, id: string) => allSheets(document).find((sheet) => sheet.id === id)!.shapes;
const said = (value: unknown): string | undefined => (value instanceof PDFHexString || value instanceof PDFString ? value.decodeText() : undefined);
const ids = (document: PlotDocument): string[] => allSheets(document).map((sheet) => sheet.id);

/** Stamp, Note and Hyperlink on the plan, as Survey's (KAL-1001, D13). */
describe("Stamp, Note and Hyperlink", () => {
  const plan = "B1";
  const at = { xIn: 5, yIn: 4 };
  const marked = (): PlotDocument =>
    act(
      job(),
      { type: "drawStamp", sheetId: plan, at, stamp: STAMPS[3]!.key, id: "stamp" },
      { type: "drawNote", sheetId: plan, at: { xIn: 9, yIn: 4 }, text: "Check height\nwith GC", id: "note" },
      { type: "drawLink", sheetId: plan, a: { xIn: 12, yIn: 5 }, b: { xIn: 10, yIn: 4 }, link: { kind: "url", href: "https://example.com/" }, id: "web" },
      { type: "drawLink", sheetId: plan, a: { xIn: 1, yIn: 8 }, b: { xIn: 3, yIn: 9 }, link: { kind: "page", sheetId: ids(job())[0]! }, style: "underline", id: "page" },
      { type: "drawLink", sheetId: plan, a: { xIn: 4, yIn: 8 }, b: { xIn: 6, yIn: 9 }, link: { kind: "area", sheetId: plan, rect: { xIn: 1, yIn: 1, widthIn: 4, heightIn: 2 } }, style: "dashed", id: "area" },
    );

  it("drops each at Survey's size, its middle on the click", () => {
    const [stamp, note, web] = shapesOn(marked(), plan);
    expect(stamp!.geom).toMatchObject({ kind: "text", text: "PRELIMINARY\nISSUE", background: "outline", widthIn: STAMP_W_IN });
    if (stamp!.geom.kind === "text") {
      expect(stamp!.geom.origin.xIn + stamp!.geom.widthIn! / 2).toBeCloseTo(at.xIn, 6);
      expect(stamp!.geom.origin.yIn + STAMP_H_IN / 2).toBeCloseTo(at.yIn, 6);
    }
    expect(note!.geom).toMatchObject({ kind: "rectangle", a: { xIn: 9 - NOTE_SIDE_IN / 2 }, b: { yIn: 4 + NOTE_SIDE_IN / 2 } });
    expect(note).toMatchObject({ sticky: true, note: "Check height\nwith GC" });
    expect(web!.geom).toMatchObject({ a: { xIn: 10, yIn: 4 }, b: { xIn: 12, yIn: 5 } });
    expect(shapesOn(marked(), plan).map(placedWord)).toEqual(["Stamp", "Note", "Hyperlink", "Hyperlink", "Hyperlink"]);
  });

  it("comes back from a saved file the same, and drops a link it can't trust", () => {
    const saved = serializePlot(marked());
    expect(shapesOn(parsePlot(saved), plan)).toEqual(shapesOn(marked(), plan));
    const bad = shapesOn(parsePlot(saved.replaceAll("https://example.com/", "javascript:alert(1)")), plan);
    expect(JSON.stringify(bad)).not.toContain("javascript:");
  });

  it("takes any color for a Note, with lighter lines on a dark one (KAL-1064)", () => {
    const next = act(marked(), { type: "setNote", sheetId: plan, shapeId: "note", color: "#101820" });
    const note = shapesOn(next, plan).find((shape) => shape.id === "note")!;
    expect(note).toMatchObject({ fill: { kind: "solid", color: "#101820" }, stroke: { color: "#9fa3a6" } });
    expect(() => act(marked(), { type: "setNote", sheetId: plan, shapeId: "note", color: "teal" })).toThrow(/hex code/);
  });

  it("changes a note's words and color, and a link's target and look", () => {
    const next = act(marked(), { type: "setNote", sheetId: plan, shapeId: "note", text: "Done", color: "#74c0fc" }, { type: "setLink", sheetId: plan, shapeId: "web", link: { kind: "page", sheetId: plan }, style: "none", color: "#dc2626" });
    const note = shapesOn(next, plan).find((shape) => shape.id === "note")!;
    const link = shapesOn(next, plan).find((shape) => shape.id === "web")!;
    expect(note).toMatchObject({ note: "Done", fill: { kind: "solid", color: "#74c0fc" } });
    expect(link).toMatchObject({ link: { kind: "page", sheetId: plan }, linkStyle: "none", stroke: { color: "#dc2626" } });
    expect(() => act(marked(), { type: "setNote", sheetId: plan, shapeId: "web", text: "x" })).toThrow(/Pick a Note first/);
    expect(() => act(marked(), { type: "setLink", sheetId: plan, shapeId: "note", style: "box" })).toThrow(/Pick a Hyperlink first/);
    expect(() => act(job(), { type: "drawStamp", sheetId: plan, at, stamp: "nope" })).toThrow(/Pick a Stamp/);
  });

  it("follows a Page to its new number, and goes nowhere once the Page is deleted", () => {
    const first = ids(job())[0]!;
    const linked = (document: PlotDocument) => allSheets(document).flatMap((sheet) => sheet.shapes).find((shape) => shape.id === "page")!.link;
    expect(linked(marked())).toEqual({ kind: "page", sheetId: first });
    const gone = act(marked(), { type: "deleteSheet", sheetId: first } as PlotAction);
    if (!ids(gone).includes(first)) expect(linked(gone)).toEqual({ kind: "page", sheetId: "" });
    expect(linked(parsePlot(serializePlot(gone)))).toEqual(linked(gone));
  });

  it("opens from the issued PDF: the note's words, the web address, the Page and the area, on 11x17 and on Arch D", async () => {
    const set = marked();
    const bytes = await renderIssuePdf(set, { kind: "all" });
    const read = async (file: Uint8Array) => {
      const doc = await PDFDocument.load(file);
      return doc.getPages().flatMap((page) => page.node.lookupMaybe(PDFName.of("Annots"), PDFArray)?.asArray() ?? []).map((ref) => doc.context.lookup(ref, PDFDict)).map((annot) => ({
        kind: annot.lookup(PDFName.of("Subtype"), PDFName).asString(),
        words: said(annot.lookup(PDFName.of("Contents"))),
        uri: said(annot.lookupMaybe(PDFName.of("A"), PDFDict)?.lookup(PDFName.of("URI"))),
        rect: annot.lookup(PDFName.of("Rect"), PDFArray).asArray().map((part) => (part as PDFNumber).asNumber()),
        dest: annot.lookupMaybe(PDFName.of("Dest"), PDFArray)?.asArray().slice(1).map((part) => (part instanceof PDFNumber ? part.asNumber() : part.toString())),
      }));
    };
    const full = await read(bytes);
    const note = full.find((one) => one.kind === "/Text")!;
    const web = full.find((one) => one.uri)!;
    const area = full.find((one) => one.dest?.[0] === "/FitR")!;
    expect(note.words).toBe("Check height\nwith GC");
    expect(note.rect[2]! - note.rect[0]!).toBeCloseTo(22, 0);
    expect(web.uri).toBe("https://example.com/");
    // Set on the 36 in Page, printed on 11x17.
    const print = 11 / 24;
    expect(web.rect[2]! - web.rect[0]!).toBeCloseTo(144 * print, 0);
    expect(web.rect[3]! - web.rect[1]!).toBeCloseTo(72 * print, 0);
    expect(Number(area.dest![3]) - Number(area.dest![1])).toBeCloseTo(288 * print, 0);
    expect(full.filter((one) => one.dest?.[0] === "/Fit").length).toBeGreaterThan(0);

    // Arch D prints the same Page at twice the size: the links stay on their boxes.
    const { printPaper: _small, ...arch } = set;
    const large = await read(await renderIssuePdf(arch, { kind: "all" }));
    const bigWeb = large.find((one) => one.uri)!;
    const bigArea = large.find((one) => one.dest?.[0] === "/FitR")!;
    expect(bigWeb.rect[2]! - bigWeb.rect[0]!).toBeCloseTo(144 * print * 2, 0);
    expect(Number(bigArea.dest![3]) - Number(bigArea.dest![1])).toBeCloseTo(288 * print * 2, 0);
  }, 30_000);

  it("draws the note's bubble and the link's own outline on the desk", () => {
    const shapes = shapesOn(marked(), plan);
    const svg = (id: string): string => svgForShape(shapes.find((shape) => shape.id === id)!, 100, false);
    expect(svg("web")).toContain("link-tint");
    expect(svg("page")).not.toBe(svg("area"));
    expect(svg("note")).toContain('data-fill-color="#ffd43b"');
    expect(svg("note")).not.toContain("NaN");
  });
});

describe("what their windows and bars say", () => {
  it("reads a Page by its place in the set or by its own number", () => {
    const set = ["A1", "B1", "B2"];
    expect(pageOfTyped("2", set)).toBe("B1");
    expect(pageOfTyped(" b02 ", set)).toBe("B2");
    expect(pageOfTyped("9", set)).toBeNull();
    expect(pageOfTyped("", set)).toBeNull();
  });

  it("takes a web address with or without https, and refuses anything else", () => {
    expect(cleanWebAddress("example.com/a")).toBe("https://example.com/a");
    expect(cleanWebAddress("javascript:alert(1)")).toBeNull();
    expect(cleanWebAddress("not a site")).toBeNull();
  });

  it("names where a link goes in Survey's words", () => {
    expect(linkGoToLabel({ kind: "page", sheetId: "B3" })).toBe("Go to page B03");
    expect(linkGoToLabel({ kind: "area", sheetId: "B3", rect: { xIn: 0, yIn: 0, widthIn: 1, heightIn: 1 } })).toBe("Go to area");
    expect(linkGoToLabel({ kind: "url", href: "https://example.com/" })).toBe("Go to example.com");
    expect(linkGoToLabel({ kind: "url", href: `https://example.com/${"a".repeat(60)}` }).length).toBeLessThanOrEqual("Go to ".length + 32);
  });

  it("asks for the next step of each tool", () => {
    expect(placePrompt("stamp")).toBe("Pick a stamp, then click the page");
    armedStamp.set(STAMPS[0]!.key);
    expect(placePrompt("stamp")).toBe("Click where the stamp goes");
    armedStamp.set(null);
    pendingLink.set({ sheetId: "B1", a: { xIn: 0, yIn: 0 }, b: { xIn: 1, yIn: 1 }, style: "box", color: "#0066cc" });
    expect(placePrompt("hyperlink")).toMatch(/^Drag a box round the area/);
    pendingLink.set(null);
    expect(placePrompt("hyperlink")).toBe("Drag a box where the link goes");
  });

  it("offers Survey's twelve stamps, and one color in the Tab order", () => {
    expect(stampCardHtml().match(/data-pm-stamp=/g)).toHaveLength(12);
    const row = dotRowHtml({ label: "Color", name: "x", colors: [{ label: "Red", hex: "#f00000" }, { label: "Blue", hex: "#0000f0" }], on: "#0000F0", size: "note" });
    expect(row.match(/tabindex="0"/g)).toHaveLength(1);
    expect(row).toMatch(/data-pm-dot="#0000f0" aria-checked="true"/);
    expect(row).toMatch(/class="pm-any is-note" data-pm-any aria-pressed="false"/);
  });

  it("shows a color of your own on the rainbow button (KAL-1064)", () => {
    const row = dotRowHtml({ label: "Color", name: "x", colors: [{ label: "Red", hex: "#f00000" }], on: "#12ab56", size: "note" });
    expect(row).not.toContain('aria-checked="true"');
    expect(row).toMatch(/class="pm-any is-note is-on[^"]*" data-pm-any aria-pressed="true"/);
  });

  it("gives a stamp's bar its color only, as Survey does", () => {
    const sheet = act(job(), { type: "drawStamp", sheetId: "B1", at: { xIn: 3, yIn: 3 }, stamp: STAMPS[0]!.key, id: "s" });
    const facts = styleFactsOf(shapesOn(sheet, "B1"))!;
    expect(facts.text).toBeUndefined();
    expect(facts.color).toBe("#ff4f68");
  });
});
