import {
  PDFOperator, beginText, endText, rotateAndSkewTextRadiansAndTranslate, setFillingColor, setFontAndSize,
  type Color, type PDFDocument, type PDFFont, type PDFOperatorNames, type PDFPage,
} from "pdf-lib";
import { unicodeWords } from "./pdf-unicode.ts";

export type AnyScriptWords = {
  widthOf: (line: string, font: PDFFont, size: number) => number;
  draw: (page: PDFPage, line: string, at: { x: number; y: number; font: PDFFont; size: number; color: Color; turn?: number }) => void;
};

/**
 * Words of an imported drawing on a pdf-lib page, in any script. Letters the standard fonts lack (″, Ω, Cyrillic,
 * Chinese, Arabic) come from the faces the issued set uses, read only when `texts` holds one.
 */
export async function anyScriptWords(pdf: PDFDocument, texts: readonly string[], probe: PDFFont): Promise<AnyScriptWords> {
  const plain = new Set(probe.getCharacterSet());
  const runsOf = await unicodeWords(pdf, texts, (text) => Array.from(text).some((letter) => !plain.has(letter.codePointAt(0)!)));
  return {
    widthOf: (line, font, size) => runsOf(line).reduce((sum, run) => sum + (run.font ?? font).widthOfTextAtSize(run.text, size), 0),
    draw(page, line, { x, y, font, size, color, turn = 0 }) {
      let along = 0;
      for (const run of runsOf(line)) {
        const face = run.font ?? font;
        const ink = run.ink?.(size) ?? `${face.encodeText(run.text)} Tj\n`;
        page.pushOperators(
          beginText(), setFillingColor(color), setFontAndSize(keyOf(page, face), size),
          rotateAndSkewTextRadiansAndTranslate(turn, 0, 0, x + along * Math.cos(turn), y + along * Math.sin(turn)),
          // The face's own glyphs, already written out, each mark where the face puts it.
          PDFOperator.of(ink.trimEnd() as PDFOperatorNames), endText(),
        );
        along += face.widthOfTextAtSize(run.text, size);
      }
    },
  };
}

const keys = new WeakMap<PDFPage, Map<PDFFont, ReturnType<PDFPage["node"]["newFontDictionary"]>>>();

/** The name this page calls a font by, given once. */
function keyOf(page: PDFPage, font: PDFFont) {
  const known = keys.get(page) ?? new Map();
  keys.set(page, known);
  const key = known.get(font) ?? page.node.newFontDictionary(font.name, font.ref);
  known.set(font, key);
  return key;
}
