import type { PDFFont } from "pdf-lib";
import type { DxfText } from "./dxf-geom.ts";

/**
 * A DXF plan's words as PDF text operators in Helvetica, black. DXF gives a
 * text's capital height; Helvetica's capitals are 0.718 of its size, and its
 * descent 0.207.
 */

const CAP = 0.718;
const DESCENT = 0.207;
/** Words smaller than this on the page (points) can't be read at any zoom; they are left out. */
const MIN_SIZE_PT = 0.25;

const num = (v: number): string => {
  const r = Math.round(v * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
};

/** Characters Helvetica can't print become "?", so one odd letter never stops the plan. */
function printable(font: PDFFont, text: string): string {
  const set = charsets.get(font) ?? new Set(font.getCharacterSet());
  charsets.set(font, set);
  let out = "";
  for (const ch of text) out += set.has(ch.codePointAt(0)!) ? ch : "?";
  return out;
}
const charsets = new WeakMap<PDFFont, Set<number>>();

/** Break a line into lines no wider than `width` points, at spaces. */
function wrapLine(line: string, width: number, measure: (s: string) => number): string[] {
  if (!(width > 0) || measure(line) <= width) return [line];
  const out: string[] = [];
  let current = "";
  for (const word of line.split(" ")) {
    const next = current ? `${current} ${word}` : word;
    if (current && measure(next) > width) {
      out.push(current);
      current = word;
    } else current = next;
  }
  if (current) out.push(current);
  return out;
}

/**
 * Text operators for every word. `at` turns drawing units into page points; `k`
 * is page points per drawing unit.
 */
export function dxfPdfText(texts: readonly DxfText[], font: PDFFont, fontKey: string, at: (x: number, y: number) => [number, number], k: number): string {
  const out: string[] = [];
  for (const text of texts) {
    const capPt = text.height * k;
    const size = capPt / CAP;
    if (size < MIN_SIZE_PT || !Number.isFinite(size)) continue;
    const wf = text.widthFactor;
    const measure = (s: string): number => font.widthOfTextAtSize(s, size) * wf;
    const lines = text.lines.map((line) => printable(font, line)).flatMap((line) => wrapLine(line, text.wrap * k, measure));
    const gap = text.spacing * capPt;
    const tall = capPt + (lines.length - 1) * gap;
    // The first baseline, measured up from the anchor in the text's own frame.
    const first = text.v === "top" ? -capPt : text.v === "middle" ? tall / 2 - capPt : text.v === "bottom" ? tall - capPt + (lines.length === 1 ? DESCENT * size : 0) : 0;
    const [ax, ay] = at(text.at.x, text.at.y);
    const [c, s] = [Math.cos(text.rotation), Math.sin(text.rotation)];
    lines.forEach((line, i) => {
      if (!line.trim()) return;
      const w = measure(line);
      const x = text.h === "left" ? 0 : text.h === "center" ? -w / 2 : -w;
      const y = first - i * gap;
      const px = ax + x * c - y * s;
      const py = ay + x * s + y * c;
      out.push(`BT ${fontKey} ${num(size)} Tf ${num(wf * c)} ${num(wf * s)} ${num(-s)} ${num(c)} ${num(px)} ${num(py)} Tm ${font.encodeText(line).toString()} Tj ET`);
    });
  }
  return out.length > 0 ? `0 0 0 rg\n${out.join("\n")}` : "";
}
