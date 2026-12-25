// Control sweep 4: the paper check compares words and drawing as bags of
// marks, so a page that draws the same things in another order is the same.
import { describe, expect, it } from "vitest";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
// @ts-expect-error: a plain .mjs helper with no types
import { orderOnly, paperChange, readPdf } from "../scripts/lib/control-sweep-pdf.mjs";

type Mark = { kind: "box" | "line" | "word"; x: number; y: number; red?: boolean; text?: string; width?: number };

async function onePage(marks: Mark[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const page = pdf.addPage([400, 300]);
  for (const m of marks) {
    const color = m.red ? rgb(0.8, 0.1, 0.1) : rgb(0, 0, 0);
    if (m.kind === "box") page.drawRectangle({ x: m.x, y: m.y, width: 40, height: 20, color });
    if (m.kind === "line") page.drawLine({ start: { x: m.x, y: m.y }, end: { x: m.x + 60, y: m.y + 10 }, thickness: m.width ?? 1.5, color });
    if (m.kind === "word") page.drawText(m.text ?? "", { x: m.x, y: m.y, size: 10, font, color });
  }
  return pdf.save();
}

const A: Mark = { kind: "box", x: 20, y: 20 };
const B: Mark = { kind: "line", x: 100, y: 120 };
const W: Mark = { kind: "word", x: 200, y: 200, text: "SW-1-01" };
const V: Mark = { kind: "word", x: 200, y: 60, text: "Issued 10/07/26" };

describe("control sweep 4: paper checks", () => {
  it("does not count drawing commands that only came in another order", async () => {
    const one = await readPdf(await onePage([A, B, W, V]));
    const two = await readPdf(await onePage([V, W, B, A]));
    expect(one[0].ops).not.toBe(two[0].ops);
    expect(paperChange(one, two)).toBe("");
    expect(orderOnly(one, two)).toEqual([1]);
  });

  it("counts a mark that moved, changed color, or a word that changed", async () => {
    const base = await readPdf(await onePage([A, B, W]));
    expect(paperChange(base, await readPdf(await onePage([{ ...A, x: 30 }, B, W])))).toBe("drawing on page 1");
    expect(paperChange(base, await readPdf(await onePage([{ ...A, red: true }, B, W])))).toBe("drawing on page 1");
    // A 0.008 in line against a 0.010 in one: 0.58 pt against 0.72 pt.
    const thin = await readPdf(await onePage([A, { ...B, width: 0.58 }, W]));
    expect(paperChange(thin, await readPdf(await onePage([A, { ...B, width: 0.72 }, W])))).toBe("drawing on page 1");
    expect(paperChange(base, await readPdf(await onePage([A, B, { ...W, text: "SW-1-02" }])))).toBe("words on page 1");
    expect(paperChange(base, await readPdf(await onePage([A, B, { ...W, y: 150 }])))).toBe("words on page 1");
  });

  it("drops the issue date, which moves on every issue", async () => {
    const one = await readPdf(await onePage([A, V]));
    const two = await readPdf(await onePage([A, { ...V, text: "Issued 10/08/26" }]));
    expect(paperChange(one, two)).toBe("");
  });
});
