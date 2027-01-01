import { PDFName, type PDFContext, type PDFDict, type PDFRef } from "pdf-lib";
import { decodeUnderlayBytes } from "./underlay.ts";
import { loadPaperFont, OHM_CODE, paperFontResource, paperHaloResource, PAPER_FONTS, type PaperFont } from "./paper-fonts/index.ts";

/**
 * The embedded faces of an Issue: every Carlito or Liberation Sans face a page
 * names, written once as a TrueType font (FontFile2) with WinAnsi codes and
 * the ohm sign at 0x81, so printed words take the widths the generator laid
 * them out with. Liberation Sans regular, bold and italic are always embedded:
 * they are the faces of F1, F2 and F5 (pdf-write.ts), so every word Plot draws
 * itself prints in Arial's metric twin, one family per page (UI audit 3).
 */

type PageFonts = { readonly paperFonts?: ReadonlySet<PaperFont> };

/** Each embedded face's ink and halo font objects. */
export type EmbeddedFace = { readonly ink: PDFRef; readonly halo: PDFRef };

export async function embedPaperFonts(
  context: PDFContext,
  fonts: PDFDict,
  pages: readonly PageFonts[],
  silent: PDFRef,
  always: readonly PaperFont[] = [],
): Promise<Map<PaperFont, EmbeddedFace>> {
  const used = new Set<PaperFont>(always);
  const embedded = new Map<PaperFont, EmbeddedFace>();
  for (const page of pages) for (const font of page.paperFonts ?? []) used.add(font);
  for (const font of PAPER_FONTS.filter((item) => used.has(item))) {
    const data = await loadPaperFont(font);
    const bytes = decodeUnderlayBytes(data.base64);
    const file = context.register(context.flateStream(bytes, { Length1: bytes.length }));
    const descriptor = context.register(
      context.obj({
        Type: "FontDescriptor",
        FontName: data.postscriptName,
        // Nonsymbolic (32), italic (64) when slanted.
        Flags: 32 + (data.italic ? 64 : 0),
        FontBBox: [...data.bbox],
        ItalicAngle: data.italicAngle,
        Ascent: data.ascent,
        Descent: data.descent,
        CapHeight: data.capHeight,
        StemV: data.bold ? 140 : 80,
        FontFile2: file,
      }),
    );
    // The glyph's own name in the face: Liberation Sans calls it Omegagreek. "Omega" there read as
    // the ohm sign U+2126, which the face lacks, and 1kΩ printed as 1k and a box (Schneider fidelity audit).
    const ohm = font.startsWith("liberation") ? "Omegagreek" : "Omega";
    const encoding = context.obj({ Type: "Encoding", BaseEncoding: "WinAnsiEncoding", Differences: [OHM_CODE, ohm] });
    const base = {
      Type: "Font",
      Subtype: "TrueType",
      BaseFont: data.postscriptName,
      FirstChar: 32,
      LastChar: 255,
      Widths: [...data.widths],
      FontDescriptor: descriptor,
      Encoding: context.register(encoding),
    };
    const ink = context.register(context.obj(base));
    // The halo run's twin: the same face whose words read as nothing, so Find meets each word once.
    const halo = context.register(context.obj({ ...base, ToUnicode: silent }));
    fonts.set(PDFName.of(paperFontResource(font)), ink);
    fonts.set(PDFName.of(paperHaloResource(font)), halo);
    embedded.set(font, { ink, halo });
  }
  return embedded;
}
