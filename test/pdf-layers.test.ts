import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { applyAction, createProject, findSheet, renderIssuePdf, type PlotDocument } from "../src/document/index.ts";
import { appendAttachments } from "../src/document/print-attachments.ts";
import { encodeUnderlayBytes } from "../src/document/underlay.ts";
import { readPdfOps } from "../src/document/recipes/pdf-ops-read.ts";

/**
 * PDF layers and page labels (cadcraft review item 3, Isaiah approved): each
 * Plot Layer a Sheet draws on is a layer in the issued PDF, so a reader can
 * switch Cameras or Pathways off in Bluebeam, and each page reads as its sheet
 * number. Read back with pdf.js, the engine Firefox uses: its operator list
 * says which PDF layer each word sits in. scripts/pdf-layers-proof.mjs renders
 * each layer off with pdftoppm for the pixel half.
 */

type Action = Parameters<typeof applyAction>[0]["action"];
const S = "B1";
const P = (xIn: number, yIn: number) => ({ xIn, yIn });

function apply(document: PlotDocument, ...actions: Action[]): PlotDocument {
  return actions.reduce((doc, action) => applyAction({ document: doc, action }), document);
}

/** A floor plan with something on most Layers: walls, a door, a room, two kinds of Device, a home run, a note and its marker, a dimension. */
function richPlan(): PlotDocument {
  let doc = apply(
    createProject({ name: "Layers" }),
    { type: "createSheet", section: "B", buildingFloor: 1 },
    { type: "drawWalls", sheetId: S, points: [P(2, 2), P(14, 2), P(14, 10), P(2, 10)], closed: true, thicknessIn: 0.2 },
  );
  const south = findSheet(doc, S)!.shapes.find((shape) => shape.geom.kind === "wall")!;
  doc = apply(
    doc,
    { type: "editWalls", sheetId: S, edit: { op: "addOpening", shapeId: south.id, id: "door-1", kind: "door", offsetIn: 5, widthIn: 0.75, side: 1 } },
    { type: "drawZone", sheetId: S, at: P(8, 6), name: "Library 103" },
    { type: "dropDevice", sheetId: S, blockId: "block-c", xIn: 4, yIn: 4 },
    { type: "dropDevice", sheetId: S, blockId: "block-wap", xIn: 11, yIn: 8 },
    { type: "drawPathway", sheetId: S, id: "hr", kind: "homeRun", toLabel: "IDF-1", points: [P(4, 9), P(12, 9)] },
    { type: "drawDimension", sheetId: S, a: P(2, 12), b: P(14, 12), angleRad: null, offsetIn: -0.5 } as Action,
    { type: "drawLine", sheetId: S, a: P(3, 11), b: P(6, 11) },
  );
  if (!findSheet(doc, S)!.notes) doc = apply(doc, { type: "addNotes", sheetId: S });
  doc = apply(doc, { type: "addNoteItem", sheetId: S, text: "Verify mounting height." });
  const noteId = findSheet(doc, S)!.notes!.notes.at(-1)!.id;
  return apply(doc, { type: "addMarker", sheetId: S, noteId, xIn: 9, yIn: 4 });
}

type Read = {
  /** Each PDF layer's name and whether it starts on. */
  readonly layers: { name: string; on: boolean }[];
  readonly labels: string[] | null;
  readonly outline: string[];
  /** Per page, each word and the PDF layer it sits in ("" for none). */
  readonly words: { text: string; layer: string }[][];
};

async function readPdf(bytes: Uint8Array): Promise<Read> {
  const spec = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(/* @vite-ignore */ spec)) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableFontFace: true, isEvalSupported: false }).promise;
  try {
    const config = await pdf.getOptionalContentConfig();
    const layers = [...config].map(([, group]) => ({ name: group.name ?? "", on: group.visible }));
    const nameOf = new Map([...config].map(([id, group]) => [id, group.name ?? ""]));
    const words: { text: string; layer: string }[][] = [];
    for (let index = 1; index <= pdf.numPages; index += 1) {
      const page = await pdf.getPage(index);
      const list = await page.getOperatorList();
      const stack: string[] = [];
      const out: { text: string; layer: string }[] = [];
      list.fnArray.forEach((fn, at) => {
        const args = list.argsArray[at] as unknown[];
        if (fn === pdfjs.OPS.beginMarkedContentProps) {
          const data = args[1] as { id?: string } | null;
          stack.push(args[0] === "OC" && data?.id ? (nameOf.get(data.id) ?? "?") : (stack.at(-1) ?? ""));
        } else if (fn === pdfjs.OPS.beginMarkedContent) stack.push(stack.at(-1) ?? "");
        else if (fn === pdfjs.OPS.endMarkedContent) stack.pop();
        else if (fn === pdfjs.OPS.showText) {
          const glyphs = args[0] as ({ unicode?: string } | number)[];
          const text = glyphs.map((glyph) => (typeof glyph === "number" ? "" : (glyph.unicode ?? ""))).join("").replace(/​/g, "");
          if (text.trim()) out.push({ text, layer: stack.at(-1) ?? "" });
        }
      });
      words.push(out);
    }
    const outline = ((await pdf.getOutline()) ?? []).map((item) => item.title);
    return { layers, labels: await pdf.getPageLabels(), outline, words };
  } finally {
    await pdf.destroy();
  }
}

const layerOf = (read: Read, page: number, text: string) => read.words[page]!.filter((word) => word.text.includes(text)).map((word) => word.layer);

describe("each Plot Layer is a layer in the issued PDF", () => {
  it("names one PDF layer per Layer the Sheet draws on, all on, in the job's order", async () => {
    const read = await readPdf(await renderIssuePdf(richPlan()));
    const names = read.layers.map((layer) => layer.name);
    for (const name of ["Cameras", "WAPs", "Keynotes", "Keynote symbols", "Annotations", "Dimensions", "Walls", "Openings", "Locations", "Home runs"]) expect(names).toContain(name);
    expect(read.layers.every((layer) => layer.on)).toBe(true);
    // The Layers panel's order: Cameras before WAPs before Notes before Walls.
    expect(names.indexOf("Cameras")).toBeLessThan(names.indexOf("WAPs"));
    expect(names.indexOf("Notes")).toBeLessThan(names.indexOf("Walls"));
    expect(new Set(names).size).toBe(names.length);
  });

  it("puts each word in its own Layer's PDF layer, and the title block in none", async () => {
    const read = await readPdf(await renderIssuePdf(richPlan()));
    expect(layerOf(read, 0, "C-1-01")).toEqual(["Cameras"]);
    expect(layerOf(read, 0, "Library 103")).toEqual(["Locations"]);
    // A home run draws on its own Layer, apart from conduit and tray on Pathways (layers piece 4).
    expect(layerOf(read, 0, "IDF-1")).toEqual(["Home runs"]);
    expect(layerOf(read, 0, "Verify mounting height.")).toEqual(["Keynotes"]);
    // A keyed note: its number in the Marker's oval on the plan, and again beside the note in the list.
    const numbers = read.words[0]!.filter((word) => /^\d+$/.test(word.text.trim())).map((word) => word.layer);
    expect(numbers).toContain("Keynote symbols");
    expect(numbers).toContain("Keynotes");
    // The title block and frame stay on whatever a reader switches off.
    expect(layerOf(read, 0, "Layers").length).toBeGreaterThan(0);
    expect(layerOf(read, 0, "Layers").every((layer) => layer === "")).toBe(true);
  });

  it("leaves a Layer hidden on the Sheet out of the PDF, as it never prints", async () => {
    const doc = apply(richPlan(), { type: "setSheetLayerHidden", sheetId: S, layerId: "layer-home-runs", hidden: true });
    const read = await readPdf(await renderIssuePdf(doc));
    expect(read.layers.map((layer) => layer.name)).not.toContain("Home runs");
    expect(read.layers.map((layer) => layer.name)).not.toContain("View cones");
    expect(read.words[0]!.some((word) => word.text.includes("IDF-1"))).toBe(false);
  });

  it("leaves a Don't print Layer out of the PDF too", async () => {
    const doc = apply(richPlan(), { type: "setLayerPrint", layerId: "layer-cameras", print: false } as Action);
    const read = await readPdf(await renderIssuePdf(doc));
    expect(read.layers.map((layer) => layer.name)).not.toContain("Cameras");
    expect(read.layers.map((layer) => layer.name)).toContain("WAPs");
  });

  it("nests every layer's marks inside the page's save and restore, never across them", async () => {
    const bytes = await renderIssuePdf(richPlan());
    const raw = Buffer.from(bytes).toString("latin1");
    const streams = [...raw.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)].map((match) => match[1]!).filter((body) => body.includes(" BDC"));
    // The floor plan marks its Layers; the schedules Plot adds for the Devices draw on none.
    expect(streams.length).toBe(1);
    for (const body of streams) {
      const stack: string[] = [];
      for (const { op, args } of readPdfOps(body)) {
        if (op === "q") stack.push("q");
        else if (op === "BMC" || op === "BDC") {
          const oc = op === "BDC" && (args[0] as { name?: string }).name === "OC";
          // One Layer's marks never sit inside another's: switching one off hides only its own.
          if (oc) expect(stack).not.toContain("oc");
          stack.push(oc ? "oc" : "mc");
        } else if (op === "Q") expect(stack.pop()).toBe("q");
        else if (op === "EMC") expect(["oc", "mc"]).toContain(stack.pop());
      }
      expect(stack).toEqual([]);
    }
  });
});

describe("each page is labelled with its sheet number", () => {
  it("labels and bookmarks every Sheet page", async () => {
    const doc = apply(richPlan(), { type: "createSheet", section: "B", buildingFloor: 2 });
    const read = await readPdf(await renderIssuePdf(doc));
    // The schedules the Cameras bring follow the floor plans (the short Patching Schedule rides G01, so no D01).
    expect(read.labels!.slice(0, 3)).toEqual(["B01", "B02", "G01"]);
    expect(read.outline).toHaveLength(read.labels!.length);
    expect(read.outline[0]).toMatch(/^B01 \S/);
    expect(read.outline[1]).toMatch(/^B02 \S/);
  });

  it("keeps the labels, bookmarks and layers on 11x17", async () => {
    const doc = { ...richPlan(), printPaper: "ansiB" as const };
    const read = await readPdf(await renderIssuePdf(doc));
    expect(read.labels![0]).toBe("B01");
    expect(read.layers.map((layer) => layer.name)).toContain("Cameras");
  });

  it("labels an attached PDF's pages by its name, after the sheet numbers", async () => {
    const set = await renderIssuePdf(richPlan());
    const cut = await PDFDocument.create();
    cut.addPage([612, 792]);
    cut.addPage([612, 792]);
    const file = { name: "Maker cut sheet.pdf", bytesBase64: encodeUnderlayBytes(await cut.save()), pages: 2 };
    const out = await appendAttachments(set, [{ title: "Cut sheet", file }]);
    const read = await readPdf(out);
    expect(read.labels![0]).toBe("B01");
    expect(read.labels!.slice(-3)).toEqual(["G01", "Maker cut sheet 1", "Maker cut sheet 2"]);
    expect(read.outline.at(-1)).toBe("Maker cut sheet");
  });
});
