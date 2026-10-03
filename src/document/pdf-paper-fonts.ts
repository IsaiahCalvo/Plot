import { PDFName, type PDFContext, type PDFDict, type PDFRef } from "pdf-lib";
import { decodeUnderlayBytes } from "./underlay.ts";
import { loadPaperFont, OHM_CODE, paperFontResource, paperHaloResource, PAPER_FONTS, type PaperFont } from "./paper-fonts/index.ts";

/**
 * The embedded faces of an Issue: every Carlito or Liberation Sans face a page
 * names, written once as a TrueType font (FontFile2) with WinAnsi codes and
 * the ohm sign at 0x81, so printed words take the widths the generator laid
 * them out with. A set with no generated typical embeds nothing.
 */

type PageFonts = { readonly paperFonts?: ReadonlySet<PaperFont> };

export async function embedPaperFonts(context: PDFContext, fonts: PDFDict, pages: readonly PageFonts[], silent: PDFRef): Promise<void> {
  const used = new Set<PaperFont>();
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
    fonts.set(PDFName.of(paperFontResource(font)), context.register(context.obj(base)));
    // The halo run's twin: the same face whose words read as nothing, so Find meets each word once.
    fonts.set(PDFName.of(paperHaloResource(font)), context.register(context.obj({ ...base, ToUnicode: silent })));
  }
}
