import { isOhm, ohmFallback, paperFontFor, paperHaloResource, paperString, type PaperFont } from "./paper-fonts/index.ts";
import { PT_PER_IN, ARCH_D_HEIGHT_IN, rgb, type PdfPageBuilder } from "./pdf-write.ts";
import { textWidth, type Face, type Prim } from "./typical-gen/geometry.ts";
import type { PathSeg } from "./typical-gen/symbols/types.ts";
import type { GeneratedColumn } from "./typical-drawing.ts";

/**
 * A generated column in the Issue PDF, as vector: one `cm` maps the
 * generator's inches (y down) onto the page, so every line, path, circle and
 * word keeps the screen's proportions. Words print in the embedded Carlito or
 * Liberation Sans, the faces whose widths laid them out. Never a picture.
 */

type Placed = { readonly x: number; readonly y: number; readonly scale: number; readonly column: GeneratedColumn };

/** Five places: a 0.25 pt wire is 0.00347 in, and three places would thicken it by a sixth. */
const n = (value: number): string => Number(value.toFixed(5)).toString();
const IN = (pt: number): string => n(pt / PT_PER_IN);

function color(hex: string, op: "rg" | "RG"): string {
  const c = rgb(hex);
  return `${n(c.r)} ${n(c.g)} ${n(c.b)} ${op}`;
}

/** Paint for an optional fill: none strokes only, a fill fills and strokes when it has a weight. */
function paint(fill: string | undefined, stroked: boolean, closed: boolean): string {
  if (!fill || fill === "none") return closed ? "s" : "S";
  return stroked ? "b" : "f";
}

function segsOps(segs: readonly PathSeg[]): string {
  return segs
    .map((sg) => {
      if (sg[0] === "M") return `${n(sg[1])} ${n(sg[2])} m`;
      if (sg[0] === "L") return `${n(sg[1])} ${n(sg[2])} l`;
      if (sg[0] === "C") return `${n(sg[1])} ${n(sg[2])} ${n(sg[3])} ${n(sg[4])} ${n(sg[5])} ${n(sg[6])} c`;
      return "h";
    })
    .join(" ");
}

function ellipseOps(cx: number, cy: number, rx: number, ry: number): string {
  const kx = 0.5522847498 * rx;
  const ky = 0.5522847498 * ry;
  return [
    `${n(cx + rx)} ${n(cy)} m`,
    `${n(cx + rx)} ${n(cy + ky)} ${n(cx + kx)} ${n(cy + ry)} ${n(cx)} ${n(cy + ry)} c`,
    `${n(cx - kx)} ${n(cy + ry)} ${n(cx - rx)} ${n(cy + ky)} ${n(cx - rx)} ${n(cy)} c`,
    `${n(cx - rx)} ${n(cy - ky)} ${n(cx - kx)} ${n(cy - ry)} ${n(cx)} ${n(cy - ry)} c`,
    `${n(cx + kx)} ${n(cy - ry)} ${n(cx + rx)} ${n(cy - ky)} ${n(cx + rx)} ${n(cy)} c h`,
  ].join(" ");
}

function shapeOps(p: Exclude<Prim, { t: "text" }>): string {
  const dash = "dash" in p && p.dash ? `[${p.dash.map(IN).join(" ")}] 0 d` : "[] 0 d";
  const fill = "fill" in p && p.fill && p.fill !== "none" ? `${color(p.fill, "rg")} ` : "";
  switch (p.t) {
    case "line":
      return `${IN(p.w)} w ${dash} ${n(p.x1)} ${n(p.y1)} m ${n(p.x2)} ${n(p.y2)} l S`;
    case "poly": {
      const pts = p.pts.map(([x, y], i) => `${n(x)} ${n(y)} ${i === 0 ? "m" : "l"}`).join(" ");
      const closed = Boolean(p.closed || p.fill);
      return `${fill}${IN(p.w)} w ${dash} ${pts}${closed ? " h" : ""} ${paint(p.fill, p.w > 0, closed)}`;
    }
    case "rect":
      return `${fill}${IN(p.sw)} w ${dash} ${n(p.x)} ${n(p.y)} ${n(p.w)} ${n(p.h)} re ${paint(p.fill, p.sw > 0, true)}`;
    case "circle":
      return `${fill}${IN(p.sw)} w [] 0 d ${ellipseOps(p.cx, p.cy, p.r, p.r)} ${paint(p.fill, p.sw > 0, true)}`;
    case "ellipse":
      return `${IN(p.sw)} w [] 0 d ${ellipseOps(p.cx, p.cy, p.rx, p.ry)} S`;
    case "path":
    {
      // Lifted scene paths may fill even-odd and stroke gray (Schneider's stipple and hatch).
      const op = `${fill}${IN(p.w)} w ${dash} ${segsOps(p.segs)} ${paint(p.fill, p.w > 0, false)}${p.evenOdd && p.fill && p.fill !== "none" ? "*" : ""}`;
      return p.stroke ? `q ${color(p.stroke, "RG")} ${op} Q` : op;
    }
  }
}

/** Runs of one face: Carlito has no Ω, so an Ω prints in Liberation Sans of the same weight. */
function runs(text: string, font: PaperFont): { font: PaperFont; text: string }[] {
  const out: { font: PaperFont; text: string }[] = [];
  for (const ch of text) {
    const face = isOhm(ch) ? ohmFallback(font) : font;
    const last = out[out.length - 1];
    if (last && last.font === face) last.text += ch;
    else out.push({ font: face, text: ch });
  }
  return out;
}

function textOps(page: PdfPageBuilder, p: Extract<Prim, { t: "text" }>, body: Face): string {
  const face = p.font ?? body;
  const natural = textWidth(p.s, p.size, { font: face, bold: p.bold, italic: p.italic });
  // A lifted Verdana run (550 Madison) prints in DejaVu Sans scaled to the width Schneider's Verdana set, as the screen's textLength does.
  const fit = face === "verdana" && p.len && natural > 0 ? p.len / natural : 1;
  const width = natural * fit;
  const start = p.anchor === "middle" ? -width / 2 : p.anchor === "end" ? -width : 0;
  const rad = ((p.rot ?? 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  // y runs down here, so the text matrix flips glyphs upright, then turns them.
  const tm = `${n(cos)} ${n(sin)} ${n(sin)} ${n(-cos)} ${n(p.x + start * cos)} ${n(p.y + start * sin)} Tm${fit !== 1 ? ` ${n(fit * 100)} Tz` : ""}`;
  const font = paperFontFor(face, Boolean(p.bold), Boolean(p.italic));
  const show = (halo: boolean): string =>
    runs(p.s, font)
      .map((run) => {
        const name = page.usePaperFont(run.font);
        return `/${halo ? paperHaloResource(run.font) : name} ${n(p.size / PT_PER_IN)} Tf (${paperString(run.text)}) Tj`;
      })
      .join(" ");
  // Tz outlives ET: a fitted run keeps its scale inside q ... Q.
  const wrap = (ops: string): string => (fit !== 1 ? `q ${ops} Q` : ops);
  if (!p.halo) return wrap(`BT 0 Tr ${tm} ${show(false)} ET`);
  // A white outline under the ink, in the silent twin face, marked an Artifact.
  return wrap(`/Artifact BMC q 1 1 1 RG ${IN(1.2)} w 1 j BT 1 Tr ${tm} ${show(true)} ET Q EMC BT 0 Tr ${tm} ${show(false)} ET`);
}

/** Draw one generated column at its place in the Viewport (`view` is the Viewport's page box, inches). */
export function drawGeneratedColumn(page: PdfPageBuilder, item: Placed, view: { x: number; y: number }): void {
  const { drawing, box } = item.column;
  const body: Face = drawing.face ?? "calibri";
  const k = item.scale * PT_PER_IN;
  const e = (view.x + item.x - box.x * item.scale) * PT_PER_IN;
  const f = (ARCH_D_HEIGHT_IN - view.y - item.y + box.y * item.scale) * PT_PER_IN;
  const ops: string[] = ["q", `${n(k)} 0 0 ${n(-k)} ${n(e)} ${n(f)} cm`, "0 0 0 RG 0 0 0 rg 1 J 1 j"];
  const plain = drawing.prims.filter((p) => !(p.t === "text" && p.halo));
  const halo = drawing.prims.filter((p) => p.t === "text" && p.halo);
  for (const p of [...plain, ...halo]) {
    if (p.t === "text") ops.push("0 0 0 rg", textOps(page, p, body));
    else ops.push("q", shapeOps(p), "Q");
  }
  ops.push("Q");
  page.raw(ops.join("\n"));
}
