import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, parsePlot, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { renderIssuePdf } from "../src/document/print.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";

/**
 * No text in the drawing field prints under 4.5 pt on 11x17 (1/8 in on Arch
 * D): the Los Alamos CAD manual's floor for plotted text (CSM200 212.1D) and
 * item 3 of handoff beat-schneider.md. Look pass 6 found tags at 4.24 pt,
 * status letters at 2.75 pt, detail words at 3.71 to 4.44 pt and SEE NOTE at
 * 4.33 pt; this reads every word back off the issued PDF so none comes back.
 * The title block's address and property notice do not count (SE-011's are as
 * small), so the strip at the right edge is left out.
 */

const FLOOR_PT = 4.5;
/** The title block's strip, as a share of the page's width from the left. */
const TITLE_BLOCK_FROM = 0.915;

type Word = { text: string; pt: number; page: number };

/** Every word on every page with its height in points as on 11x17. A pressed word keeps its height: only the vertical scale is read. */
async function wordsOf(bytes: Uint8Array): Promise<Word[]> {
  const spec = "pdfjs-dist/legacy/build/pdf.mjs";
  const pdfjs = (await import(/* @vite-ignore */ spec)) as typeof import("pdfjs-dist");
  const pdf = await pdfjs.getDocument({ data: bytes.slice(), disableFontFace: true, isEvalSupported: false }).promise;
  const out: Word[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const [, , w] = page.view as number[];
      // 11x17 is 1224 pt wide; Arch D prints the same page twice the size.
      const k = 1224 / w! > 0.75 ? 1 : 0.5;
      const content = await page.getTextContent();
      for (const item of content.items) {
        if (!("str" in item) || !item.str.trim()) continue;
        const [a, b, c, d, e] = item.transform as number[];
        // Turned words (a terminal's name) sit on their side: e is still the run's x.
        if (e! > w! * TITLE_BLOCK_FROM) continue;
        const tall = Math.hypot(c!, d!) || Math.hypot(a!, b!);
        out.push({ text: item.str.trim(), pt: tall * k, page: n });
      }
    }
  } finally {
    await pdf.destroy();
  }
  return out;
}

const act = (document: PlotDocument, action: PlotAction): PlotDocument => applyAction({ document, action });

/** The demo job with the things that printed small: a keyed note, an existing Device, a long tag, the smallest Tags size, the small ring. */
function hardJob(): PlotDocument {
  let doc = parsePlot(readFileSync("src/demo/demo-job.json", "utf8"));
  const plan = allSheets(doc).find((sheet) => sheet.kind === "plan" && doc.devices.some((d) => d.placement.kind === "placed" && d.placement.sheetId === sheet.id))!;
  if (!plan.notes) doc = act(doc, { type: "addNotes", sheetId: plan.id });
  doc = act(doc, { type: "addNoteItem", sheetId: plan.id, text: "Verify the mounting height with the owner before rough-in." });
  const noteId = allSheets(doc).find((sheet) => sheet.id === plan.id)!.notes!.notes.at(-1)!.id;
  doc = act(doc, { type: "addMarker", sheetId: plan.id, noteId, xIn: 6, yIn: 5 });
  const placed = doc.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === plan.id);
  doc = act(doc, { type: "setDeviceStatus", deviceIds: [placed[0]!.id], status: "existing" } as PlotAction);
  doc = act(doc, { type: "setSymbolStyle", tagSizePt: 108 / 11 });
  doc = act(doc, { type: "setTagFit", fit: "compact" } as PlotAction);
  return doc;
}

describe("the 4.5 pt floor for printed text", () => {
  it("prints no word under 4.5 pt on 11x17 on any Sheet of the demo set, title block aside", async () => {
    const doc = hardJob();
    const set = allSheets(doc).filter((sheet) => sheet.inSet !== false);
    const kinds = set.map((sheet) => sheet.kind);
    const words = await wordsOf(await renderIssuePdf(doc));
    expect(words.length).toBeGreaterThan(200);
    const small = words
      .filter((word) => word.pt < FLOOR_PT)
      .map((word) => `${drawingNumber(set[word.page - 1]?.id ?? "?")} (${kinds[word.page - 1]}) ${word.pt.toFixed(2)} pt "${word.text.slice(0, 30)}"`);
    // Every Sheet in the demo set holds the floor today: plans, details, schedules, risers, wall layouts.
    expect(small).toEqual([]);
    // The hard cases are on the page: the existing Device's status letter and the keyed note's number, twice.
    const plan = words.filter((word) => kinds[word.page - 1] === "plan");
    expect(plan.some((word) => word.text === "E")).toBe(true);
    expect(plan.filter((word) => /^\d+$/.test(word.text) && Math.abs(word.pt - (10 * 11) / 24) < 0.01).length).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
