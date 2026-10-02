/** One embedded face: TrueType bytes and its PDF widths for codes 32 to 255. */
export type PaperFontData = {
  readonly postscriptName: string;
  readonly bbox: readonly number[];
  readonly ascent: number;
  readonly descent: number;
  readonly capHeight: number;
  readonly italicAngle: number;
  readonly bold: boolean;
  readonly italic: boolean;
  /** Carlito's latin cut has no Ω; Liberation Sans prints it. */
  readonly hasOhm: boolean;
  readonly widths: readonly number[];
  readonly base64: string;
};

export const PAPER_FONTS = [
  "carlito",
  "carlito-bold",
  "carlito-italic",
  "liberation",
  "liberation-bold",
  "liberation-italic",
  "liberation-bold-italic",
  // Verdana's stand-in (550 Madison), each run scaled to the width his Verdana set.
  "dejavu",
  "dejavu-bold",
  "dejavu-italic",
  "dejavu-bold-italic",
] as const;

export type PaperFont = (typeof PAPER_FONTS)[number];
