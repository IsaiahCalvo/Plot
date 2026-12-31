import { unpackedObjectText } from "./pdf-pack.ts";
import { unzlibSync, zlibSync } from "fflate";
import { PDFDocument, PDFHexString, PDFName, type PDFPage } from "pdf-lib";
import { haloWidthPt } from "./halo.ts";
import { jpegTurn, uprightPoint } from "./image-size.ts";
import { embedPaperFonts } from "./pdf-paper-fonts.ts";
import { missingPdfGlyphs, unicodeTextOperator, writeUnicodeText } from "./pdf-unicode.ts";
import { fadeOf, type LayerFades } from "./layer-fade.ts";
import { writeSheetLinks } from "./pdf-links.ts";
import { writeMarkAnnots, type PdfMark } from "./pdf-mark-annots.ts";
import { layerResourceName, writeOptionalContent, writeSheetNavigation, type IssueLayerName, type IssuePageMeta } from "./pdf-layers.ts";
import { OHM_CODE, paperFontResource, paperHaloResource, type PaperFont } from "./paper-fonts/index.ts";
import { STRIP_HEIGHT_IN, STRIP_INSET_Y_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";

export const PT_PER_IN = 72;
export const ARCH_D_WIDTH_IN = 36;
export const ARCH_D_HEIGHT_IN = 24;
export const ARCH_D_WIDTH_PT = ARCH_D_WIDTH_IN * PT_PER_IN;
export const ARCH_D_HEIGHT_PT = ARCH_D_HEIGHT_IN * PT_PER_IN;

/** F1 Liberation Sans, F2 its bold, F3 Times-Roman, F4 Times-Bold, F5 Liberation Sans italic, and the narrow face (Liberation Sans Narrow, UI audit 21). */
export type PdfFont = "F1" | "F2" | "F3" | "F4" | "F5" | "ArialNarrow";

export type PdfPoint = { readonly x: number; readonly y: number };

export type PathPointIn = { readonly xIn: number; readonly yIn: number };

export type PathSegmentIn =
  | { readonly kind: "L"; readonly to: PathPointIn }
  | { readonly kind: "C"; readonly c1: PathPointIn; readonly c2: PathPointIn; readonly to: PathPointIn };

export type PdfImage = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly bytes: Uint8Array;
  readonly filter: "DCTDecode" | "FlateDecode";
  /** A PDF `/Decode` array: per channel, the output at sample 0 and at sample 1. */
  readonly decode?: readonly number[];
  /** The samples' colors: RGB unless a grayscale or CMYK JPEG says otherwise (Avon 9). */
  readonly colorSpace?: ImageColorSpace;
  /** `/Interpolate`: a viewer smooths the picture when it sets it larger than its pixels, instead of drawing each pixel as a square. */
  readonly smooth?: true;
  /** How solid each pixel is, one byte each, deflated. None for a picture with nothing see-through. */
  readonly alpha?: Uint8Array;
};

export type ImageColorSpace = "DeviceRGB" | "DeviceGray" | "DeviceCMYK";

/**
 * The Decode array of a picture, two numbers per channel; `rgb` is the one an RGB picture takes. A gray one takes its
 * first pair. A CMYK JPEG keeps its ink upside down (0 is full ink), as Photoshop writes it and every browser reads it,
 * so without one it printed as its own negative. Ink and black multiply, so each takes the root of the lift.
 */
function decodeFor(space: ImageColorSpace, rgb?: readonly number[]): { decode?: readonly number[] } {
  if (space === "DeviceCMYK") {
    const ends = rgb ?? [0, 1, 0, 1, 0, 1];
    return { decode: [...ends, ...ends.slice(0, 2)].map((light) => 1 - Math.sqrt(light)) };
  }
  return rgb ? { decode: space === "DeviceGray" ? rgb.slice(0, 2) : rgb } : {};
}

export type PdfPageContent = {
  readonly operators: string;
  readonly images: readonly PdfImage[];
  /** Fill-alpha graphics states the page names, `/GA50` for 0.5. */
  readonly alphas?: ReadonlyMap<string, number>;
  /** Embedded faces the page names (generated typicals), `/PF0` and on. */
  readonly paperFonts?: ReadonlySet<PaperFont>;
  /**
   * The Plot Layers the page marks, by Layer id: entry i is the `/PL{i}`
   * the content's `/OC /PL{i} BDC` names. The writer makes one PDF layer
   * (an optional content group) for each (pdf-layers.ts).
   */
  readonly layers?: readonly string[];
  /** What the page marked for the Visio file (`part`): entry i is the `/PP{i}` its `/PlotPart /PP{i} BDC` names. */
  readonly parts?: readonly PagePartMark[];
};

/** A Device or a cable pathway whose marks belong together, so Visio gets it as one thing with its own data. */
export type PagePartMark = { readonly kind: "device" | "pathway"; readonly id: string; /** The added view it is drawn again in, or "" for the page itself. */ readonly view: string };


/** The graphics-state name for one fill alpha, so equal alphas share a state. */
export function alphaStateName(alpha: number): string {
  return `GA${Math.round(Math.min(1, Math.max(0, alpha)) * 1000)}`;
}

function ascii(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

function concat(parts: readonly Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/** The Times faces are PDF standard fonts, not embedded: plain WinAnsi, no ohm sign. */
const STANDARD_FACES = new Set(["F3", "F4"]);

/**
 * The words as a PDF string for one of the page fonts (`font`, F1 when not
 * named). F1, F2, F5, the narrow face and the halo faces are embedded
 * Liberation Sans cuts that carry the ohm sign at OHM_CODE (pdf-paper-fonts.ts),
 * so "50 Ω" on a Cable Type prints as typed (Black Horse Pike, job 169 gap 10:
 * it printed "50 ?" on the Cable Schedule, BOM and Legend). A Times face has no
 * Ω: it prints the word "ohm" there.
 */
export function pdfEscape(text: string, font: string = "F1"): string {
  const standard = STANDARD_FACES.has(font);
  return text
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)")
    // WinAnsi has the curly quotes, the "…" and both dashes: they print as typed, as wide as on the desk, and
    // "Bulletin 8 – 04/24/2025" keeps its en dash.
    .replaceAll("…", "\\205")
    .replaceAll("‘", "\\221")
    .replaceAll("’", "\\222")
    .replaceAll("“", "\\223")
    .replaceAll("”", "\\224")
    .replaceAll("„", "\\204")
    .replaceAll("–", "\\226")
    .replaceAll("—", "\\227")
    // The minus sign the panel terminals print (12V− (AUX)) is not in WinAnsi.
    .replaceAll("−", "-")
    // Not in WinAnsi or the cut: `showText` prints ≤ and ≥ in a face that has them. Here they stay readable as <= and >=, Greek mu as the micro sign (Latin-1 µ) it looks like.
    .replaceAll("≤", "<=")
    .replaceAll("≥", ">=")
    .replaceAll("μ", "µ")
    // A line break in a one-line cell (a Description typed on two lines) prints
    // as a space, the way the grid shows it, not as "?" (round 7 review).
    .replace(/[\t\n\v\f\r\u2028\u2029]+/g, " ")
    // The fonts are WinAnsi, which matches Latin-1 from 0xA0 up, so the middle
    // dot between phone and site (and any accented letter) prints as itself.
    .replace(/[\u00A0-\u00FF]/g, (ch) => `\\${ch.charCodeAt(0).toString(8)}`)
    // The ohm sign: Greek capital omega, or the letterlike ohm (U+2126), one glyph in the embedded faces.
    .replace(standard ? / ?[\u03A9\u2126]/g : /[\u03A9\u2126]/g, standard ? " ohm" : `\\${OHM_CODE.toString(8)}`)
    .replace(/[^\x20-\x7E]/g, "?");
}

const PAGE_FONT_TEXT = /[^\x20-\x7E\u00A0-\u00FF\u03A9\u2126\u03BC\u2026\u2018\u2019\u2013\u2014\u2212\u201C\u201D\u201E\t\n\v\f\r\u2028\u2029]/u;

function needsUnicodeFont(text: string): boolean {
  return PAGE_FONT_TEXT.test(text);
}

/** The letters that neither the page fonts nor the Unicode faces can draw. */
export function issuePdfUnprintable(text: string): string[] {
  return missingPdfGlyphs(text, needsUnicodeFont);
}

/** The operator that shows the words, on a line of its own: anything the page fonts lack prints in a face that has it, not as "?". */
export function showText(text: string, font: string, size: number): string {
  return needsUnicodeFont(text)
    ? unicodeTextOperator(font, n(size), text)
    : `(${pdfEscape(text, font)}) Tj`;
}

/**
 * The letters in `text` that `pdfEscape` turns into "?": anything past
 * WinAnsi (✓, 日本語, emoji). Each once, in the order typed.
 */
export function pdfUnprintable(text: string): string[] {
  const seen: string[] = [];
  for (const ch of text) {
    if (needsUnicodeFont(ch) && !seen.includes(ch)) seen.push(ch);
  }
  return seen;
}

export function pageToPdf(xIn: number, yIn: number): PdfPoint {
  return { x: xIn * PT_PER_IN, y: (ARCH_D_HEIGHT_IN - yIn) * PT_PER_IN };
}

export function rgb(color: string): { r: number; g: number; b: number } {
  const hex = color.trim();
  const short = /^#([0-9a-fA-F]{3})$/.exec(hex);
  if (short) {
    const raw = short[1] ?? "000";
    const r = raw.charAt(0);
    const g = raw.charAt(1);
    const b = raw.charAt(2);
    return {
      r: Number.parseInt(`${r}${r}`, 16) / 255,
      g: Number.parseInt(`${g}${g}`, 16) / 255,
      b: Number.parseInt(`${b}${b}`, 16) / 255,
    };
  }
  const long = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (long) {
    const raw = long[1] ?? "000000";
    return {
      r: Number.parseInt(raw.slice(0, 2), 16) / 255,
      g: Number.parseInt(raw.slice(2, 4), 16) / 255,
      b: Number.parseInt(raw.slice(4, 6), 16) / 255,
    };
  }
  return { r: 0.07, g: 0.12, b: 0.16 };
}

export function n(value: number): string {
  return Number(value.toFixed(3)).toString();
}

export class PdfPageBuilder {
  private readonly chunks: string[] = [];
  private readonly images: PdfImage[] = [];
  private imageIndex = 0;
  private readonly alphas = new Map<string, number>();
  /**
   * How much the current `cm` magnifies the page (an added view at 2x draws
   * the plan under a 2x transform). Line weights and dashes are divided by it,
   * so a wall or pathway prints at its token weight in every view, whatever
   * the view's scale (11x17 sizes, 2026-10-04).
   */
  strokeScale = 1;
  private readonly paperFonts = new Set<PaperFont>();
  private readonly layerIds: string[] = [];

  /**
   * Draws `paint` as part of one Plot Layer: marked content (`/OC /PL0 BDC
   * … EMC`) that the issued PDF names as that Layer, so a reader can switch
   * Devices or Pathways off in Bluebeam or Acrobat (docs/research/pdf-layers.md).
   * `paint` must leave the graphics state stack as it found it. Nothing is
   * marked when it draws nothing, or when there is no Layer.
   */
  inLayer(layerId: string | null | undefined, paint: () => void, opts: { readonly fade?: number } = {}): this {
    if (!layerId) {
      paint();
      return this;
    }
    const known = this.layerIds.indexOf(layerId);
    const index = known >= 0 ? known : this.layerIds.push(layerId) - 1;
    const at = this.chunks.length;
    this.chunks.push(`/OC /${layerResourceName(index)} BDC`);
    // Layer opacity (layer-fade.ts): a faded Layer draws under one alpha, and every alpha set inside it is
    // scaled by that, so a see-through Shape on a half-faded Layer prints at half its own see-through.
    const was = this.fadeScale;
    const fade = Math.min(1, Math.max(0, opts.fade ?? fadeOf(this.layerFades, layerId)));
    if (fade < 1) {
      this.fadeScale = was * fade;
      this.chunks.push("q", `/${this.fadeState(this.fadeScale)} gs`);
    }
    const drawn = this.chunks.length;
    paint();
    this.fadeScale = was;
    if (this.chunks.length === drawn) {
      // It drew nothing: no marks, and no PDF layer for it from this call.
      this.chunks.length = at;
      if (known < 0 && this.layerIds.length === index + 1) this.layerIds.pop();
      return this;
    }
    if (fade < 1) this.chunks.push("Q");
    this.chunks.push("EMC");
    return this;
  }

  /** Set for the Visio file only: the page then also marks each Device, pathway and floor plan. The PDF carries none of it. */
  marksParts = false;
  /** The added view being drawn, so a Device shown twice on a page stays two things. */
  partView = "";
  private readonly partMarks: PagePartMark[] = [];

  /** Draws `paint` as one part of a Device or pathway, which may be drawn in several goes. */
  part(kind: PagePartMark["kind"], id: string, paint: () => void): this {
    if (!this.marksParts) {
      paint();
      return this;
    }
    const known = this.partMarks.findIndex((one) => one.kind === kind && one.id === id && one.view === this.partView);
    const index = known >= 0 ? known : this.partMarks.push({ kind, id, view: this.partView }) - 1;
    this.chunks.push(`/PlotPart /PP${index} BDC`);
    paint();
    this.chunks.push("EMC");
    return this;
  }

  /** Draws the floor plan's own picture: Visio gets it as one picture under the work (visio-ops.ts). */
  planPicture<T>(paint: () => T): T {
    if (!this.marksParts) return paint();
    this.chunks.push("/PlotPlan BMC");
    const out = paint();
    this.chunks.push("EMC");
    return out;
  }

  /**
   * The faded Layers this page prints, by id (layer-fade.ts). Print sets it from the Project's Layers before it
   * draws; empty, nothing is faded.
   */
  layerFades: LayerFades = new Map();
  private fadeScale = 1;

  /** Stroke and fill alpha together, for a faded Layer's run (`/LF500 gs` for 0.5). */
  private fadeState(alpha: number): string {
    const value = Math.round(Math.min(1, Math.max(0, alpha)) * 1000) / 1000;
    const name = `LF${Math.round(value * 1000)}`;
    this.alphas.set(name, value);
    return name;
  }

  /** Name an embedded face on this page; the file carries it once. */
  usePaperFont(font: PaperFont): string {
    this.paperFonts.add(font);
    return paperFontResource(font);
  }

  /** Fill alpha for what follows, until the matching `restore`. */
  fillAlpha(alpha: number): this {
    const scaled = alpha * this.fadeScale;
    const name = alphaStateName(scaled);
    this.alphas.set(name, Math.round(Math.min(1, Math.max(0, scaled)) * 1000) / 1000);
    this.chunks.push(`/${name} gs`);
    return this;
  }

  /** Stroke alpha for what follows, until the matching `restore` (`/SA500 gs` for 0.5; UI audit 20). */
  strokeAlpha(alpha: number): this {
    const value = Math.round(Math.min(1, Math.max(0, alpha * this.fadeScale)) * 1000) / 1000;
    const name = `SA${Math.round(value * 1000)}`;
    this.alphas.set(name, value);
    this.chunks.push(`/${name} gs`);
    return this;
  }

  /**
   * Blend mode for the fills that follow, until the matching `restore`
   * (`/BMScreen gs`). The Underlay's levels and fade over a picture plan use it
   * (print.ts), as the vector plan's blend fills do (print-underlay-pdf.ts).
   */
  blend(mode: "Saturation" | "ColorBurn" | "Screen" | "Multiply", alpha = 1): this {
    // A part-strength blend (the Photo tone's mute) names its alpha; the state then sets it, and a full one sets it back.
    const value = Math.round(Math.min(1, Math.max(0, alpha * this.fadeScale)) * 1000) / 1000;
    const name = value < 1 ? `BM${mode}A${Math.round(value * 1000)}` : `BM${mode}`;
    this.alphas.set(name, value);
    this.chunks.push(`/${name} gs`);
    return this;
  }

  fillRgb(color: string): this {
    const { r, g, b } = rgb(color);
    this.chunks.push(`${n(r)} ${n(g)} ${n(b)} rg`);
    return this;
  }

  strokeRgb(color: string): this {
    const { r, g, b } = rgb(color);
    this.chunks.push(`${n(r)} ${n(g)} ${n(b)} RG`);
    return this;
  }

  lineWidthIn(widthIn: number): this {
    this.chunks.push(`${n((widthIn * PT_PER_IN) / this.strokeScale)} w`);
    return this;
  }

  rectIn(xIn: number, yIn: number, wIn: number, hIn: number, mode: "s" | "f" | "b" | "W n"): this {
    const a = pageToPdf(xIn, yIn + hIn);
    this.chunks.push(`${n(a.x)} ${n(a.y)} ${n(wIn * PT_PER_IN)} ${n(hIn * PT_PER_IN)} re ${mode}`);
    return this;
  }

  lineIn(x0: number, y0: number, x1: number, y1: number): this {
    const a = pageToPdf(x0, y0);
    const b = pageToPdf(x1, y1);
    this.chunks.push(`${n(a.x)} ${n(a.y)} m ${n(b.x)} ${n(b.y)} l S`);
    return this;
  }

  /** Push the graphics state, so a clip or dash ends at the matching `restore`. */
  save(): this {
    this.chunks.push("q");
    return this;
  }

  restore(): this {
    this.chunks.push("Q");
    return this;
  }

  /** A dash pattern in inches; an empty list is a solid line. */
  dashIn(dash: readonly number[]): this {
    this.chunks.push(`[${dash.map((item) => n((item * PT_PER_IN) / this.strokeScale)).join(" ")}] 0 d`);
    return this;
  }

  /** Round caps and round joins, as the screen strokes every Shape. */
  roundStroke(): this {
    this.chunks.push("1 J", "1 j");
    return this;
  }

  /**
   * One path in page inches. Each segment is a straight run to a point or a
   * cubic Bezier through two controls; `mode` paints it (S stroke, s close and
   * stroke, f fill, b close fill and stroke, W n clip).
   */
  pathIn(
    start: PathPointIn,
    segments: readonly PathSegmentIn[],
    mode: "S" | "s" | "f" | "b" | "B" | "W n" | "h" | "",
  ): this {
    const p = (pt: PathPointIn): string => {
      const out = pageToPdf(pt.xIn, pt.yIn);
      return `${n(out.x)} ${n(out.y)}`;
    };
    const parts = [`${p(start)} m`];
    for (const seg of segments) {
      parts.push(seg.kind === "L" ? `${p(seg.to)} l` : `${p(seg.c1)} ${p(seg.c2)} ${p(seg.to)} c`);
    }
    this.chunks.push(`${parts.join(" ")} ${mode}`);
    return this;
  }

  /**
   * Several closed subpaths painted as one, so a wall outline with a room
   * inside it fills by the even-odd rule (`f*` fill, `b*` fill and stroke) and
   * the room stays open to the Underlay. Each subpath is closed with `h`.
   */
  ringsIn(rings: readonly (readonly PathPointIn[])[], mode: "f" | "f*" | "b" | "b*" | "s" | "W* n"): this {
    const p = (pt: PathPointIn): string => {
      const out = pageToPdf(pt.xIn, pt.yIn);
      return `${n(out.x)} ${n(out.y)}`;
    };
    const parts = rings
      .filter((ring) => ring.length >= 2)
      .map((ring) => `${p(ring[0]!)} m ${ring.slice(1).map((pt) => `${p(pt)} l`).join(" ")} h`);
    if (parts.length > 0) {
      this.chunks.push(`${parts.join(" ")} ${mode}`);
    }
    return this;
  }

  circleIn(cx: number, cy: number, r: number, mode: "s" | "f" | "b"): this {
    const k = 0.5522847498 * r;
    const p = (xIn: number, yIn: number): string => {
      const pt = pageToPdf(xIn, yIn);
      return `${n(pt.x)} ${n(pt.y)}`;
    };
    this.chunks.push(
      `${p(cx + r, cy)} m`,
      `${p(cx + r, cy - k)} ${p(cx + k, cy - r)} ${p(cx, cy - r)} c`,
      `${p(cx - k, cy - r)} ${p(cx - r, cy - k)} ${p(cx - r, cy)} c`,
      `${p(cx - r, cy + k)} ${p(cx - k, cy + r)} ${p(cx, cy + r)} c`,
      `${p(cx + k, cy + r)} ${p(cx + r, cy + k)} ${p(cx + r, cy)} c ${mode}`,
    );
    return this;
  }

  textIn(input: {
    xIn: number;
    yIn: number;
    text: string;
    sizePt: number;
    font?: PdfFont;
    /** An embedded face instead: Italic, which the page's own faces lack. */
    paper?: PaperFont;
    color?: string;
    widthScale?: number;
    /** A medium weight: the glyphs also stroked this many points wide in their own color (render mode 2). */
    strokePt?: number;
    /** Turns the run about its start, in degrees on the page (y down, so clockwise), as the desk's rotate(). */
    angleDeg?: number;
  }): this {
    const pt = pageToPdf(input.xIn, input.yIn);
    const font = input.paper ? this.usePaperFont(input.paper) : (input.font ?? "F1");
    if (input.color) {
      this.fillRgb(input.color);
    }
    const scale = input.widthScale ?? 100;
    const heavy = input.strokePt !== undefined && input.strokePt > 0;
    if (heavy) {
      this.chunks.push("q");
      this.strokeRgb(input.color ?? "#000000");
      this.chunks.push(`${n(input.strokePt!)} w`, "1 j");
    }
    this.chunks.push(
      "BT",
      ...(heavy ? ["2 Tr"] : []),
      `/${font} ${n(input.sizePt)} Tf`,
      `${n(scale)} Tz`,
      input.angleDeg ? turnedTextMatrix(input.angleDeg, pt.x, pt.y) : `${n(pt.x)} ${n(pt.y)} Td`,
      showText(input.text, font, input.sizePt),
      "ET",
    );
    if (heavy) this.chunks.push("Q");
    return this;
  }

  /**
   * Text with a paper halo, as `.device-label` wears a white text-shadow so a
   * tag reads over Underlay walls: a white outline first (render mode 1),
   * then the ink on top.
   */
  haloTextIn(input: {
    xIn: number;
    yIn: number;
    text: string;
    sizePt: number;
    color: string;
    halo: string;
    font?: "F1" | "F2";
    paper?: PaperFont;
    /** Extra space after every letter, in points (`Tc`), reset after the run. */
    charSpacingPt?: number;
  }): this {
    const pt = pageToPdf(input.xIn, input.yIn);
    const { r, g, b } = rgb(input.halo);
    const run = (font: string): string[] => [
      `/${font} ${n(input.sizePt)} Tf`,
      "100 Tz",
      `${n(input.charSpacingPt ?? 0)} Tc`,
      `${n(pt.x)} ${n(pt.y)} Td`,
      showText(input.text, font, input.sizePt),
      "0 Tc",
    ];
    const body = run(input.paper ? this.usePaperFont(input.paper) : (input.font ?? "F1"));
    this.chunks.push(
      // The halo is decoration: an Artifact in a face whose text reads as
      // nothing, so the words are found once, in the ink run.
      "/Artifact BMC",
      "q",
      `${n(r)} ${n(g)} ${n(b)} RG`,
      // A stroke under the fill, 40% of the size and never under 2 pt:
      // about a fifth of the size shows white each side (halo.ts).
      `${n(haloWidthPt(input.sizePt))} w`,
      "1 j",
      "BT",
      "1 Tr",
      ...run(input.paper ? paperHaloResource(input.paper) : haloFontOf(input.font ?? "F1")),
      "ET",
      "Q",
      "EMC",
    );
    this.fillRgb(input.color);
    this.chunks.push("BT", "0 Tr", ...body, "ET");
    return this;
  }

  stripText(input: {
    sxIn: number;
    syIn: number;
    text: string;
    sizePt: number;
    font?: PdfFont;
    color?: string;
    widthScale?: number;
  }): this {
    const font = input.font ?? "F1";
    if (input.color) {
      this.fillRgb(input.color);
    }
    const scale = input.widthScale ?? 100;
    const e = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN + input.syIn) * PT_PER_IN;
    const f = (STRIP_INSET_Y_IN + input.sxIn) * PT_PER_IN;
    // The strip is stood up along the right edge, turned a quarter turn
    // counterclockwise (`rotate(-90deg)` in title-block.css): its run goes up
    // the page and its top faces the page's left. That is a rotation, never a
    // flip, so the text matrix is [0 1 -1 0]: glyph x runs up the page and
    // glyph up points left, and the words read bottom to top as on screen.
    this.chunks.push(
      "q",
      `0 1 -1 0 ${n(e)} ${n(f)} cm`,
      "BT",
      `/${font} ${n(input.sizePt)} Tf`,
      `${n(scale)} Tz`,
      "0 0 Td",
      showText(input.text, font, input.sizePt),
      "ET",
      "Q",
    );
    return this;
  }

  /** Operators written by a caller that builds its own path, such as a Block figure. */
  raw(operators: string): this {
    this.chunks.push(operators);
    return this;
  }

  stripRect(sxIn: number, syIn: number, wIn: number, hIn: number, mode: "s" | "f" | "b"): this {
    const e = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) * PT_PER_IN;
    const f = STRIP_INSET_Y_IN * PT_PER_IN;
    this.chunks.push(
      "q",
      // A swap of axes (strip x up the page, strip y to the right) places a
      // plain rectangle exactly; only text needs the true rotation above.
      `0 1 1 0 ${n(e)} ${n(f)} cm`,
      `${n(sxIn * PT_PER_IN)} ${n(syIn * PT_PER_IN)} ${n(wIn * PT_PER_IN)} ${n(hIn * PT_PER_IN)} re ${mode}`,
      "Q",
    );
    return this;
  }

  imageIn(input: {
    xIn: number;
    yIn: number;
    wIn: number;
    hIn: number;
    widthPx: number;
    heightPx: number;
    bytes: Uint8Array;
    filter: "DCTDecode" | "FlateDecode";
    decode?: readonly number[];
    colorSpace?: ImageColorSpace;
    smooth?: boolean;
    alpha?: Uint8Array;
    /** Degrees clockwise the picture turns inside its box. */
    turn?: 90 | 180 | 270;
    /** Arbitrary degrees clockwise the picture turns about its box center (rotated Picture Shapes). */
    turnDeg?: number;
  }): this {
    this.imageIndex += 1;
    const name = `Im${this.imageIndex}`;
    this.images.push({
      name,
      width: input.widthPx,
      height: input.heightPx,
      bytes: input.bytes,
      filter: input.filter,
      ...(input.colorSpace && input.colorSpace !== "DeviceRGB" ? { colorSpace: input.colorSpace } : {}),
      ...decodeFor(input.colorSpace ?? "DeviceRGB", input.decode),
      ...(input.smooth ? { smooth: true as const } : {}),
      ...(input.alpha ? { alpha: input.alpha } : {}),
    });
    const origin = pageToPdf(input.xIn, input.yIn + input.hIn);
    const w = input.wIn * PT_PER_IN;
    const h = input.hIn * PT_PER_IN;
    let m: number[];
    if (input.turnDeg && Number.isFinite(input.turnDeg)) {
      const cx = origin.x + w / 2;
      const cy = origin.y + h / 2;
      const rad = (-input.turnDeg * Math.PI) / 180;
      const c = Math.cos(rad);
      const s = Math.sin(rad);
      m = [w * c, w * s, -h * s, h * c, cx - (w * c - h * s) / 2, cy - (w * s + h * c) / 2];
    } else {
      // The image's unit square onto the box, its top edge turned to the box's right (90), bottom (180) or left (270).
      m = input.turn === 90 ? [0, -h, w, 0, origin.x, origin.y + h] : input.turn === 180 ? [-w, 0, 0, -h, origin.x + w, origin.y + h] : input.turn === 270 ? [0, h, -w, 0, origin.x + w, origin.y] : [w, 0, 0, h, origin.x, origin.y];
    }
    const turn = input.filter === "DCTDecode" ? jpegTurn(input.bytes) : 1;
    if (turn !== 1) {
      // A phone photo stored sideways: stand it up inside the box, as the screen shows it.
      const [a, b, c, d, e, f] = m as [number, number, number, number, number, number];
      const at = (u: number, v: number): [number, number] => {
        const p = uprightPoint(turn, u, v);
        return [a * p.x + c * p.y + e, b * p.x + d * p.y + f];
      };
      const [o, x, y] = [at(0, 0), at(1, 0), at(0, 1)];
      m = [x[0] - o[0], x[1] - o[1], y[0] - o[0], y[1] - o[1], o[0], o[1]];
    }
    this.chunks.push(
      "q",
      `${m.map(n).join(" ")} cm`,
      `/${name} Do`,
      "Q",
    );
    return this;
  }

  build(): PdfPageContent {
    return {
      operators: `${this.chunks.join("\n")}\n`,
      images: this.images,
      ...(this.alphas.size > 0 ? { alphas: new Map(this.alphas) } : {}),
      ...(this.paperFonts.size > 0 ? { paperFonts: new Set(this.paperFonts) } : {}),
      ...(this.layerIds.length > 0 ? { layers: [...this.layerIds] } : {}),
      ...(this.partMarks.length > 0 ? { parts: [...this.partMarks] } : {}),
    };
  }
}

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) {
    return a;
  }
  if (pb <= pc) {
    return b;
  }
  return c;
}

function pngSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 137 &&
    bytes[1] === 80 &&
    bytes[2] === 78 &&
    bytes[3] === 71 &&
    bytes[4] === 13 &&
    bytes[5] === 10 &&
    bytes[6] === 26 &&
    bytes[7] === 10
  );
}

function readPngChunks(bytes: Uint8Array): { type: string; data: Uint8Array }[] {
  const chunks: { type: string; data: Uint8Array }[] = [];
  let offset = 8;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(bytes[offset + 4]!, bytes[offset + 5]!, bytes[offset + 6]!, bytes[offset + 7]!);
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    chunks.push({ type, data });
    offset += 12 + length;
    if (type === "IEND") {
      break;
    }
  }
  return chunks;
}

/** `alpha` is each pixel's own, when any pixel lets the page show through. A pixel nobody sees is white, not the black most programs store. */
export function decodePngRgb(bytes: Uint8Array, bounded = false): { width: number; height: number; rgb: Uint8Array; alpha?: Uint8Array } | null {
  if (!pngSignature(bytes)) {
    return null;
  }
  const chunks = readPngChunks(bytes);
  const ihdr = chunks.find((chunk) => chunk.type === "IHDR")?.data;
  if (!ihdr || ihdr.length < 13) {
    return null;
  }
  const view = new DataView(ihdr.buffer, ihdr.byteOffset, ihdr.byteLength);
  const width = view.getUint32(0);
  const height = view.getUint32(4);
  const bitDepth = ihdr[8];
  const colorType = ihdr[9];
  const interlace = ihdr[12];
  // RGB, RGBA, gray, gray with alpha at 8 bits, and a palette at 1 to 8 bits: a grayscale or palette plan
  // printed as a blue "Underlay" box (Specialty Steel, S13).
  const palette = colorType === 3;
  if (interlace !== 0 || ![0, 2, 3, 4, 6].includes(colorType ?? -1) || (palette ? ![1, 2, 4, 8].includes(bitDepth ?? 0) : bitDepth !== 8)) {
    return null;
  }
  const plte = palette ? chunks.find((chunk) => chunk.type === "PLTE")?.data : undefined;
  if (palette && !plte) {
    return null;
  }
  const compressed = concat(chunks.filter((chunk) => chunk.type === "IDAT").map((chunk) => chunk.data));
  // Bytes per pixel for the filters (at least one), and bytes per row (a palette packs pixels below 8 bits).
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const bpp = palette ? 1 : channels;
  const stride = palette ? Math.ceil((width * bitDepth!) / 8) : width * channels;
  const expected = (stride + 1) * height;
  let inflated: Uint8Array;
  try {
    inflated = bounded ? unzlibSync(compressed, { out: new Uint8Array(expected + 1) }) : unzlibSync(compressed);
  } catch {
    return null;
  }
  if (bounded ? inflated.length !== expected : inflated.length < expected) {
    return null;
  }
  const recon = new Uint8Array(stride * height);
  let src = 0;
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[src] ?? 0;
    src += 1;
    if (filter > 4) {
      return null;
    }
    const row = y * stride;
    const prev = row - stride;
    for (let i = 0; i < stride; i += 1) {
      const filt = inflated[src + i] ?? 0;
      const a = i >= bpp ? recon[row + i - bpp]! : 0;
      const b = y > 0 ? recon[prev + i]! : 0;
      const c = y > 0 && i >= bpp ? recon[prev + i - bpp]! : 0;
      let value = filt;
      if (filter === 1) {
        value = (filt + a) & 255;
      } else if (filter === 2) {
        value = (filt + b) & 255;
      } else if (filter === 3) {
        value = (filt + Math.floor((a + b) / 2)) & 255;
      } else if (filter === 4) {
        value = (filt + paethPredictor(a, b, c)) & 255;
      }
      recon[row + i] = value;
    }
    src += stride;
  }
  const rgb = new Uint8Array(width * height * 3);
  // A PNG says what is see-through in a channel of its own, or in tRNS: one byte per palette color, or the one gray or RGB color that is.
  const clear = chunks.find((chunk) => chunk.type === "tRNS")?.data;
  const alpha = new Uint8Array(width * height).fill(255);
  let seeThrough = false;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const i = y * width + x;
      if (palette) {
        const bit = x * bitDepth!;
        const byte = recon[y * stride + (bit >> 3)]!;
        const index = (byte >> (8 - bitDepth! - (bit & 7))) & ((1 << bitDepth!) - 1);
        rgb[i * 3] = plte![index * 3] ?? 0;
        rgb[i * 3 + 1] = plte![index * 3 + 1] ?? 0;
        rgb[i * 3 + 2] = plte![index * 3 + 2] ?? 0;
        alpha[i] = clear?.[index] ?? 255;
      } else if (channels <= 2) {
        const gray = recon[i * channels]!;
        rgb[i * 3] = gray;
        rgb[i * 3 + 1] = gray;
        rgb[i * 3 + 2] = gray;
        if (channels === 2) alpha[i] = recon[i * 2 + 1]!;
        else if (clear && clear[1] === gray) alpha[i] = 0;
      } else {
        rgb[i * 3] = recon[i * channels]!;
        rgb[i * 3 + 1] = recon[i * channels + 1]!;
        rgb[i * 3 + 2] = recon[i * channels + 2]!;
        if (channels === 4) alpha[i] = recon[i * 4 + 3]!;
        else if (clear && clear[1] === rgb[i * 3] && clear[3] === rgb[i * 3 + 1] && clear[5] === rgb[i * 3 + 2]) alpha[i] = 0;
      }
      if (alpha[i] !== 255) seeThrough = true;
      if (alpha[i] === 0) rgb.fill(255, i * 3, i * 3 + 3);
    }
  }
  return { width, height, rgb, ...(seeThrough ? { alpha } : {}) };
}

export function imageFromBytes(input: { mimeType: string; bytes: Uint8Array; boundedPng?: true }): {
  width: number;
  height: number;
  bytes: Uint8Array;
  filter: "DCTDecode" | "FlateDecode";
  colorSpace: ImageColorSpace;
  alpha?: Uint8Array;
} | null {
  const mime = input.mimeType.toLowerCase();
  if (mime.includes("jpeg") || mime.includes("jpg")) {
    if (input.bytes[0] !== 0xff || input.bytes[1] !== 0xd8) {
      return null;
    }
    let width = 0;
    let height = 0;
    let components = 3;
    let offset = 2;
    while (offset + 9 < input.bytes.length) {
      if (input.bytes[offset] !== 0xff) {
        break;
      }
      const marker = input.bytes[offset + 1] ?? 0;
      const size = (input.bytes[offset + 2]! << 8) + input.bytes[offset + 3]!;
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        height = (input.bytes[offset + 5]! << 8) + input.bytes[offset + 6]!;
        width = (input.bytes[offset + 7]! << 8) + input.bytes[offset + 8]!;
        components = input.bytes[offset + 9] ?? 3;
        break;
      }
      offset += 2 + size;
    }
    if (width <= 0 || height <= 0) {
      return null;
    }
    // A grayscale scan (one component) read as RGB printed black bands and three small copies (Avon 9).
    const colorSpace: ImageColorSpace = components === 1 ? "DeviceGray" : components === 4 ? "DeviceCMYK" : "DeviceRGB";
    return { width, height, bytes: input.bytes, filter: "DCTDecode", colorSpace };
  }
  const png = decodePngRgb(input.bytes, input.boundedPng);
  if (!png) {
    return null;
  }
  return {
    width: png.width,
    height: png.height,
    bytes: zlibSync(png.rgb),
    filter: "FlateDecode",
    colorSpace: "DeviceRGB",
    ...(png.alpha ? { alpha: zlibSync(png.alpha) } : {}),
  };
}

/**
 * The fonts every page names. F1, F2, F5 and the halo faces print in embedded
 * Liberation Sans, Arial's metric twin, and the narrow face in Liberation Sans
 * Narrow, Arial Narrow's (UI audit 21; it was Liberation Sans squeezed to 82%): the guide sets
 * drawings in Arial, one family per sheet (schneider-guide README, type
 * scale), and its advance widths are Helvetica's, so every word keeps the
 * width it was laid out with (UI audit 3, item 1). Made by Claude 2026-10-04,
 * Isaiah may overrule. Times stays a standard face (WinAnsi, no embedding).
 */
const PAGE_FONTS: readonly (readonly [PdfFont | "H1" | "H2", PaperFont])[] = [
  ["F1", "liberation"],
  ["F2", "liberation-bold"],
  ["ArialNarrow", "liberation-narrow"],
  ["F5", "liberation-italic"],
  ["H1", "liberation"],
  ["H2", "liberation-bold"],
];

const STANDARD_FONTS: readonly (readonly [PdfFont, string])[] = [
  ["F3", "Times-Roman"],
  ["F4", "Times-Bold"],
];

/** The faces F1 to F5 print in, always embedded. */
const PAGE_PAPER_FONTS: readonly PaperFont[] = ["liberation", "liberation-bold", "liberation-italic", "liberation-narrow"];

/** The halo face for an ink face. */
export function haloFontOf(font: "F1" | "F2"): "H1" | "H2" {
  return font === "F2" ? "H2" : "H1";
}

function silentToUnicode(): string {
  const marks = Array.from({ length: 256 }, () => "<200B>").join(" ");
  return [
    "/CIDInit /ProcSet findresource begin",
    "12 dict begin",
    "begincmap",
    "/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def",
    "/CMapName /Plot-Halo-UCS def",
    "/CMapType 2 def",
    "1 begincodespacerange",
    "<00> <FF>",
    "endcodespacerange",
    "1 beginbfrange",
    `<00> <FF> [${marks}]`,
    "endbfrange",
    "endcmap",
    "CMapName currentdict /CMap defineresource pop",
    "end",
    "end",
  ].join("\n");
}

/**
 * The Issue PDF's file: pages, fonts, images, graphics states, cross-reference
 * table and trailer. pdf-lib (MIT) owns the file format now, as it already did
 * for a set with a PDF Underlay; Plot keeps what is drawn. Each page's content
 * stream is `PdfPageBuilder`'s operators, stored exactly as built and not
 * compressed, so what prints is unchanged and `inspectIssuePdf` still reads
 * it. No object streams, for the same reason and for older PDF readers.
 */
/** What the writer adds for a reader: each page's label and bookmark, and the job's Layer names (pdf-layers.ts). */
export type IssueReaderMeta = {
  readonly pages?: readonly IssuePageMeta[];
  readonly layers?: readonly IssueLayerName[];
  /** The file's Title and Author, as a PDF viewer's tab and Properties show them. No dates: the same job writes the same bytes. */
  readonly title?: string;
  readonly author?: string;
  /** Codes that stand for a Sheet, as a Typical's "A6" stands for its detail on "L01": a cell that reads the code opens that Sheet. */
  readonly codes?: ReadonlyMap<string, string>;
  /** What a click on each Note and Hyperlink does, by its Shape's id. */
  readonly marks?: ReadonlyMap<string, PdfMark> | null;
};

export async function writeArchDPdf(pages: readonly PdfPageContent[], meta: IssueReaderMeta = {}): Promise<Uint8Array> {
  if (pages.length === 0) {
    throw new Error("This Project has no Pages to Issue");
  }
  const doc = await PDFDocument.create({ updateMetadata: false });
  // A viewer's tab read the file name's path or "Untitled", and Properties was empty (hand-off walk, 2026-11-09).
  if (meta.title?.trim()) doc.setTitle(meta.title.trim(), { showInWindowTitleBar: true });
  if (meta.author?.trim()) doc.setAuthor(meta.author.trim());
  const context = doc.context;
  const fonts = context.obj({});
  for (const [name, face] of STANDARD_FONTS) {
    fonts.set(PDFName.of(name), context.register(context.obj({ Type: "Font", Subtype: "Type1", BaseFont: face, Encoding: "WinAnsiEncoding" })));
  }
  // The halo faces read every code as U+200B, a zero-width format mark. The white halo is a second
  // text run under the ink; without this, Find in a PDF viewer met every tag and Zone name twice
  // (critique 8). pdf.js drops format marks from its text; Acrobat also skips the run, which is
  // marked an Artifact (`haloTextIn`).
  const silent = context.register(context.stream(ascii(silentToUnicode()), {}));
  const embedded = await embedPaperFonts(context, fonts, pages, silent, PAGE_PAPER_FONTS);
  for (const [name, face] of PAGE_FONTS) {
    const refs = embedded.get(face)!;
    fonts.set(PDFName.of(name), name === "H1" || name === "H2" ? refs.halo : refs.ink);
  }
  const operators = await writeUnicodeText(doc, fonts, pages.map((page) => page.operators), needsUnicodeFont, pdfEscape);
  const marked: { page: PDFPage; layers?: readonly string[] }[] = [];
  for (const [index, content] of pages.entries()) {
    const page = doc.addPage([ARCH_D_WIDTH_PT, ARCH_D_HEIGHT_PT]);
    marked.push({ page, ...(content.layers ? { layers: content.layers } : {}) });
    const resources = context.obj({ Font: fonts });
    if (content.images.length > 0) {
      const xobjects = context.obj({});
      for (const image of content.images) {
        const size = { Type: "XObject", Subtype: "Image", Width: image.width, Height: image.height, BitsPerComponent: 8, ...(image.smooth ? { Interpolate: true } : {}) };
        const mask = image.alpha ? context.register(context.stream(image.alpha, { ...size, ColorSpace: "DeviceGray", Filter: "FlateDecode" })) : null;
        const dict = {
          ...size,
          ColorSpace: image.colorSpace ?? "DeviceRGB",
          ...(image.decode ? { Decode: image.decode.map((value) => Number(n(value))) } : {}),
          Filter: image.filter,
          ...(mask ? { SMask: mask } : {}),
        };
        xobjects.set(PDFName.of(image.name), context.register(context.stream(image.bytes, dict)));
      }
      resources.set(PDFName.of("XObject"), xobjects);
    }
    if (content.alphas && content.alphas.size > 0) {
      const states = context.obj({});
      // GA names set the fill alpha (ca), SA names the stroke alpha (CA), LF both (a faded Layer), BM names a blend mode.
      for (const [name, alpha] of content.alphas) states.set(PDFName.of(name), context.obj(name.startsWith("BM") ? { Type: "ExtGState", BM: name.slice(2).replace(/A\d+$/, ""), ca: Number(n(alpha)) } : name.startsWith("SA") ? { Type: "ExtGState", CA: Number(n(alpha)) } : name.startsWith("LF") ? { Type: "ExtGState", CA: Number(n(alpha)), ca: Number(n(alpha)) } : { Type: "ExtGState", ca: Number(n(alpha)) }));
      resources.set(PDFName.of("ExtGState"), states);
    }
    page.node.set(PDFName.of("Resources"), resources);
    page.node.set(PDFName.of("Contents"), context.register(context.stream(ascii(operators[index]!), {})));
  }
  writeOptionalContent(doc, marked, meta.layers ?? []);
  if (meta.pages) writeSheetNavigation(doc, meta.pages);
  // Text that names another Sheet opens it (pdf-links.ts). Nothing is drawn.
  if (meta.pages) writeSheetLinks(doc, operators, meta.pages.map((page) => page.label), meta.codes);
  if (meta.marks) writeMarkAnnots(doc, operators, meta.marks);
  return doc.save({ useObjectStreams: false, addDefaultPage: false });
}

export type IssuePdfInspection = {
  readonly pageCount: number;
  readonly mediaBoxes: readonly { readonly widthIn: number; readonly heightIn: number }[];
  readonly text: readonly string[];
  readonly hasImage: readonly boolean[];
};

function latin1(bytes: Uint8Array): string {
  return Array.from(bytes, (value) => String.fromCharCode(value)).join("");
}

function pdfObjects(text: string): Map<number, string> {
  const objects = new Map<number, string>();
  const re = /(\d+)\s+0\s+obj\n([\s\S]*?)\nendobj\n/g;
  for (const match of text.matchAll(re)) {
    objects.set(Number(match[1]), match[2] ?? "");
  }
  return objects;
}

function tjStrings(source: string): string[] {
  const strings: string[] = [];
  const tj = /\/Span << \/ActualText <([\dA-F]+)> >> BDC[\s\S]*?\bEMC|\((?:\\.|[^\\)])*\)\s*Tj/g;
  for (const match of source.matchAll(tj)) {
    if (match[1]) {
      strings.push(PDFHexString.of(match[1]).decodeText());
      continue;
    }
    const raw = match[0].slice(1, match[0].lastIndexOf(")"));
    strings.push(raw.replaceAll("\\(", "(").replaceAll("\\)", ")").replaceAll("\\\\", "\\"));
  }
  return strings;
}

function refId(source: string, key: string): number | null {
  const match = new RegExp(`/${key}\\s+(\\d+)\\s+0\\s+R`).exec(source);
  return match ? Number(match[1]) : null;
}

export function inspectIssuePdf(bytes: Uint8Array): IssuePdfInspection {
  const text = latin1(bytes);
  if (!text.startsWith("%PDF-")) {
    throw new Error("Issued file is not a PDF");
  }
  const objects = pdfObjects(text);
  const pagesObj = [...objects.values()].find((body) => /\/Type\s*\/Pages\b/.test(body) && /\/Kids\s*\[/.test(body));
  const kidIds = [...(pagesObj ?? "").matchAll(/(\d+)\s+0\s+R/g)].map((match) => Number(match[1]));
  const pageBodies = kidIds
    .map((id) => objects.get(id) ?? "")
    .filter((body) => /\/Type\s*\/Page\b/.test(body));
  const mediaBoxes = pageBodies.map((body) => {
    const match = /\/MediaBox\s*\[\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\]/.exec(body);
    if (!match) {
      return { widthIn: 0, heightIn: 0 };
    }
    return {
      widthIn: (Number(match[3]) - Number(match[1])) / PT_PER_IN,
      heightIn: (Number(match[4]) - Number(match[2])) / PT_PER_IN,
    };
  });
  const extracted = pageBodies.map((body) => {
    const contentId = refId(body, "Contents");
    // An issued set's page commands are packed (pdf-pack.ts): read them unpacked.
    const content = contentId ? unpackedObjectText(objects.get(contentId) ?? "") : body;
    return tjStrings(content).join(" ");
  });
  const hasImage = pageBodies.map((body) => /\/Im\d+\s+\d+\s+0\s+R/.test(body) || /\/XObject\b/.test(body));
  const pageCountMatch = /\/Count\s+(\d+)/.exec(pagesObj ?? "");
  return {
    pageCount: pageCountMatch ? Number(pageCountMatch[1]) : pageBodies.length,
    mediaBoxes,
    text: extracted,
    hasImage,
  };
}

/** A text matrix turned by a page angle: y runs down on the page and up in PDF, so the turn flips sign. */
function turnedTextMatrix(angleDeg: number, x: number, y: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return `${n(c)} ${n(-s)} ${n(s)} ${n(c)} ${n(x)} ${n(y)} Tm`;
}
