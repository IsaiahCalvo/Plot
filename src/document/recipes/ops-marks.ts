import type { Cubic } from "../ink.ts";
import { ARCH_D_HEIGHT_PT, PT_PER_IN, type PdfPageContent } from "../pdf-write.ts";
import { PAPER_FONTS, OHM_CODE } from "../paper-fonts/index.ts";
import { boldWidthIn, regularWidthIn } from "../print-text.ts";
import { textWidth } from "../typical-gen/geometry.ts";
import type { TextFace, TextFamily } from "../shapes.ts";
import { encodeUnderlayBytes } from "../underlay.ts";
import { num, readPdfOps, type PdfOperand } from "./pdf-ops-read.ts";
import type { PageMark } from "./page-marks.ts";

/**
 * A page's marks read from the operators its PDF prints (slice 13 leftovers):
 * the Patching Schedule, the cover, the Legend and the Drawing List draw
 * straight to the PDF, so Detach and Compare read that drawing back. Lines,
 * boxes, curves and fills keep their ink, width and dash; words keep their
 * face, size, ink and turn. Halos (a white outline under words) and the
 * page's white ground are left out: they print nothing on white paper.
 */

type M = readonly [number, number, number, number, number, number];
const ID: M = [1, 0, 0, 1, 0, 0];
/** a × b, PDF's row-vector order: a applies first. */
const mul = (a: M, b: M): M => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const apply = (m: M, x: number, y: number) => ({ x: x * m[0] + y * m[2] + m[4], y: x * m[1] + y * m[3] + m[5] });

type State = { ctm: M; stroke: string; fill: string; widthPt: number; dash: number[]; font: string; size: number; tz: number; tr: number };
type Pt = { xIn: number; yIn: number };
type Sub = { start: Pt; segs: { c1?: Pt; c2?: Pt; to: Pt }[]; closed: boolean; rect?: { x: number; y: number; w: number; h: number } };

const hex = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, "0");
const rgbOf = (r: number, g: number, b: number) => `#${hex(r)}${hex(g)}${hex(b)}`;

/** What a font resource prints in: the app's print faces, an embedded paper face, or nothing (a halo). */
function faceOf(font: string): { face: TextFace; family?: TextFamily; italic?: true; width: (text: string, sizePt: number) => number } | null {
  if (font === "H1" || font === "H2" || font.startsWith("PH")) return null;
  const paper = /^PF(\d+)$/.exec(font);
  if (paper) {
    const name = PAPER_FONTS[Number(paper[1])] ?? "liberation";
    const family: TextFamily = name.startsWith("carlito") ? "calibri" : name.startsWith("dejavu") ? "verdana" : "arial";
    const bold = name.includes("bold");
    const italic = name.includes("italic");
    return { face: bold ? "bold" : "regular", family, ...(italic ? { italic: true as const } : {}), width: (text, sizePt) => textWidth(text, sizePt, { font: family, bold, italic }) };
  }
  if (font === "F2" || font === "F4") return { face: "bold", width: boldWidthIn };
  if (font === "ArialNarrow") return { face: "narrow", width: (text, sizePt) => regularWidthIn(text, sizePt) * 0.82 };
  if (font === "F5") return { face: "regular", italic: true, width: regularWidthIn };
  return { face: "regular", width: regularWidthIn };
}

const WIN: Record<number, string> = { 0x80: "€", 0x82: "‚", 0x84: "„", 0x85: "…", 0x91: "‘", 0x92: "’", 0x93: "“", 0x94: "”", 0x95: "•", 0x96: "–", 0x97: "—", 0x99: "™" };
/** A face that prints the ohm sign at OHM_CODE: an embedded paper face, or a page face cut from Liberation Sans (pdf-write.ts). */
const ohmFace = (font: string) => font.startsWith("PF") || font === "F1" || font === "F2" || font === "F5" || font === "ArialNarrow";
function decode(bytes: readonly number[], paper: boolean): string {
  return bytes.map((b) => (paper && b === OHM_CODE ? "Ω" : WIN[b] ?? String.fromCharCode(b))).join("");
}

function stringsOf(op: string, args: readonly PdfOperand[]): string[] {
  const arg = op === "TJ" ? args[0] : args[args.length - 1];
  const parts = Array.isArray(arg) ? arg : [arg];
  return parts.flatMap((part) => (part && typeof part === "object" && "bytes" in part ? [part] : [])).map((part) => String.fromCharCode(...part.bytes));
}

/** The marks a page's operators draw, in Viewport inches (`view` is the Viewport's page box). */
export function marksFromOps(content: PdfPageContent, view: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): PageMark[] {
  const out: PageMark[] = [];
  const toIn = (x: number, y: number): Pt => ({ xIn: x / PT_PER_IN - view.x, yIn: (ARCH_D_HEIGHT_PT - y) / PT_PER_IN - view.y });
  let st: State = { ctm: ID, stroke: "#000000", fill: "#000000", widthPt: 1, dash: [], font: "F1", size: 12, tz: 100, tr: 0 };
  const saved: State[] = [];
  let subs: Sub[] = [];
  let cur: Sub | null = null;
  let tm: M = ID;
  let tlm: M = ID;
  // Marked content: an Artifact (a halo) prints nothing to keep; a PlotItem (the logo, a Legend symbol) is one item.
  const hidden: string[] = [];
  let groups = 0;
  const itemNow = () => [...hidden].reverse().find((name) => name.startsWith("item:")) ?? "";
  const at = (x: number, y: number): Pt => {
    const p = apply(st.ctm, x, y);
    return toIn(p.x, p.y);
  };
  const scale = () => Math.sqrt(Math.abs(st.ctm[0] * st.ctm[3] - st.ctm[1] * st.ctm[2])) || 1;
  const paint = (stroke: boolean, fill: boolean, close: boolean) => {
    if (close) for (const sub of subs) sub.closed = true;
    if (!hidden.includes("Artifact")) for (const sub of subs) {
      const mark = subMark(sub, stroke, fill);
      if (mark) out.push(mark);
    }
    subs = [];
    cur = null;
  };
  const subMark = (sub: Sub, stroke: boolean, fill: boolean): PageMark | null => {
    const s = scale();
    const paintOf = { wPt: stroke ? st.widthPt * s : 0, ...(stroke && st.dash.length ? { dash: st.dash.map((d) => (d * s) / PT_PER_IN) } : {}), ...(fill && sub.closed ? { fill: st.fill } : {}) };
    const base = { color: stroke ? st.stroke : st.fill, item: itemNow() };
    if (!stroke && !(fill && sub.closed)) return null;
    if (sub.rect) {
      const r = sub.rect;
      // The page's white ground prints nothing on white paper.
      if (!stroke && /^#f{6}$/i.test(st.fill) && r.w * r.h >= view.w * view.h * 0.5) return null;
      return { ...base, ...paintOf, k: "rect", ...r };
    }
    if (sub.segs.length === 0) return null;
    if (sub.segs.every((seg) => !seg.c1)) {
      const pts = [sub.start, ...sub.segs.map((seg) => seg.to)];
      if (pts.length === 2 && !sub.closed) return { ...base, ...paintOf, k: "line", x1: pts[0]!.xIn, y1: pts[0]!.yIn, x2: pts[1]!.xIn, y2: pts[1]!.yIn };
      return { ...base, ...paintOf, k: "poly", pts, closed: sub.closed };
    }
    let from = sub.start;
    const cubics: Cubic[] = sub.segs.map((seg) => {
      const cubic = { p0: from, c1: seg.c1 ?? from, c2: seg.c2 ?? seg.to, p1: seg.to };
      from = seg.to;
      return cubic;
    });
    if (sub.closed && (from.xIn !== sub.start.xIn || from.yIn !== sub.start.yIn)) cubics.push({ p0: from, c1: from, c2: sub.start, p1: sub.start });
    return { ...base, ...paintOf, k: "curve", cubics, closed: sub.closed };
  };
  const show = (text: string) => {
    const face = faceOf(st.font);
    const m = mul(tm, st.ctm);
    if (face && st.tr !== 1 && st.tr !== 3 && !hidden.includes("Artifact") && text.trim()) {
      const p = toIn(m[4], m[5]);
      const sizePt = st.size * Math.hypot(m[2], m[3]);
      const rot = (Math.atan2(-m[1], m[0]) * 180) / Math.PI;
      const words = decode([...text].map((ch) => ch.charCodeAt(0)), ohmFace(st.font));
      out.push({ k: "text", x: p.xIn, y: p.yIn, text: words, sizePt, face: face.face, ...(face.family ? { family: face.family } : {}), ...(Math.abs(st.tz - 100) > 0.05 ? { stretch: st.tz / 100 } : {}), ...(face.italic ? { italic: true as const } : {}), ...(Math.abs(rot) > 0.01 ? { rot } : {}), color: st.fill, item: itemNow() });
    }
    const advance = ((face?.width(decode([...text].map((ch) => ch.charCodeAt(0)), ohmFace(st.font)), st.size) ?? 0) * PT_PER_IN * st.tz) / 100;
    tm = mul([1, 0, 0, 1, advance, 0], tm);
  };
  for (const { op, args } of readPdfOps(content.operators)) {
    const a = args.map(num);
    switch (op) {
      case "q": saved.push({ ...st, dash: [...st.dash] }); break;
      case "Q": st = saved.pop() ?? st; break;
      case "cm": st = { ...st, ctm: mul(a as unknown as M, st.ctm) }; break;
      case "w": st = { ...st, widthPt: a[0]! }; break;
      case "d": st = { ...st, dash: Array.isArray(args[0]) ? (args[0] as PdfOperand[]).map(num) : [] }; break;
      case "RG": st = { ...st, stroke: rgbOf(a[0]!, a[1]!, a[2]!) }; break;
      case "rg": st = { ...st, fill: rgbOf(a[0]!, a[1]!, a[2]!) }; break;
      case "G": st = { ...st, stroke: rgbOf(a[0]!, a[0]!, a[0]!) }; break;
      case "g": st = { ...st, fill: rgbOf(a[0]!, a[0]!, a[0]!) }; break;
      case "K": st = { ...st, stroke: rgbOf((1 - a[0]!) * (1 - a[3]!), (1 - a[1]!) * (1 - a[3]!), (1 - a[2]!) * (1 - a[3]!)) }; break;
      case "k": st = { ...st, fill: rgbOf((1 - a[0]!) * (1 - a[3]!), (1 - a[1]!) * (1 - a[3]!), (1 - a[2]!) * (1 - a[3]!)) }; break;
      case "m": cur = { start: at(a[0]!, a[1]!), segs: [], closed: false }; subs.push(cur); break;
      case "l": cur?.segs.push({ to: at(a[0]!, a[1]!) }); break;
      case "c": cur?.segs.push({ c1: at(a[0]!, a[1]!), c2: at(a[2]!, a[3]!), to: at(a[4]!, a[5]!) }); break;
      case "v": if (cur) { const from = cur.segs.at(-1)?.to ?? cur.start; cur.segs.push({ c1: from, c2: at(a[0]!, a[1]!), to: at(a[2]!, a[3]!) }); } break;
      case "y": cur?.segs.push({ c1: at(a[0]!, a[1]!), c2: at(a[2]!, a[3]!), to: at(a[2]!, a[3]!) }); break;
      case "h": if (cur) { cur.closed = true; cur = null; } break;
      case "re": subs.push(rectSub(at, st.ctm, a[0]!, a[1]!, a[2]!, a[3]!)); cur = null; break;
      case "S": paint(true, false, false); break;
      case "s": paint(true, false, true); break;
      case "f": case "F": case "f*": paint(false, true, true); break;
      case "B": case "B*": paint(true, true, false); break;
      case "b": case "b*": paint(true, true, true); break;
      case "n": subs = []; cur = null; break;
      case "BT": tm = ID; tlm = ID; break;
      case "Tf": st = { ...st, font: args[0] && typeof args[0] === "object" && "name" in args[0] ? args[0].name : st.font, size: a[1]! }; break;
      case "Tz": st = { ...st, tz: a[0]! }; break;
      case "Tr": st = { ...st, tr: a[0]! }; break;
      case "Td": case "TD": tlm = mul([1, 0, 0, 1, a[0]!, a[1]!], tlm); tm = tlm; break;
      case "Tm": tlm = a as unknown as M; tm = tlm; break;
      case "Tj": case "TJ": case "'": case "\"": for (const text of stringsOf(op, args)) show(text); break;
      case "BMC": case "BDC": {
        const tag = args[0] && typeof args[0] === "object" && "name" in args[0] ? args[0].name : "";
        hidden.push(tag === "PlotItem" ? `item:mc${(groups += 1)}` : tag);
        break;
      }
      case "EMC": hidden.pop(); break;
      case "Do": {
        const name = args[0] && typeof args[0] === "object" && "name" in args[0] ? args[0].name : "";
        const image = content.images.find((one) => one.name === name);
        if (image && image.filter === "DCTDecode" && !hidden.includes("Artifact")) {
          const p0 = at(0, 1);
          const p1 = at(1, 0);
          out.push({ k: "image", x: Math.min(p0.xIn, p1.xIn), y: Math.min(p0.yIn, p1.yIn), w: Math.abs(p1.xIn - p0.xIn), h: Math.abs(p1.yIn - p0.yIn), mimeType: "image/jpeg", bytesBase64: encodeUnderlayBytes(image.bytes), widthPx: image.width, heightPx: image.height, color: "#000000", item: itemNow() });
        }
        break;
      }
      default: break;
    }
  }
  return out;
}

/** A rectangle path: a box when the page is not turned, else its four corners. */
function rectSub(at: (x: number, y: number) => Pt, ctm: M, x: number, y: number, w: number, h: number): Sub {
  const p = [at(x, y), at(x + w, y), at(x + w, y + h), at(x, y + h)] as const;
  const sub: Sub = { start: p[0], segs: [{ to: p[1] }, { to: p[2] }, { to: p[3] }], closed: true };
  if (Math.abs(ctm[1]) < 1e-9 && Math.abs(ctm[2]) < 1e-9) {
    const xs = p.map((q) => q.xIn);
    const ys = p.map((q) => q.yIn);
    sub.rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  }
  return sub;
}
