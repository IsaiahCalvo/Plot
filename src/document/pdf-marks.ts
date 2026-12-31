import { shownPageBox } from "./pdf-page-box.ts";
import { giveFormPictures } from "./pdf-form-pictures.ts";
import { layerOffTest } from "./pdf-layer-off.ts";
import { markPicture } from "./pdf-mark-picture.ts";
import { turnPdfLayersOff } from "./pdf-plan-layers.ts";
import { loadBroughtPdf } from "./pdf-unlock.ts";
import {
  decodePDFRawStream,
  layoutMultilineText,
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFHexString,
  PDFName,
  PDFNumber,
  PDFObjectCopier,
  PDFRawStream,
  PDFRef,
  PDFStream,
  PDFString,
  StandardFonts,
  TextAlignment,
  type PDFFont,
} from "pdf-lib";

/**
 * Customer marks (KAL-671, Lopatcong MS blind test): the dots, clouds and words someone drew on the plan's PDF in
 * a viewer. They are PDF annotations, not page content, and Plot draws the page content only (pdf.js with
 * annotations off on the desk, pdf-lib's embedded page in print), so the customer's whole scope went missing.
 *
 * Each mark usually carries its own picture, an appearance stream, which is what every viewer shows. Standard
 * /FreeText marks (ISO 32000-1, 12.5.6.6 — including Walkthru text exports) may omit /AP and rely on /Contents,
 * /DA, /DS, /C, /Border and /Q instead; when /AP is absent we synthesize a Form XObject from those fields. Here
 * those pictures are gathered into one form the size of the page, each set on its /Rect as the PDF rules say
 * (ISO 32000-1, 12.5.5). Print draws that form over the plan; the desk draws a one-page PDF holding only that
 * form. Marks with /AP are copied untouched, so they look as they do in Acrobat or Bluebeam.
 */

export type PdfMarksBox = { readonly left: number; readonly bottom: number; readonly right: number; readonly top: number };

/** Not marks: a link is a click target and a pop-up is a comment's window, neither is drawn on the page. */
const NOT_DRAWN = new Set(["/Link", "/Popup"]);
const HIDDEN = 2;
const NO_ROTATE = 16;
const NO_VIEW = 32;

const numbers = (array: PDFArray | undefined): number[] => (array ? array.asArray().map((item) => (item instanceof PDFNumber ? item.asNumber() : Number.NaN)) : []);

const textOf = (value: unknown): string => (value instanceof PDFString || value instanceof PDFHexString ? value.decodeText() : "");

/** The stream a viewer draws for this mark: /AP /N, or the state /AS names when /N holds several. */
function appearanceOf(annotation: PDFDict): PDFStream | null {
  const ap = annotation.lookupMaybe(PDFName.of("AP"), PDFDict);
  const normal = ap?.lookup(PDFName.of("N"));
  if (normal instanceof PDFStream) {
    if (normal instanceof PDFRawStream && normal.contents.length === 0) return null;
    return normal;
  }
  if (normal instanceof PDFDict) {
    const state = annotation.lookupMaybe(PDFName.of("AS"), PDFName);
    const picked = state ? normal.lookup(state) : undefined;
    if (picked instanceof PDFStream) {
      if (picked instanceof PDFRawStream && picked.contents.length === 0) return null;
      return picked;
    }
    return null;
  }
  return null;
}

type FreeTextSpec = {
  readonly kind: "freetext";
  readonly rect: readonly [number, number, number, number];
  readonly text: string;
  readonly da: string;
  readonly ds: string;
  readonly fill: readonly number[] | null;
  readonly borderWidth: number;
  readonly borderDash: readonly number[];
  readonly quadding: number;
  readonly rd: readonly [number, number, number, number] | null;
  readonly rotation: 0 | 90 | 180 | 270;
  readonly alpha: number;
};

type Drawn =
  | { readonly kind: "stream"; readonly stream: PDFStream; readonly place: readonly number[]; readonly alpha: number }
  | FreeTextSpec;

function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  const mod = ((Math.round(angle) % 360) + 360) % 360;
  if (mod === 90 || mod === 180 || mod === 270) return mod;
  return 0;
}

function readFreeText(annotation: PDFDict, rect: readonly number[], flags: number, pageRotation: 0 | 90 | 180 | 270): FreeTextSpec | null {
  const rx0 = Math.min(rect[0]!, rect[2]!);
  const ry0 = Math.min(rect[1]!, rect[3]!);
  const rx1 = Math.max(rect[0]!, rect[2]!);
  const ry1 = Math.max(rect[1]!, rect[3]!);
  if (!(rx1 > rx0) || !(ry1 > ry0)) return null;
  const text = textOf(annotation.lookup(PDFName.of("Contents"))).replace(/\r\n?/g, "\n");
  const da = textOf(annotation.lookup(PDFName.of("DA")));
  const ds = textOf(annotation.lookup(PDFName.of("DS")));
  const rawFill = numbers(annotation.lookupMaybe(PDFName.of("C"), PDFArray));
  const fill = (rawFill.length === 1 || rawFill.length === 3 || rawFill.length === 4) && rawFill.every(Number.isFinite) ? rawFill : null;
  let borderWidth = 0;
  let borderDash: number[] = [];
  const bs = annotation.lookupMaybe(PDFName.of("BS"), PDFDict);
  if (bs) {
    const w = bs.lookupMaybe(PDFName.of("W"), PDFNumber)?.asNumber();
    borderWidth = w !== undefined && Number.isFinite(w) ? Math.max(0, w) : 1;
    const style = bs.lookupMaybe(PDFName.of("S"), PDFName)?.asString();
    if (style === "/D") {
      const dash = numbers(bs.lookupMaybe(PDFName.of("D"), PDFArray));
      if (dash.length > 0 && dash.every((n) => Number.isFinite(n) && n >= 0)) borderDash = dash;
    }
  } else {
    const border = numbers(annotation.lookupMaybe(PDFName.of("Border"), PDFArray));
    if (border.length >= 3 && Number.isFinite(border[2])) borderWidth = Math.max(0, border[2]!);
  }
  if (text.trim().length === 0 && !fill && borderWidth <= 0) return null;
  const quadding = annotation.lookupMaybe(PDFName.of("Q"), PDFNumber)?.asNumber() ?? 0;
  const rawRd = numbers(annotation.lookupMaybe(PDFName.of("RD"), PDFArray));
  const rd: readonly [number, number, number, number] | null =
    rawRd.length >= 4 && rawRd.slice(0, 4).every((n) => Number.isFinite(n) && n >= 0) ? [rawRd[0]!, rawRd[1]!, rawRd[2]!, rawRd[3]!] : null;
  const alpha = annotation.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? 1;
  return {
    kind: "freetext",
    rect: [rx0, ry0, rx1, ry1],
    text,
    da,
    ds,
    fill,
    borderWidth,
    borderDash,
    quadding,
    rd,
    rotation: (flags & NO_ROTATE) !== 0 ? 0 : pageRotation,
    alpha: alpha >= 0 && alpha < 1 ? alpha : 1,
  };
}

/** Each mark a viewer shows on this page, with the matrix that sets its picture on its /Rect. */
function drawnMarks(doc: PDFDocument, pageIndex: number): Drawn[] {
  const page = doc.getPage(pageIndex);
  const annots = page.node.Annots();
  if (!annots) return [];
  const pageRotation = normalizeRotation(page.getRotation().angle);
  const layerOff = layerOffTest(doc);
  const out: Drawn[] = [];
  for (let i = 0; i < annots.size(); i += 1) {
    const annotation = annots.lookupMaybe(i, PDFDict);
    if (!annotation) continue;
    const subtype = annotation.lookupMaybe(PDFName.of("Subtype"), PDFName)?.asString() ?? "";
    const flags = annotation.lookupMaybe(PDFName.of("F"), PDFNumber)?.asNumber() ?? 0;
    if (NOT_DRAWN.has(subtype) || (flags & HIDDEN) !== 0 || (flags & NO_VIEW) !== 0) continue;
    if (layerOff(annotation.get(PDFName.of("OC")))) continue;
    const rect = numbers(annotation.lookupMaybe(PDFName.of("Rect"), PDFArray));
    if (rect.length < 4 || !rect.every(Number.isFinite)) continue;
    const stream = appearanceOf(annotation);
    if (!stream) {
      if (subtype === "/FreeText") {
        const freeText = readFreeText(annotation, rect, flags, pageRotation);
        if (freeText) out.push(freeText);
        continue;
      }
      const picture = markPicture(doc.context, annotation, subtype);
      const alpha = annotation.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? 1;
      if (picture) out.push({ kind: "stream", stream: picture, place: [1, 0, 0, 1, 0, 0], alpha: alpha >= 0 && alpha < 1 ? alpha : 1 });
      continue;
    }
    const bbox = numbers(stream.dict.lookupMaybe(PDFName.of("BBox"), PDFArray));
    if (bbox.length < 4 || !bbox.every(Number.isFinite)) continue;
    const m = numbers(stream.dict.lookupMaybe(PDFName.of("Matrix"), PDFArray));
    const [a, b, c, d, e, f] = m.length === 6 && m.every(Number.isFinite) ? (m as [number, number, number, number, number, number]) : [1, 0, 0, 1, 0, 0];
    // The appearance box under its own matrix, then its bounds: that box lands on the /Rect.
    const corners = [[bbox[0]!, bbox[1]!], [bbox[2]!, bbox[1]!], [bbox[2]!, bbox[3]!], [bbox[0]!, bbox[3]!]].map(([x, y]) => [a * x! + c * y! + e, b * x! + d * y! + f]);
    const tx0 = Math.min(...corners.map((p) => p[0]!));
    const ty0 = Math.min(...corners.map((p) => p[1]!));
    const tw = Math.max(...corners.map((p) => p[0]!)) - tx0;
    const th = Math.max(...corners.map((p) => p[1]!)) - ty0;
    const rx0 = Math.min(rect[0]!, rect[2]!);
    const ry0 = Math.min(rect[1]!, rect[3]!);
    const sx = tw > 0 ? Math.abs(rect[2]! - rect[0]!) / tw : 1;
    const sy = th > 0 ? Math.abs(rect[3]! - rect[1]!) / th : 1;
    const alpha = annotation.lookupMaybe(PDFName.of("CA"), PDFNumber)?.asNumber() ?? 1;
    out.push({ kind: "stream", stream, place: [sx, 0, 0, sy, rx0 - tx0 * sx, ry0 - ty0 * sy], alpha: alpha >= 0 && alpha < 1 ? alpha : 1 });
  }
  return out;
}

/**
 * A dot made with a pen is a line that ends where it starts, with a round cap ("x y m x y l S"). Acrobat and
 * Bluebeam draw the cap; a browser canvas, which pdf.js draws on, drops a line with no length, so the dot went
 * missing on the desk and in `page render`. The end moves a hundredth of a point, far less than a pixel.
 */
const DOT = /(-?[\d.]+)\s+(-?[\d.]+)\s+m\s+\1\s+\2\s+l\b/g;

/** The mark's picture copied into `out`, its pen dots given a length. Copied as it is on any doubt. */
function copyPicture(out: PDFDocument, copier: PDFObjectCopier, stream: PDFStream): PDFRef {
  const copied = copier.copy(stream);
  try {
    if (copied instanceof PDFRawStream) {
      const was = Array.from(decodePDFRawStream(copied).decode(), (byte) => String.fromCharCode(byte)).join("");
      const next = was.replace(DOT, (_all, x: string, y: string) => `${x} ${y} m ${(Number(x) + 0.01).toFixed(4)} ${y} l`);
      if (next !== was) {
        const made = out.context.flateStream(Uint8Array.from(next, (ch) => ch.charCodeAt(0)));
        for (const [key, value] of copied.dict.entries()) {
          if (!["/Length", "/Filter", "/DecodeParms"].includes(key.asString())) made.dict.set(key, value);
        }
        return out.context.register(made);
      }
    }
  } catch {
    // Left as the file has it.
  }
  return out.context.register(copied);
}

/** How many marks a viewer shows on this page (0-based). */
export function countPdfMarks(doc: PDFDocument, pageIndex: number): number {
  try {
    return drawnMarks(doc, pageIndex).length;
  } catch {
    return 0;
  }
}

const fine = (value: number): string => {
  const text = value.toFixed(6).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
};

const UNICODE_ASCII: Readonly<Record<string, string>> = {
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u2013": "-",
  "\u2014": "-",
  "\u2026": "...",
  "\u00A0": " ",
};

function colorOp(values: readonly number[], stroke: boolean): string {
  const n = values.map((v) => fine(Math.min(1, Math.max(0, v))));
  if (n.length === 1) return `${n[0]} ${stroke ? "G" : "g"}`;
  if (n.length === 4) return `${n.join(" ")} ${stroke ? "K" : "k"}`;
  return `${n.slice(0, 3).join(" ")} ${stroke ? "RG" : "rg"}`;
}

function parseFreeTextStyle(da: string, ds: string, fallbackSize: number): {
  readonly font: StandardFonts;
  readonly fontSize: number;
  readonly textColor: string;
  readonly strokeColor: string;
  readonly underline: boolean;
  readonly strike: boolean;
  /** Where the words sit up and down in the box: 0 the top, 0.5 the middle, 1 the bottom. */
  readonly drop: number;
} {
  const tfMatch = da.match(/\/([^\s/]+)\s+([\d.]+)\s+Tf/);
  const alias = tfMatch?.[1] ?? "";
  const daSize = tfMatch ? Number(tfMatch[2]) : Number.NaN;
  const dsSizeMatch = ds.match(/([\d.]+)\s*pt\b/i);
  const dsSize = dsSizeMatch ? Number(dsSizeMatch[1]) : Number.NaN;
  const fontSize = Number.isFinite(daSize) && daSize > 0 ? daSize : Number.isFinite(dsSize) && dsSize > 0 ? dsSize : fallbackSize;

  const lower = `${alias} ${ds}`.toLowerCase();
  const bold = /\b(bold|hebo|hebi|tibo|tibi|cobo|cobi)\b|bold/i.test(alias) || /\bbold\b/i.test(ds);
  const italic = /\b(italic|oblique|heob|hebi|tiit|tibi|coob|cobi)\b|italic|oblique/i.test(alias) || /\b(italic|oblique)\b/i.test(ds);
  const isCourier = /^co(ur|bo|ob|bi)|courier/i.test(alias) || /courier/i.test(lower);
  const isTimes = /^ti(mes|ro|bo|it|bi)|times/i.test(alias) || /times/i.test(lower);
  const family = isCourier
    ? [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique]
    : isTimes
      ? [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic]
      : [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique];
  const font = family[(bold ? 1 : 0) + (italic ? 2 : 0)]!;

  const rgbFill = da.match(/(?:^|\s)([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+rg(?=\s|$)/);
  const grayFill = da.match(/(?:^|\s)([\d.]+)\s+g(?=\s|$)/);
  const cmykFill = da.match(/(?:^|\s)([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+k(?=\s|$)/);
  const dsHex = ds.match(/color\s*:\s*#([0-9a-f]{6})\b/i);
  let textColor = "0 0 0 rg";
  if (rgbFill) textColor = colorOp([Number(rgbFill[1]), Number(rgbFill[2]), Number(rgbFill[3])], false);
  else if (grayFill) textColor = colorOp([Number(grayFill[1])], false);
  else if (cmykFill) textColor = colorOp([Number(cmykFill[1]), Number(cmykFill[2]), Number(cmykFill[3]), Number(cmykFill[4])], false);
  else if (dsHex) {
    const hex = dsHex[1]!;
    textColor = colorOp([parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255], false);
  }

  const rgbStroke = da.match(/(?:^|\s)([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+RG(?=\s|$)/);
  const grayStroke = da.match(/(?:^|\s)([\d.]+)\s+G(?=\s|$)/);
  const cmykStroke = da.match(/(?:^|\s)([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+K(?=\s|$)/);
  let strokeColor = textColor.replace(/\s([rgk]+)$/, (_, op: string) => ` ${op.toUpperCase()}`);
  if (rgbStroke) strokeColor = colorOp([Number(rgbStroke[1]), Number(rgbStroke[2]), Number(rgbStroke[3])], true);
  else if (grayStroke) strokeColor = colorOp([Number(grayStroke[1])], true);
  else if (cmykStroke) strokeColor = colorOp([Number(cmykStroke[1]), Number(cmykStroke[2]), Number(cmykStroke[3]), Number(cmykStroke[4])], true);

  return {
    font,
    fontSize,
    textColor,
    strokeColor,
    underline: /text-decoration\s*:[^;]*underline/i.test(ds),
    strike: /text-decoration\s*:[^;]*line-through/i.test(ds),
    drop: /(?:vertical-align|text-valign)\s*:\s*middle/i.test(ds) ? 0.5 : /(?:vertical-align|text-valign)\s*:\s*bottom/i.test(ds) ? 1 : 0,
  };
}

function sanitizeForFont(text: string, font: PDFFont): string {
  const supported = new Set(font.getCharacterSet());
  let out = "";
  for (const ch of text) {
    if (ch === "\n" || ch === "\t") {
      out += ch === "\t" ? " " : "\n";
      continue;
    }
    const code = ch.codePointAt(0);
    if (code !== undefined && supported.has(code)) {
      out += ch;
      continue;
    }
    const mapped = UNICODE_ASCII[ch];
    if (mapped) {
      out += mapped;
      continue;
    }
    out += "?";
  }
  return out;
}

/** Synthesize a Form XObject in `out` for a /FreeText annotation that omits /AP. */
function buildFreeTextForm(out: PDFDocument, spec: FreeTextSpec, fontCache: Map<StandardFonts, PDFFont>): { readonly ref: PDFRef; readonly place: readonly number[] } {
  const [rx0, ry0, rx1, ry1] = spec.rect;
  const rw = rx1 - rx0;
  const rh = ry1 - ry0;
  const dispW = spec.rotation === 90 || spec.rotation === 270 ? rh : rw;
  const dispH = spec.rotation === 90 || spec.rotation === 270 ? rw : rh;
  const boxMatrix: readonly number[] =
    spec.rotation === 90
      ? [0, 1, -1, 0, rw, 0]
      : spec.rotation === 180
        ? [-1, 0, 0, -1, rw, rh]
        : spec.rotation === 270
          ? [0, -1, 1, 0, 0, rh]
          : [1, 0, 0, 1, 0, 0];

  const insetL = spec.rd && spec.rd[0] + spec.rd[2] < dispW ? spec.rd[0] : 0;
  const insetB = spec.rd && spec.rd[1] + spec.rd[3] < dispH ? spec.rd[1] : 0;
  const insetR = spec.rd && spec.rd[0] + spec.rd[2] < dispW ? spec.rd[2] : 0;
  const insetT = spec.rd && spec.rd[1] + spec.rd[3] < dispH ? spec.rd[3] : 0;
  const bx = insetL;
  const by = insetB;
  const bw = dispW - insetL - insetR;
  const bh = dispH - insetB - insetT;

  const style = parseFreeTextStyle(spec.da, spec.ds, Math.min(12, Math.max(6, bh * 0.65)));
  let font = fontCache.get(style.font);
  if (!font) {
    font = out.embedStandardFont(style.font);
    fontCache.set(style.font, font);
  }

  const commands: string[] = [`q ${boxMatrix.map(fine).join(" ")} cm`];
  if (spec.fill) {
    commands.push(`${colorOp(spec.fill, false)} ${fine(bx)} ${fine(by)} ${fine(bw)} ${fine(bh)} re f`);
  }
  if (spec.borderWidth > 0) {
    const half = spec.borderWidth / 2;
    const dash = spec.borderDash.length > 0 ? `[${spec.borderDash.map(fine).join(" ")}] 0 d` : "[] 0 d";
    commands.push(
      `${fine(spec.borderWidth)} w 1 J 1 j ${dash} ${style.strokeColor} ${fine(bx + half)} ${fine(by + half)} ${fine(Math.max(0, bw - spec.borderWidth))} ${fine(Math.max(0, bh - spec.borderWidth))} re S`,
    );
  }
  if (spec.text.trim().length > 0) {
    const pad = Math.min(Math.max(2, spec.borderWidth + 1), bw / 4, bh / 4);
    const alignment = spec.quadding === 1 ? TextAlignment.Center : spec.quadding === 2 ? TextAlignment.Right : TextAlignment.Left;
    const safe = sanitizeForFont(spec.text, font);
    const layout = layoutMultilineText(safe, {
      font,
      fontSize: style.fontSize,
      alignment,
      bounds: { x: bx + pad, y: by + pad, width: Math.max(1, bw - 2 * pad), height: Math.max(1, bh - 2 * pad) },
    });
    const ascent = font.heightAtSize(style.fontSize, { descender: false });
    const firstY = layout.lines[0]?.y;
    const lastY = layout.lines[layout.lines.length - 1]?.y;
    const lift =
      firstY !== undefined && lastY !== undefined && lastY < by + pad
        ? Math.max(0, Math.min(by + bh - pad - ascent - firstY, by + pad - lastY))
        : 0;
    // The bottom keeps the gap under its last line that the top has over its first.
    const descent = font.heightAtSize(style.fontSize) - ascent;
    const spare = firstY === undefined || lastY === undefined ? 0 : Math.max(0, lastY - descent - (by + pad) - (by + bh - pad - ascent - firstY));
    commands.push(style.textColor);
    for (const line of layout.lines) {
      const y = line.y + lift - spare * style.drop;
      commands.push(`BT /F0 ${fine(style.fontSize)} Tf 1 0 0 1 ${fine(line.x)} ${fine(y)} Tm ${line.encoded.toString()} Tj ET`);
      if (style.underline || style.strike) {
        commands.push(`${fine(style.fontSize / 16)} w ${style.textColor.replace(/\s([rgk]+)$/, (_, op: string) => ` ${op.toUpperCase()}`)}`);
        if (style.underline) {
          const uy = y - style.fontSize * 0.1;
          commands.push(`${fine(line.x)} ${fine(uy)} m ${fine(line.x + line.width)} ${fine(uy)} l S`);
        }
        if (style.strike) {
          const sy = y + style.fontSize * 0.3;
          commands.push(`${fine(line.x)} ${fine(sy)} m ${fine(line.x + line.width)} ${fine(sy)} l S`);
        }
      }
    }
  }
  commands.push("Q");

  // Borderless, unfilled text keeps a tiny BBox margin so slight browser-vs-Helvetica width differences never clip glyphs.
  const framed = spec.fill !== null || spec.borderWidth > 0;
  const bbox = framed ? [0, 0, rw, rh] : [-2, -2, rw + 4, rh + 2];
  const form = out.context.flateStream(commands.join("\n"), {
    Type: "XObject",
    Subtype: "Form",
    FormType: 1,
    BBox: bbox,
    Matrix: [1, 0, 0, 1, 0, 0],
    Resources: { Font: { F0: font.ref } },
  });
  return { ref: out.context.register(form), place: [1, 0, 0, 1, rx0, ry0] };
}

/**
 * The page's marks as one form in `out`, in the page's own space with `box` at the origin: the same space the
 * embedded plan page has (print-underlay-pdf.ts), so one matrix places both. Null when the page has none.
 */
export function embedPdfMarks(out: PDFDocument, source: PDFDocument, pageIndex: number, box: PdfMarksBox): PDFRef | null {
  const marks = drawnMarks(source, pageIndex);
  if (marks.length === 0) return null;
  const copier = PDFObjectCopier.for(source.context, out.context);
  const fontCache = new Map<StandardFonts, PDFFont>();
  const xobjects = out.context.obj({}) as PDFDict;
  const states = out.context.obj({}) as PDFDict;
  const lines: string[] = [];
  marks.forEach((mark, i) => {
    let ref: PDFRef;
    let place: readonly number[];
    if (mark.kind === "stream") {
      ref = copyPicture(out, copier, mark.stream);
      place = mark.place;
    } else {
      const built = buildFreeTextForm(out, mark, fontCache);
      ref = built.ref;
      place = built.place;
    }
    xobjects.set(PDFName.of(`M${i}`), ref);
    if (mark.alpha < 1) states.set(PDFName.of(`A${i}`), out.context.obj({ Type: "ExtGState", CA: mark.alpha, ca: mark.alpha }));
    lines.push(`q ${mark.alpha < 1 ? `/A${i} gs ` : ""}${place.map(fine).join(" ")} cm /M${i} Do Q`);
  });
  const form = out.context.flateStream(lines.join("\n"), {
    Type: "XObject",
    Subtype: "Form",
    FormType: 1,
    BBox: [box.left, box.bottom, box.right, box.top],
    Matrix: [1, 0, 0, 1, -box.left, -box.bottom],
    Resources: { XObject: xobjects, ExtGState: states },
  });
  return out.context.register(form);
}

/**
 * A one-page PDF that holds only the page's marks, the same size and turn as the page, for the desk to draw
 * over the plan with pdf.js on a clear canvas. `layersOff` names the plan layers switched off in Plot.
 * Null when the page has no marks or the file will not load.
 */
export async function pdfMarksOnly(bytes: Uint8Array, pageNumber: number, layersOff: readonly string[] = []): Promise<Uint8Array | null> {
  try {
    const source = await loadBroughtPdf(bytes);
    const pageIndex = Math.min(Math.max(1, Math.round(pageNumber || 1)), source.getPageCount()) - 1;
    turnPdfLayersOff(source, layersOff);
    await giveFormPictures(source, pageIndex);
    const from = source.getPage(pageIndex);
    const box = shownPageBox(from);
    const out = await PDFDocument.create({ updateMetadata: false });
    const form = embedPdfMarks(out, source, pageIndex, box);
    if (!form) return null;
    const page = out.addPage([box.width, box.height]);
    page.setRotation(from.getRotation());
    page.node.set(PDFName.of("Resources"), out.context.obj({ XObject: { MK: form } }));
    page.node.set(PDFName.of("Contents"), out.context.register(out.context.flateStream("/MK Do")));
    return await out.save({ useObjectStreams: false });
  } catch {
    return null;
  }
}
