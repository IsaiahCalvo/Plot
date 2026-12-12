import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/model.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { generatedBuilds, generatedColumn } from "../src/document/typical-drawing.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";
import { tbdTypicals, tbdTypicalText, tbdWarnings } from "../src/document/typical-issue.ts";
import { bubbleTextOf } from "../src/document/tag-bubble.ts";
import { BUILTIN_A1, BUILTIN_N1, builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import type { Typical } from "../src/document/typicals.ts";
import { renderDetailSheetSvg } from "../src/sheet/detail-sheet-view.ts";

const GENERATED = { kind: "generated", generator: "typical-gen", spec: null } as const;

function act(document: PlotDocument, action: PlotAction): PlotDocument {
  return applyAction({ document, action });
}

function copy(doc: PlotDocument, typical: Typical, id: string): PlotDocument {
  doc = act(doc, { type: "copyLibraryTypical", typical, cableTypes: builtinTypicalsLibrary().cableTypes, id });
  return act(doc, { type: "editTypical", typicalId: id, patch: { pinned: true, drawing: GENERATED } });
}

/** A1 and the mini-dome (N2) drawn by the generator, and C1 with no drawing at all. */
function job(): PlotDocument {
  let doc = createProject({ name: "Generated" });
  doc = copy(doc, BUILTIN_A1, "a1");
  doc = copy(doc, BUILTIN_N1, "n1");
  doc = act(doc, { type: "addTypical", kind: "door", family: "C", id: "c1", patch: { pinned: true, subtitle: "Wireless Lockset" } });
  return doc;
}

const sheetOf = (doc: PlotDocument, letter: string) => doc.sections.find((item) => item.letter === letter)!.sheets[0]!;

async function pdfPages(bytes: Uint8Array): Promise<{ text: string; images: number }[]> {
  const spec = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(/* @vite-ignore */ spec)) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes, disableFontFace: true, isEvalSupported: false }).promise;
  try {
    const out: { text: string; images: number }[] = [];
    for (let at = 1; at <= pdf.numPages; at += 1) {
      const page = await pdf.getPage(at);
      const content = await page.getTextContent();
      const ops = await page.getOperatorList();
      const imageOps = new Set([pdfjs.OPS.paintImageXObject, pdfjs.OPS.paintInlineImageXObject, pdfjs.OPS.paintImageMaskXObject]);
      out.push({
        text: content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
        images: ops.fnArray.filter((fn) => imageOps.has(fn)).length,
      });
    }
    return out;
  } finally {
    await pdf.destroy();
  }
}

describe("generated typicals on the detail Sheets", () => {
  it("paints the generator's column as vector SVG on the desk, with no picture", () => {
    const doc = job();
    const svg = renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "L") });
    expect(svg).toContain('data-typical-generated="a1"');
    expect(svg).not.toContain("<image");
    expect(svg).toContain(">Door Type A1 Layout and Wiring: Card Reader Door, Electrified Mortise Lock<");
    // Terminal words and cable labels from the wiring.
    expect(svg).toContain(">RS-485:A: 12<");
    expect(svg).toContain(">CR-D-xx-yy<");
    expect(svg).toContain("Entry (Unsecured Side)");
    const camera = renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "O") });
    expect(camera).toContain('data-typical-generated="n1"');
    expect(camera).toContain("Axis, Fixed Camera, P3265-LV");
  });

  it("prints a titled placeholder for a Typical with no drawing, so the set still issues", () => {
    const doc = job();
    const svg = renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "L") });
    expect(svg).toContain(">Typical to be issued<");
    expect(svg).toContain("Door Type C1 Layout and Wiring: Wireless Lockset");
    expect(tbdTypicals(doc).map(tbdTypicalText)).toEqual(["C1 on L01: Typical to be issued."]);
  });

  it("a Device on a Typical with no form yet says TBD in its bubble, and Issue lists it", () => {
    let doc = act(job(), { type: "createSheet", section: "B" });
    for (const typicalId of ["a1", "c1"]) {
      doc = act(doc, { type: "dropDevice", sheetId: "B1", blockId: "block-d", xIn: 4, yIn: 4 });
      doc = act(doc, { type: "setDeviceTypical", deviceIds: [doc.devices.at(-1)!.id], value: { kind: "ref", typicalId } });
    }
    const [onA1, onC1] = doc.devices;
    expect(bubbleTextOf(doc, onA1!).typical).toBe("A1");
    expect(bubbleTextOf(doc, onC1!).typical).toBe("TBD");
    expect(tbdWarnings(doc).map((item) => item.tag)).toEqual([onC1!.name]);
    // A generated drawing with no wiring to draw from is no form either.
    doc = act(doc, { type: "editTypical", typicalId: "c1", patch: { drawing: GENERATED } });
    expect(bubbleTextOf(doc, doc.devices[1]!).typical).toBe("TBD");
    expect(renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "L") })).toContain(">Typical to be issued<");
  });

  it("writes the column to the Issue PDF as vector with the embedded faces", async () => {
    const doc = job();
    const bytes = await renderIssuePdf(doc);
    // pdf.js takes the buffer, so read the raw file first.
    const raw = Buffer.from(bytes).toString("latin1");
    const pages = await pdfPages(bytes);
    const doors = pages.find((page) => page.text.includes("Door Type A1"))!;
    const cameras = pages.find((page) => page.text.includes("Camera Type N2"))!;
    expect(doors.text).toContain("RS-485:A: 12");
    expect(doors.text).toContain("To Access Control Panel");
    expect(doors.text).toContain("Typical to be issued");
    expect(cameras.text).toContain("To PoE Switch");
    expect(doors.images).toBe(0);
    expect(cameras.images).toBe(0);
    expect(raw).toContain("/BaseFont /Carlito-Regular");
    expect(raw).toContain("/BaseFont /LiberationSans");
    expect(raw).toContain("/FontFile2");
  });

  it("follows edits: a terminal renamed, a part reworded, and the cache rebuilds only then", () => {
    let doc = job();
    const a1 = doc.typicals.find((item) => item.id === "a1")!;
    const first = generatedColumn(a1);
    const builds = generatedBuilds();
    expect(generatedColumn({ ...a1 })).toEqual(first);
    expect(generatedBuilds()).toBe(builds);
    expect(typicalGenInput(a1)!.parts.find((part) => part.id === "CR")).toBeTruthy();
    // The terminal editor's rename, then a reworded key in the Typicals panel.
    doc = act(doc, { type: "editTypicalWiring", typicalId: "a1", edit: { op: "renameTerminal", part: "CR", terminal: "Power +", label: "VIN" } });
    let svg = renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "L") });
    expect(generatedBuilds()).toBe(builds + 1);
    expect(svg).toContain(">VIN: 2<");
    const parts = doc.typicals.find((item) => item.id === "a1")!.parts;
    doc = act(doc, { type: "editTypical", typicalId: "a1", patch: { parts: parts.map((part) => (part.key === 1 ? { ...part, description: "Recessed Door Contact" } : part)) } });
    svg = renderDetailSheetSvg({ document: doc, sheet: sheetOf(doc, "L") });
    expect(generatedBuilds()).toBe(builds + 2);
    expect(svg).toContain("Recessed Door Contact");
  });
});
