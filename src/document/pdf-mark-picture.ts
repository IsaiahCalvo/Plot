import { PDFArray, PDFDict, PDFName, PDFNumber, type PDFContext, type PDFStream } from "pdf-lib";

/**
 * A mark saved with no picture of its own (/AP). Small PDF programs write a box, a circle, a line or a highlight as
 * its points and colors alone (ISO 32000-1, 12.5.6.7 to 12.5.6.13) and leave the drawing to the viewer, as Acrobat,
 * Chrome and pdf.js do. Without this a customer's red boxes were on the plan in every viewer and missing in Plot.
 */

type Box = { left: number; bottom: number; right: number; top: number };

const nums = (dict: PDFDict, key: string): number[] => {
  const array = dict.lookup(PDFName.of(key));
  if (!(array instanceof PDFArray)) return [];
  return array.asArray().map((_item, index) => { const one = array.lookup(index); return one instanceof PDFNumber ? one.asNumber() : Number.NaN; });
};

const f = (value: number): string => String(Math.round(value * 1000) / 1000);

/** The color operator for /C or /IC, or "" for none: one number is gray, three RGB, four CMYK. */
function colorOf(dict: PDFDict, key: string, ops: readonly [string, string, string]): string {
  const parts = nums(dict, key);
  if (!parts.every(Number.isFinite)) return "";
  const op = parts.length === 1 ? ops[0] : parts.length === 3 ? ops[1] : parts.length === 4 ? ops[2] : "";
  return op ? `${parts.map(f).join(" ")} ${op}` : "";
}

function borderOf(dict: PDFDict): { width: number; dash: string } {
  const bs = dict.lookupMaybe(PDFName.of("BS"), PDFDict);
  const border = nums(dict, "Border");
  const said = bs ? bs.lookupMaybe(PDFName.of("W"), PDFNumber)?.asNumber() : border[2];
  const width = said !== undefined && Number.isFinite(said) ? Math.max(0, said) : 1;
  let dash = "";
  if (bs?.lookupMaybe(PDFName.of("S"), PDFName)?.asString() === "/D") {
    const pattern = nums(bs, "D").filter((n) => Number.isFinite(n) && n >= 0);
    dash = `[${(pattern.some((n) => n > 0) ? pattern : [3]).map(f).join(" ")}] 0 d`;
  }
  return { width, dash };
}

type At = readonly [number, number];

const pairs = (flat: readonly number[]): At[] => {
  const out: At[] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) if (Number.isFinite(flat[i]) && Number.isFinite(flat[i + 1])) out.push([flat[i]!, flat[i + 1]!]);
  return out;
};

const path = (points: readonly At[]): string => points.map(([x, y], i) => `${f(x)} ${f(y)} ${i ? "l" : "m"}`).join(" ");

/** A closed curve that fills the box, as four curves. */
function ellipse({ left, bottom, right, top }: Box): string {
  const [cx, cy, rx, ry] = [(left + right) / 2, (bottom + top) / 2, (right - left) / 2, (top - bottom) / 2];
  const [kx, ky] = [rx * 0.5523, ry * 0.5523];
  const curve = (...at: number[]): string => `${at.map(f).join(" ")} c`;
  return [
    `${f(cx + rx)} ${f(cy)} m`,
    curve(cx + rx, cy + ky, cx + kx, cy + ry, cx, cy + ry),
    curve(cx - kx, cy + ry, cx - rx, cy + ky, cx - rx, cy),
    curve(cx - rx, cy - ky, cx - kx, cy - ry, cx, cy - ry),
    curve(cx + kx, cy - ry, cx + rx, cy - ky, cx + rx, cy),
    "h",
  ].join(" ");
}

/** An arrow's head at `tip`, for a line that comes from `from`. "" for an end that is not an arrow. */
function arrowHead(end: string, tip: At, from: At, width: number): string {
  if (!/^\/(Open|Closed)Arrow$/.test(end)) return "";
  const turn = Math.atan2(from[1] - tip[1], from[0] - tip[0]);
  const long = Math.max(6, width * 6);
  const side = (by: number): At => [tip[0] + long * Math.cos(turn + by), tip[1] + long * Math.sin(turn + by)];
  return `${path([side(Math.PI / 6), tip, side(-Math.PI / 6)])}${end === "/ClosedArrow" ? " h" : ""} S`;
}

/** The mark drawn from its own points, in the page's points, or null for a kind Plot doesn't draw or one with nothing to see. */
export function markPicture(context: PDFContext, mark: PDFDict, subtype: string): PDFStream | null {
  const stroke = colorOf(mark, "C", ["G", "RG", "K"]) || (mark.has(PDFName.of("C")) ? "" : "0 G");
  const fill = colorOf(mark, "IC", ["g", "rg", "k"]);
  const { width, dash } = borderOf(mark);
  const line = width > 0 && stroke !== "";
  const paint = line ? (fill ? "B" : "S") : fill ? "f" : "";
  const rect = nums(mark, "Rect");
  const points: At[] = pairs(rect);
  const ops: string[] = [stroke, fill, `${f(width)} w`, dash];
  let multiply = false;

  if (subtype === "/Square" || subtype === "/Circle") {
    if (!paint) return null;
    const rd = nums(mark, "RD");
    const [l, b, r, t] = rd.length === 4 && rd.every((n) => Number.isFinite(n) && n >= 0) ? (rd as [number, number, number, number]) : [0, 0, 0, 0];
    const in2 = line ? width / 2 : 0;
    const box: Box = { left: Math.min(rect[0]!, rect[2]!) + l + in2, bottom: Math.min(rect[1]!, rect[3]!) + b + in2, right: Math.max(rect[0]!, rect[2]!) - r - in2, top: Math.max(rect[1]!, rect[3]!) - t - in2 };
    if (!(box.right > box.left && box.top > box.bottom)) return null;
    ops.push(subtype === "/Circle" ? ellipse(box) : `${f(box.left)} ${f(box.bottom)} ${f(box.right - box.left)} ${f(box.top - box.bottom)} re`, paint);
  } else if (subtype === "/Line") {
    const at = pairs(nums(mark, "L"));
    if (at.length < 2 || !line) return null;
    points.push(...at);
    const ends = mark.lookupMaybe(PDFName.of("LE"), PDFArray)?.asArray().map((end) => (end instanceof PDFName ? end.asString() : "")) ?? [];
    ops.push(path(at.slice(0, 2)), "S", "[] 0 d", arrowHead(ends[0] ?? "", at[0]!, at[1]!, width), arrowHead(ends[1] ?? "", at[1]!, at[0]!, width));
  } else if (subtype === "/PolyLine" || subtype === "/Polygon") {
    const at = pairs(nums(mark, "Vertices"));
    if (at.length < 2 || !paint) return null;
    points.push(...at);
    ops.push("1 j", path(at), subtype === "/Polygon" ? `h ${paint}` : "S");
  } else if (subtype === "/Ink") {
    const strokes = mark.lookupMaybe(PDFName.of("InkList"), PDFArray);
    if (!strokes || !line) return null;
    ops.push("1 J 1 j");
    for (let i = 0; i < strokes.size(); i += 1) {
      const one = strokes.lookup(i);
      if (!(one instanceof PDFArray)) continue;
      const at = pairs(one.asArray().map((_n, k) => { const n = one.lookup(k); return n instanceof PDFNumber ? n.asNumber() : Number.NaN; }));
      if (!at.length) continue;
      points.push(...at);
      // A dot is a line a hundredth of a point long: a canvas drops one with no length.
      ops.push(path(at.length > 1 ? at : [at[0]!, [at[0]![0] + 0.01, at[0]![1]]]), "S");
    }
    if (points.length <= 2) return null;
  } else if (subtype === "/Highlight" || subtype === "/Underline" || subtype === "/StrikeOut") {
    const corners = pairs(nums(mark, "QuadPoints"));
    if (corners.length < 4 || stroke === "") return null;
    points.push(...corners);
    multiply = subtype === "/Highlight";
    if (multiply) ops.push("/GS0 gs", colorOf(mark, "C", ["g", "rg", "k"]) || "0 g");
    for (let i = 0; i + 3 < corners.length; i += 4) {
      // The four corners go top left, top right, bottom left, bottom right, as every program writes them.
      const [tl, tr, bl, br] = corners.slice(i, i + 4) as [At, At, At, At];
      const part = (share: number): string => path([[bl[0] + (tl[0] - bl[0]) * share, bl[1] + (tl[1] - bl[1]) * share], [br[0] + (tr[0] - br[0]) * share, br[1] + (tr[1] - br[1]) * share]]);
      ops.push(multiply ? `${path([tl, tr, br, bl])} h f` : `${part(subtype === "/StrikeOut" ? 0.5 : 0.08)} S`);
    }
  } else return null;

  const room = Math.max(8, width * 8);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  return context.flateStream(ops.filter(Boolean).join("\n"), {
    Type: "XObject",
    Subtype: "Form",
    BBox: [Math.min(...xs) - room, Math.min(...ys) - room, Math.max(...xs) + room, Math.max(...ys) + room],
    Resources: multiply ? { ExtGState: { GS0: { BM: "Multiply" } } } : {},
  });
}
