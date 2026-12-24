import { PDFArray, PDFHexString, PDFName, type PDFDocument, type PDFRef } from "pdf-lib";
import type { Point } from "./geom.ts";
import { markSpots, round } from "./pdf-links.ts";
import { pageToPdf, pdfEscape, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { boxCorners, type MarkLink } from "./placed-marks.ts";
import type { Shape } from "./shapes.ts";
import { viewportBoxInches, type Sheet } from "./sheet.ts";

/**
 * A Note opens and a Hyperlink goes somewhere in the issued PDF too, as
 * Survey's do: a /Text note with its words, and a /Link to the Page, the area
 * or the web address. The page's own drawing shows them; these add only what a
 * click does.
 *
 * drawShapes leaves a named point (`DP`, which draws nothing) at each one, so
 * an enlarged view's copy, drawn through its own transform, works as well.
 */
export type PdfMark =
  | { readonly kind: "note"; readonly text: string; readonly color: string }
  | { readonly kind: "url"; readonly href: string }
  | { readonly kind: "page"; readonly page: number; /** Points on that page: left, bottom, right, top. */ readonly area?: readonly [number, number, number, number] };

/** Marks where this Note or Hyperlink sits, if its middle is inside the Viewport. */
export function markPoint(page: PdfPageBuilder, sheet: Sheet, shape: Shape, o: { readonly dx: number; readonly dy: number }): void {
  const corners = shape.sticky || shape.link ? boxCorners(shape) : null;
  if (!corners) return;
  const xs = corners.map((point: Point) => point.xIn);
  const ys = corners.map((point: Point) => point.yIn);
  const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const view = viewportBoxInches(sheet);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  if (cx < 0 || cy < 0 || cx > view.w || cy > view.h) return;
  const low = pageToPdf(x0 + o.dx, y1 + o.dy);
  const high = pageToPdf(x1 + o.dx, y0 + o.dy);
  page.raw(`/PlotMark <</S (${pdfEscape(shape.id)}) /R [${[low.x, low.y, high.x, high.y].map(round).join(" ")}]>> DP`);
}

/** Every Note and Hyperlink on these pages, by its Shape's id; null when there are none. */
export function pdfMarksOf(sheets: readonly Sheet[]): ReadonlyMap<string, PdfMark> | null {
  const pageOf = new Map(sheets.map((sheet, index) => [sheet.id, index]));
  const out = new Map<string, PdfMark>();
  const targetOf = (link: MarkLink): PdfMark | null => {
    if (link.kind === "url") return { kind: "url", href: link.href };
    const page = pageOf.get(link.sheetId);
    if (page === undefined) return null;
    if (link.kind === "page") return { kind: "page", page };
    const view = viewportBoxInches(sheets[page]!);
    const low = pageToPdf(view.x + link.rect.xIn, view.y + link.rect.yIn + link.rect.heightIn);
    const high = pageToPdf(view.x + link.rect.xIn + link.rect.widthIn, view.y + link.rect.yIn);
    return { kind: "page", page, area: [low.x, low.y, high.x, high.y] };
  };
  for (const shape of sheets.flatMap((sheet) => sheet.shapes)) {
    const mark = shape.link ? targetOf(shape.link) : shape.sticky && shape.note ? ({ kind: "note", text: shape.note, color: shape.fill?.kind === "solid" ? shape.fill.color : "#ffd43b" } as const) : null;
    if (mark) out.set(shape.id, mark);
  }
  return out.size > 0 ? out : null;
}

export function writeMarkAnnots(doc: PDFDocument, operators: readonly string[], marks: ReadonlyMap<string, PdfMark>): void {
  const pages = doc.getPages();
  const { context } = doc;
  let blank: PDFRef | null = null;
  operators.forEach((content, index) => {
    const page = pages[index];
    if (!page || !content.includes("/PlotMark ")) return;
    const refs: PDFRef[] = [];
    for (const { id, rect } of markSpots(content)) {
      const mark = marks.get(id);
      if (!mark) continue;
      const box = { Type: "Annot", Rect: rect.map(round), Border: [0, 0, 0] };
      if (mark.kind === "note") {
        // The page already shows the note, so its own picture is empty: a reader draws no second one.
        blank ??= context.register(context.stream(new Uint8Array(), { Type: "XObject", Subtype: "Form", BBox: [0, 0, 1, 1] }));
        const { r, g, b } = rgb(mark.color);
        const note = context.obj({ ...box, Subtype: "Text", Name: "Note", F: 4, C: [r, g, b].map(round), AP: { N: blank } });
        note.set(PDFName.of("Contents"), PDFHexString.fromText(mark.text));
        refs.push(context.register(note));
      } else if (mark.kind === "url") {
        const go = context.obj({ S: "URI" });
        go.set(PDFName.of("URI"), PDFHexString.of(hexOf(mark.href)));
        const link = context.obj({ ...box, Subtype: "Link", H: "I" });
        link.set(PDFName.of("A"), go);
        refs.push(context.register(link));
      } else {
        const target = pages[mark.page];
        if (!target) continue;
        const dest = mark.area ? [target.ref, PDFName.of("FitR"), ...mark.area.map(round)] : [target.ref, PDFName.of("Fit")];
        refs.push(context.register(context.obj({ ...box, Subtype: "Link", H: "I", Dest: dest })));
      }
    }
    if (refs.length === 0) return;
    const had = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
    page.node.set(PDFName.of("Annots"), context.obj([...(had?.asArray() ?? []), ...refs]));
  });
}

/** A URI is plain ASCII bytes (URL.href is already percent-coded), kept as hex so no bracket needs care. */
function hexOf(text: string): string {
  return Array.from(new TextEncoder().encode(text), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
