import { decodeUnderlayBytes } from "../document/underlay.ts";
import { loadPaperFont, type PaperFont } from "../document/paper-fonts/index.ts";

/**
 * On a PC without Calibri or Arial, the desk paints generated typicals in the
 * same open faces the Issue embeds (Carlito, Liberation Sans), so screen and
 * paper wrap and align alike. Loaded once, the first time one paints.
 */

const FACES: readonly (readonly [PaperFont, string, string, string])[] = [
  ["carlito", "Carlito", "400", "normal"],
  ["carlito-bold", "Carlito", "700", "normal"],
  ["carlito-italic", "Carlito", "400", "italic"],
  ["liberation", "Liberation Sans", "400", "normal"],
  ["liberation-bold", "Liberation Sans", "700", "normal"],
  ["liberation-italic", "Liberation Sans", "400", "italic"],
  ["liberation-bold-italic", "Liberation Sans", "700", "italic"],
  ["dejavu", "DejaVu Sans", "400", "normal"],
  ["dejavu-bold", "DejaVu Sans", "700", "normal"],
  ["dejavu-italic", "DejaVu Sans", "400", "italic"],
  ["dejavu-bold-italic", "DejaVu Sans", "700", "italic"],
];

let started = false;

export function ensurePaperFontsOnScreen(): void {
  if (started || typeof FontFace === "undefined" || typeof document === "undefined") return;
  started = true;
  for (const [font, family, weight, style] of FACES) {
    void loadPaperFont(font)
      .then(async (data) => {
        const bytes = decodeUnderlayBytes(data.base64);
        const face = new FontFace(family, bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, { weight, style });
        document.fonts.add(await face.load());
      })
      .catch(() => {
        // The system face stands in; nothing to tell him.
      });
  }
}
