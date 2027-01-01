import { boldWidthIn, regularWidthIn } from "../print-text.ts";
import type { SymbolKey, SymbolStyle } from "../plan-symbols.ts";
import { unitsFor, U } from "../riser/riser-geom.ts";
import type { DiagramModel, DiagramNode, DiagramTie, LinkKind } from "./diagram-model.ts";

/**
 * The system diagram laid out as SE-011 SEC-D01 is, measured off that sheet in
 * its own points ("u", as riser-geom.ts measures the riser) and scaled to the
 * Viewport: the legend of line kinds at the top left; the network as one bar
 * across the sheet at 454 u; the WAN cloud and firewall at its left end;
 * workstations and servers 114 u over it, names above their symbols; field
 * gear 70 u under it, names below; and under a field node whatever hangs off
 * it, on a thin line for a cable and a dotted one for a radio link. The desk
 * paints these items as SVG and the Issue writes them to the PDF.
 */

export type DiagramItem = (
  | { readonly kind: "text"; readonly x: number; readonly y: number; readonly text: string; readonly sizePt: number; readonly bold: boolean; readonly anchor: "start" | "middle" }
  | { readonly kind: "line"; readonly x1: number; readonly y1: number; readonly x2: number; readonly y2: number; readonly widthPt: number; readonly dash?: readonly [number, number] }
  /** A closed outline, filled then stroked: the bar, the cloud, the firewall. */
  | { readonly kind: "ring"; readonly points: readonly { readonly x: number; readonly y: number }[]; readonly widthPt: number; readonly fill: string }
  | { readonly kind: "box"; readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly widthPt: number }
  | { readonly kind: "figure"; readonly figure: SymbolKey; readonly style: SymbolStyle; readonly cx: number; readonly cy: number; readonly size: number }
) & {
  /** What it belongs to: a node's key, "lan", "wan", "legend". Detach groups by it. */
  readonly group: string;
};

/** Sizes in u, off SEC-D01. */
export const D = {
  /** The bar: its center line and thickness. */
  barY: 454,
  barH: 19,
  /** A node's symbol; SEC-D01's Visio pictures run about 54 u, Plot's flat symbols read as large at 46. */
  icon: 46,
  /** Symbol centers over and under the bar's center line. */
  rise: 114,
  drop: 70,
  /** From one node to the next along the bar. */
  pitch: 124,
  minPitch: 72,
  /** Words: 5.04 pt Arial, lines 7.2 u apart. */
  text: U.textPt,
  lead: 7.2,
  /** Line kinds: SEC-D01's network runs are heavy, its other cables thin, its radio links dotted. */
  network: 2,
  cable: 0.6,
  wireless: 1.4,
  wirelessDash: [1.4, 4.6] as const,
  cell: 1.4,
  cellDash: [8, 3.4] as const,
  outline: 0.5,
  /** The legend box, from the frame's top left. */
  legendX: 34,
  legendY: 20,
  legendW: 180,
  legendRow: 13.5,
  /** The WAN cloud and the firewall, left of the bar. */
  cloudRx: 42,
  cloudRy: 26,
  wallW: 26,
  wallH: 40,
  wan: 150,
  margin: 30,
  /** A tie: the arrowhead, the ring at the middle of its line, and how far its two ends stand apart at least (SEC-D01: about 130 u). */
  arrowL: 7,
  arrowW: 2.6,
  tieRing: 2.4,
  tieGap: 3,
} as const;

export const LINK_WORDS: Readonly<Record<LinkKind, string>> = {
  network: "Physical Network Connection",
  cable: "Physical Other Cable Connection",
  wireless: "Wireless Connection",
  cell: "Cellular (LTE) Connection",
};

/** SEC-D01's legend words for the arrowed line of an integration. */
export const TIE_WORDS = "Integration Data Flow Direction";

const INK_FILL: Readonly<Record<SymbolStyle, { bar: string; wall: string }>> = {
  edc: { bar: "#bcd3ea", wall: "#e9b9a6" },
  line: { bar: "#e2e2e2", wall: "#ffffff" },
};

type Placed = { readonly node: DiagramNode; readonly cx: number; readonly cy: number; readonly children: readonly Placed[]; readonly leaves: number; readonly label: Label };
type Label = { readonly name: readonly string[]; readonly lines: readonly string[]; /** Under the symbol, or to the right of the line that drops from it. */ readonly side: boolean };

const leavesOf = (node: DiagramNode): number => Math.max(1, node.children.reduce((sum, child) => sum + leavesOf(child), 0));
const depthOf = (node: DiagramNode): number => 1 + Math.max(0, ...node.children.map(depthOf));
const kindsOf = (node: DiagramNode): LinkKind[] => [node.link, ...node.children.flatMap(kindsOf)];

/**
 * SEC-D01 fills its sheet: SE-011 has enough gear for that at Schneider's own
 * size. A school job has a fraction of it, so the diagram fits itself to the
 * sheet in three steps (look pass 2, Nov 9: 26 of 28 jobs left most of the page
 * blank). It grows whole, up to MAX_GROW; then its columns spread along the
 * bar, up to MAX_PITCH apart; then its rows stand further from the bar, up to
 * MAX_STRETCH, as far as the sheet has room.
 */
const MAX_GROW = 2.7;
const MAX_PITCH = 210;
const MAX_STRETCH = 3.2;
/** The smallest words, in u at the sheet's own size: 8 pt on 11x17. */
const MIN_TEXT = 7.8;
/** How much of the frame the diagram may take, each way. */
const FILL = 0.88;

/** The legend's size against SEC-D01's, for a diagram grown this much: it grows by the root of it, and its words hold MIN_TEXT. */
const wordSize = (grow: number): number => Math.max(D.text * grow, MIN_TEXT);
const legendSize = (grow: number): number => Math.max(Math.sqrt(grow), MIN_TEXT / D.text);

export function diagramItems(model: DiagramModel, style: SymbolStyle, viewW: number, viewH: number): DiagramItem[] {
  const fit = (lay: { fillW: number; fillH: number }): number => Math.max(1, Math.min(MAX_GROW, FILL * lay.fillW, FILL * lay.fillH));
  // Measured twice at SEC-D01's size: first beside the largest legend, then beside the legend that growth calls for.
  const rough = fit(layOut(model, style, viewW, viewH, 1, false, 1, legendSize(MAX_GROW), wordSize(MAX_GROW)));
  const grow = fit(layOut(model, style, viewW, viewH, 1, false, 1, legendSize(rough), wordSize(rough)));
  let size = grow;
  let spread = layOut(model, style, viewW, viewH, size, true, 1, legendSize(size), wordSize(size));
  // Grown, the bar may reach under the legend and need the room below it: step back until it fits.
  for (let turn = 0; turn < 3 && size > 1 && Math.min(spread.fillW, spread.fillH) < 1; turn += 1) {
    size = Math.max(1, size * Math.min(spread.fillW, spread.fillH) * 0.98);
    spread = layOut(model, style, viewW, viewH, size, true, 1, legendSize(size), wordSize(size));
  }
  // Only the runs between rows stretch; symbols and words keep their size.
  const stretch = Math.max(1, Math.min(MAX_STRETCH, 1 + (FILL * spread.tall * spread.fillH - spread.tall) / spread.flex));
  return stretch < 1.05 ? spread.items : layOut(model, style, viewW, viewH, size, true, stretch, legendSize(size), wordSize(size)).items;
}

const wanWidth = (model: DiagramModel): number => (model.cloud.length > 0 && model.cellular !== true ? D.wan : 0);

/** The width the columns share, in u: the frame less its margins, the WAN, the bar's ends and the gap before what stands apart. */
const roomAcross = (model: DiagramModel, frameW: number): number => frameW - D.margin * 2 - wanWidth(model) - 40 - (model.apart.length > 0 ? 40 : 0);

/** What stands across the page, in columns. */
export function acrossOf(model: DiagramModel) {
  const tiedPair = (a: DiagramNode, b: DiagramNode): boolean => model.ties.some((tie) => (tie.from === a.key && tie.to === b.key) || (tie.from === b.key && tie.to === a.key));
  // Two tied nodes with one column each stand a column apart, so the tie's words fit between them.
  const gapBefore = (nodes: readonly DiagramNode[], index: number): number => (index > 0 && tiedPair(nodes[index - 1]!, nodes[index]!) && leavesOf(nodes[index - 1]!) + leavesOf(nodes[index]!) < 4 ? 1 : 0);
  const slotsOf = (nodes: readonly DiagramNode[]): number => nodes.reduce((sum, node, index) => sum + gapBefore(nodes, index) + leavesOf(node), 0);
  // Another trade's gear at the row's end stands past the bar: it is not on this network.
  const lastOn = model.below.reduce((last, node, index) => (node.bar === false ? last : index), -1);
  const onBar = model.below.slice(0, lastOn + 1);
  const past = model.below.slice(lastOn + 1);
  const under = slotsOf(onBar);
  // Two or more outside ends of the last node on the bar stand one over the other past the bar's end, each on its own run.
  const hub = onBar.at(-1);
  const stacked = past.length > 1 && !!hub && past.every((node) => node.children.length === 0 && tiedPair(hub, node));
  const pastSlots = stacked ? 2 : slotsOf(model.below) - under;
  const slots = Math.max(under, model.above.length, 2);
  const apartLeaves = slotsOf(model.apart);
  return { gapBefore, onBar, past, lastOn, under, stacked, pastSlots, slots, apartLeaves, columns: slots + pastSlots + apartLeaves };
}

/** How many columns a page this size holds with its symbols at their closest. */
export function columnsThatFit(model: DiagramModel, viewW: number, viewH: number): number {
  return Math.floor(roomAcross(model, viewW / unitsFor(viewW, viewH).k) / D.minPitch);
}

function layOut(
  model: DiagramModel,
  style: SymbolStyle,
  viewW: number,
  viewH: number,
  grow: number,
  /** Columns may stand further apart than SEC-D01's, to use the sheet's width. */
  spread: boolean,
  /** Rows stand this many times further from the bar. */
  stretch: number,
  /** The legend's size against SEC-D01's. */
  legend: number,
  /** The words' size in u at the sheet's own size (D.text on SEC-D01). */
  words: number,
): { items: DiagramItem[]; /** How many times wider and taller the diagram could be and still fit. */ fillW: number; fillH: number; /** Its height in u, and how much taller it stands for each one more of stretch. */ tall: number; flex: number } {
  const u = unitsFor(viewW, viewH, grow);
  // Words never print under schedule text size on 11x17, where a u is about a point: SEC-D01's 5 pt reads on its own sheet, not on a job's with a third of the gear.
  const T = words / grow;
  const LEAD = (D.lead * T) / D.text;
  const rise = D.rise * stretch;
  // On a cell job the drop from the cloud is long enough to read as a dashed line.
  const cellRoots = model.cellular ? model.below : model.apart.filter((node) => node.cell);
  const drop = D.drop * stretch + (cellRoots.length > 0 ? 60 : 0);
  const k = u.k;
  const pt = (size: number): number => u.pt(size);
  const widthU = (value: string, bold: boolean): number => (bold ? boldWidthIn(value, pt(T)) : regularWidthIn(value, pt(T))) / k;
  const wrap = (value: string, maxU: number, bold: boolean): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of value.split(/\s+/).filter(Boolean)) {
      // A word wider than its column breaks at its hyphens: "Point-to-Point Radio" ran into the group beside it.
      const parts = widthU(word, bold) > maxU ? word.split(/(?<=-)/) : [word];
      parts.forEach((part, index) => {
        const next = line ? `${line}${index > 0 ? "" : " "}${part}` : part;
        if (line && widthU(next, bold) > maxU) {
          lines.push(line);
          line = part;
        } else line = next;
      });
    }
    if (line) lines.push(line);
    return lines;
  };
  const out: DiagramItem[] = [];
  const text = (group: string, x: number, y: number, value: string, bold: boolean, anchor: "start" | "middle" = "middle", size: number = T): void =>
    void out.push({ kind: "text", x: x * k, y: y * k, text: value, sizePt: pt(size), bold, anchor, group });
  const link = (group: string, kind: LinkKind, x1: number, y1: number, x2: number, y2: number): void =>
    void out.push({ kind: "line", x1: x1 * k, y1: y1 * k, x2: x2 * k, y2: y2 * k, widthPt: pt(D[kind]), ...(kind === "wireless" ? { dash: [D.wirelessDash[0] * k, D.wirelessDash[1] * k] as const } : kind === "cell" ? { dash: [D.cellDash[0] * k, D.cellDash[1] * k] as const } : {}), group });
  /** An arrowhead with its point at (x, y), aimed right (dir 1) or left (dir -1). */
  const arrow = (group: string, x: number, y: number, dir: 1 | -1): void =>
    void out.push({ kind: "ring", points: [{ x: x * k, y: y * k }, { x: (x - dir * D.arrowL) * k, y: (y - D.arrowW) * k }, { x: (x - dir * D.arrowL) * k, y: (y + D.arrowW) * k }], widthPt: pt(D.outline), fill: "#111111", group });
  // A cell link, the way network drawings mark a radio WAN link: a dashed run with a lightning bolt at its middle.
  const cellLink = (group: string, x1: number, y1: number, x2: number, y2: number): void => {
    const long = Math.hypot(x2 - x1, y2 - y1);
    if (long < 30) return link(group, "cell", x1, y1, x2, y2);
    const [dx, dy] = [(x2 - x1) / long, (y2 - y1) / long];
    const [mx, my] = [(x1 + x2) / 2, (y1 + y2) / 2];
    const at = (along: number, across: number): [number, number] => [mx + dx * along - dy * across, my + dy * along + dx * across];
    const bolt = [at(-7, 0), at(1.5, -5), at(-1.5, 5), at(7, 0)];
    link(group, "cell", x1, y1, bolt[0]![0], bolt[0]![1]);
    for (let index = 0; index < 3; index += 1) out.push({ kind: "line", x1: bolt[index]![0] * k, y1: bolt[index]![1] * k, x2: bolt[index + 1]![0] * k, y2: bolt[index + 1]![1] * k, widthPt: pt(D.cell), group });
    link(group, "cell", bolt[3]![0], bolt[3]![1], x2, y2);
  };
  const figure = (group: string, node: DiagramNode, cx: number, cy: number): void => {
    // Another trade's gear has no symbol of ours: a plain box, as wide as a symbol.
    if (node.bar === false) {
      const [w, h] = [D.icon * 0.8, D.icon * 0.56];
      out.push({ kind: "ring", points: [{ x: (cx - w / 2) * k, y: (cy - h / 2) * k }, { x: (cx + w / 2) * k, y: (cy - h / 2) * k }, { x: (cx + w / 2) * k, y: (cy + h / 2) * k }, { x: (cx - w / 2) * k, y: (cy + h / 2) * k }], widthPt: pt(D.outline * 2), fill: "#ffffff", group });
      if (node.letters) text(group, cx, cy + 2.6, node.letters, true, "middle", Math.max(7.5, T));
      return;
    }
    out.push({ kind: "figure", figure: node.figure, style: node.style, cx: cx * k, cy: cy * k, size: D.icon * k, group });
  };

  // Across: the WAN, the bar over its nodes, then the systems that stand apart from the network.
  const frameW = viewW / k;
  const frameH = viewH / k;
  const { gapBefore, onBar, past, lastOn, under, stacked, pastSlots, slots, apartLeaves } = acrossOf(model);
  const cellular = model.cellular === true;
  const wanW = wanWidth(model);
  const apartGap = apartLeaves > 0 ? 40 : 0;
  const room = roomAcross(model, frameW);
  // One panel with more kinds of gear than a page has columns (diagram-pages.ts splits only between groups) stands them closer.
  const pitch = Math.max(Math.min(D.minPitch, room / (slots + pastSlots + apartLeaves)), Math.min(spread ? MAX_PITCH : D.pitch, room / (slots + pastSlots + apartLeaves)));
  // SEC-D01's bar runs most of the way across its sheet whatever stands on it.
  const barSlots = spread ? Math.max(slots, Math.min(room - pastSlots * pitch - apartLeaves * pitch, 0.74 * frameW) / pitch - 40 / pitch) : slots;
  const barW = barSlots * pitch + 40;
  const total = wanW + barW + pastSlots * pitch + apartGap + apartLeaves * pitch;
  const x0 = Math.max(D.margin, (frameW - total) / 2);
  const barL = x0 + wanW;
  const barR = barL + barW;

  const labelOf = (node: DiagramNode, leaves: number): Label => {
    const side = node.children.length > 0;
    const max = side ? Math.max(40, (leaves * pitch) / 2 - 12) : pitch - 12;
    return { name: wrap(node.name, max, true), lines: node.lines.flatMap((line) => wrap(line, max, false)), side };
  };
  const labelRows = (label: Label): number => label.name.length + label.lines.length;

  // Down: each level of the tree sits under the longest label of the level before it.
  const place = (node: DiagramNode, left: number, cy: readonly number[], level: number): Placed => {
    const leaves = leavesOf(node);
    let at = left;
    const children = node.children.map((child) => {
      const placed = place(child, at, cy, level + 1);
      at += placed.leaves * pitch;
      return placed;
    });
    const cx = children.length > 0 ? (children[0]!.cx + children.at(-1)!.cx) / 2 : left + pitch / 2;
    return { node, cx, cy: cy[level]!, children, leaves, label: labelOf(node, leaves) };
  };
  const levels = Math.max(1, ...[...model.below, ...model.apart].map(depthOf));
  const rowsAt = (nodes: readonly DiagramNode[], level: number, want: number): number[] =>
    nodes.flatMap((node) => (level === want ? (node.children.length > 0 ? [labelRows(labelOf(node, leavesOf(node)))] : []) : node.children.length > 0 ? rowsAt(node.children, level + 1, want) : []));
  const leafRows = (nodes: readonly DiagramNode[]): number => Math.max(0, ...nodes.flatMap((node) => [labelRows(labelOf(node, leavesOf(node))), leafRows(node.children)]));
  const aboveLabels = model.above.map((node) => ({ name: wrap(node.name, pitch - 12, true), lines: node.lines.flatMap((line) => wrap(line, pitch - 12, false)), side: false }));
  const upRows = Math.max(0, ...aboveLabels.map(labelRows));
  const upPitch = Math.max(pitch, Math.min(spread ? MAX_PITCH : 160, (barSlots * pitch) / Math.max(1, model.above.length)));
  // A tie over the bar is called out above the names, as SEC-D01's is: a bold title, then its sentence.
  const inRow = (nodes: readonly DiagramNode[], tie: DiagramTie): boolean => nodes.some((node) => node.key === tie.from) && nodes.some((node) => node.key === tie.to);
  const callouts = model.ties.filter((tie) => inRow(model.above, tie)).map((tie) => ({ tie, rows: [...wrap(tie.title, upPitch - 8, true).map((line) => ({ line, bold: true })), ...wrap(tie.words, upPitch - 8, false).map((line) => ({ line, bold: false }))] }));
  const calloutH = callouts.length > 0 ? Math.max(...callouts.map((one) => one.rows.length)) * LEAD + 20 : 0;
  const upBar = model.above.length > 0 ? rise + D.icon / 2 + 8 + upRows * LEAD + calloutH : D.wallH / 2 + 22;
  // A cell cloud and the service named over it need their own room over the bar's line.
  const up = cellRoots.length > 0 ? Math.max(upBar, D.cloudRy + 12 + model.cloud.length * LEAD) : upBar;
  const steps: number[] = [drop];
  for (let level = 1; level < levels; level += 1) {
    const rows = Math.max(0, ...rowsAt([...model.below, ...model.apart], 0, level - 1));
    steps.push(steps[level - 1]! + Math.max(80, D.icon + 16 + rows * LEAD + 14) + 80 * (stretch - 1));
  }
  const down = steps.at(-1)! + D.icon / 2 + 10 + leafRows([...model.below, ...model.apart]) * LEAD;
  const legendRows = [...new Set<LinkKind>([...(cellular ? [] : (["network"] as const)), ...(cellRoots.length > 0 ? (["cell"] as const) : []), ...(model.ties.length > 0 ? (["cable"] as const) : []), ...[...model.below, ...model.apart].flatMap((node) => (node.link === "wireless" ? kindsOf(node) : node.children.flatMap(kindsOf)))])];
  // The legend grows less than the diagram does (by the root of it), so a grown diagram keeps the sheet's top for itself.
  const q = legend / grow;
  const [legendX, legendY, legendW, legendRow] = [D.legendX * q, D.legendY * q, D.legendW * q, D.legendRow * q];
  const legendH = 34 * q + (legendRows.length + (model.ties.length > 0 ? 1 : 0)) * legendRow;
  // The legend takes the sheet's top left corner. Only what would stand under it steps down: the row over the bar when it reaches that far left, else the cloud, the firewall and the bar.
  const reach = legendX + legendW + 10;
  const aboveLeft = model.above.length > 0 ? x0 + wanW + barW / 2 - (model.above.length / 2) * upPitch : Infinity;
  const top = x0 >= reach ? 24 : aboveLeft < reach ? legendY + legendH + 12 : Math.max(24, legendY + legendH + 12 + D.wallH / 2 + 22 - up);
  // The bar sits where SEC-D01's does when the job fills the sheet as SE-011 does; a smaller job's diagram is centered, a little low as SEC-D01 is.
  const centered = (frameH - up - down) / 2 + up + 20;
  const barY = Math.max(top + up, Math.min(D.barY, frameH - 20 - down, centered));
  const cyOf = steps.map((step) => barY + step);

  // The legend, as SEC-D01 sets it: a title over a rule, then one sample line per kind drawn.
  out.push({ kind: "box", x: legendX * k, y: legendY * k, w: legendW * k, h: legendH * k, widthPt: pt(D.outline), group: "legend" });
  text("legend", legendX + 6 * q, legendY + 12 * q, "Legend", true, "start", 7 * q);
  out.push({ kind: "line", x1: legendX * k, y1: (legendY + 17 * q) * k, x2: (legendX + legendW) * k, y2: (legendY + 17 * q) * k, widthPt: pt(D.outline), group: "legend" });
  legendRows.forEach((kind, index) => {
    const y = legendY + 31 * q + index * legendRow;
    if (kind === "cell") cellLink("legend", legendX + 8 * q, y - 1.8 * q, legendX + 68 * q, y - 1.8 * q);
    else link("legend", kind, legendX + 8 * q, y - 1.8 * q, legendX + 68 * q, y - 1.8 * q);
    text("legend", legendX + 74 * q, y, LINK_WORDS[kind], true, "start", D.text * q);
  });
  if (model.ties.length > 0) {
    const y = legendY + 31 * q + legendRows.length * legendRow;
    link("legend", "cable", legendX + 8 * q + D.arrowL, y - 1.8 * q, legendX + 68 * q - D.arrowL, y - 1.8 * q);
    arrow("legend", legendX + 8 * q, y - 1.8 * q, -1);
    arrow("legend", legendX + 68 * q, y - 1.8 * q, 1);
    text("legend", legendX + 74 * q, y, TIE_WORDS, true, "start", D.text * q);
  }

  // A job on the cell network: the cloud stands where the bar would, and each group drops from it on a cell link.
  const busY = barY + D.cloudRy + 16;
  // The WAN cloud, its firewall, and the run into the bar.
  if (wanW > 0) {
    const cx = x0 + D.cloudRx;
    const wallX = x0 + D.cloudRx * 2 + 22;
    link("wan", "network", cx + D.cloudRx - 4, barY, barL + 4, barY);
    out.push({ kind: "ring", points: cloudRing(cx * k, barY * k, D.cloudRx * k, D.cloudRy * k), widthPt: pt(D.outline * 1.6), fill: "#ffffff", group: "wan" });
    ["Wide Area", "Network", "(WAN)"].forEach((line, index) => text("wan", cx, barY - LEAD + 2 + index * LEAD, line, true));
    model.cloud.forEach((line, index) => text("wan", cx, barY + D.cloudRy + 14 + index * LEAD, line, false));
    const wall = { x: wallX * k, y: (barY - D.wallH / 2) * k, w: D.wallW * k, h: D.wallH * k };
    out.push({ kind: "ring", points: [{ x: wall.x, y: wall.y }, { x: wall.x + wall.w, y: wall.y }, { x: wall.x + wall.w, y: wall.y + wall.h }, { x: wall.x, y: wall.y + wall.h }], widthPt: pt(D.outline * 1.6), fill: INK_FILL[style].wall, group: "firewall" });
    // Brick courses, each one half a brick over from the last.
    const courses = 5;
    for (let row = 1; row < courses; row += 1) out.push({ kind: "line", x1: wall.x, y1: wall.y + (wall.h * row) / courses, x2: wall.x + wall.w, y2: wall.y + (wall.h * row) / courses, widthPt: pt(D.outline), group: "firewall" });
    for (let row = 0; row < courses; row += 1) {
      const joints = row % 2 === 0 ? [0.5] : [0.25, 0.75];
      for (const joint of joints) out.push({ kind: "line", x1: wall.x + wall.w * joint, y1: wall.y + (wall.h * row) / courses, x2: wall.x + wall.w * joint, y2: wall.y + (wall.h * (row + 1)) / courses, widthPt: pt(D.outline), group: "firewall" });
    }
    text("firewall", wallX + D.wallW / 2, barY - D.wallH / 2 - (model.byOthers ? 13 : 6), "Firewall", true);
    if (model.byOthers) text("firewall", wallX + D.wallW / 2, barY - D.wallH / 2 - 5.8, "(By Others)", false);
  }

  // Over the bar: names, then the symbol, then a network run down to the bar.
  const at = new Map<string, { cx: number; cy: number }>();
  model.above.forEach((node, index) => {
    const cx = (barL + barR) / 2 + (index - (model.above.length - 1) / 2) * upPitch;
    const cy = barY - rise;
    at.set(node.key, { cx, cy });
    if (node.bar !== false) link(node.key, node.link === "wireless" ? "wireless" : "network", cx, cy + D.icon / 2, cx, barY - D.barH / 2);
    figure(node.key, node, cx, cy);
    const label = aboveLabels[index]!;
    const rows = [...label.name.map((line) => ({ line, bold: true })), ...label.lines.map((line) => ({ line, bold: false }))];
    rows.forEach((row, at) => text(node.key, cx, cy - D.icon / 2 - 8 - (rows.length - 1 - at) * LEAD, row.line, row.bold));
  });

  // Under the bar, and past its end for the systems that stand apart.
  const draw = (placed: Placed, parent: Placed | null): void => {
    const { node, cx, cy } = placed;
    const top = cy - D.icon / 2;
    const bottom = cy + D.icon / 2;
    if (!parent) at.set(node.key, { cx, cy });
    if (!parent && node.cell) cellLink(node.key, cx, busY, cx, top);
    else if (!parent && node.bar !== false && model.below.includes(node)) link(node.key, node.link === "wireless" ? "wireless" : "network", cx, barY + D.barH / 2, cx, top);
    figure(node.key, node, cx, cy);
    const rows = [...placed.label.name.map((line) => ({ line, bold: true })), ...placed.label.lines.map((line) => ({ line, bold: false }))];
    rows.forEach((row, at) => (placed.label.side ? text(node.key, cx + 6, bottom + 9 + at * LEAD, row.line, row.bold, "start") : text(node.key, cx, bottom + 9 + at * LEAD, row.line, row.bold)));
    if (placed.children.length === 0) return;
    const childTop = placed.children[0]!.cy - D.icon / 2;
    if (placed.children.length === 1) {
      link(placed.children[0]!.node.key, placed.children[0]!.node.link, cx, bottom, cx, childTop);
    } else {
      // One trunk down to a bus over the children; each child's drop is drawn in its own kind of line.
      const bus = childTop - 10;
      const trunk: LinkKind = placed.children.every((child) => child.node.link === "wireless") ? "wireless" : "cable";
      link(node.key, trunk, cx, bottom, cx, bus);
      link(node.key, trunk, placed.children[0]!.cx, bus, placed.children.at(-1)!.cx, bus);
      for (const child of placed.children) link(child.node.key, child.node.link, child.cx, bus, child.cx, childTop);
    }
    for (const child of placed.children) draw(child, placed);
  };
  const row = (nodes: readonly DiagramNode[], from: number): number => {
    let left = from;
    nodes.forEach((node, index) => {
      left += gapBefore(nodes, index) * pitch;
      const placed = place(node, left, cyOf, 0);
      left += placed.leaves * pitch;
      draw(placed, null);
    });
    return left;
  };
  row(onBar, barL + 20 + ((barSlots - under) * pitch) / 2);
  // What stands past the bar starts a column after its tied neighbor on it.
  const stackStep = Math.max(drop, 80);
  const pastFrom = barR + (stacked || (past.length > 0 && gapBefore(model.below, lastOn + 1) > 0) ? pitch - 20 : 10);
  if (stacked) past.forEach((node, index) => draw({ ...place(node, pastFrom, cyOf, 0), cy: cyOf[0]! - index * stackStep }, null));
  const pastEnd = past.length === 0 ? barR : stacked ? pastFrom + pitch : row(past, pastFrom);
  row(model.apart, Math.max(barR, pastEnd) + apartGap);

  // Ties: a thin line between the two symbols, an arrow where the signal lands, a ring at the middle and the words.
  const labelTop = barY - rise - D.icon / 2 - 8 - upRows * LEAD;
  for (const tie of model.ties) {
    const [a, b] = [at.get(tie.from), at.get(tie.to)];
    if (!a || !b) continue;
    const words = (wide: number): { line: string; bold: boolean }[] => [...wrap(tie.title, wide, true).map((line) => ({ line, bold: true })), ...wrap(tie.words, wide, false).map((line) => ({ line, bold: false }))];
    const ring = (x: number, y: number): void =>
      void out.push({ kind: "ring", points: Array.from({ length: 16 }, (_unused, step) => ({ x: (x + D.tieRing * Math.cos((step / 16) * Math.PI * 2)) * k, y: (y + D.tieRing * Math.sin((step / 16) * Math.PI * 2)) * k })), widthPt: pt(D.cable * 1.6), fill: "#ffffff", group: tie.key });
    if (Math.abs(a.cy - b.cy) > 0.01) {
      // A stacked outside end: out of the node's side, past the bar's end, up, and into the box.
      if (!stacked) continue;
      const [low, high] = a.cy > b.cy ? [a, b] : [b, a];
      const level = Math.round((low.cy - high.cy) / stackStep);
      const y0 = low.cy - 8 * level;
      const xe = barR + 4 + 8 * level;
      const xLow = low.cx + D.icon / 2 + D.tieGap;
      const xHigh = high.cx - D.icon / 2 - D.tieGap;
      const intoBox = (a.cy > b.cy ? b : a) === b;
      link(tie.key, "cable", xLow + (intoBox ? 0 : D.arrowL), y0, xe, y0);
      link(tie.key, "cable", xe, y0, xe, high.cy);
      const mid = (xe + xHigh) / 2;
      link(tie.key, "cable", xe, high.cy, mid - D.tieRing, high.cy);
      link(tie.key, "cable", mid + D.tieRing, high.cy, xHigh - (intoBox ? D.arrowL : 0), high.cy);
      if (intoBox) arrow(tie.key, xHigh, high.cy, 1);
      else arrow(tie.key, xLow, y0, -1);
      ring(mid, high.cy);
      const rows = words(xHigh - xe - 8);
      rows.forEach((one, index) => text(tie.key, mid, high.cy - D.tieRing - 5 - (rows.length - 1 - index) * LEAD, one.line, one.bold));
      continue;
    }
    const dir: 1 | -1 = b.cx > a.cx ? 1 : -1;
    const y = a.cy;
    const x1 = a.cx + dir * (D.icon / 2 + D.tieGap);
    const x2 = b.cx - dir * (D.icon / 2 + D.tieGap);
    const mid = (x1 + x2) / 2;
    link(tie.key, "cable", x1, y, mid - dir * D.tieRing, y);
    link(tie.key, "cable", mid + dir * D.tieRing, y, x2 - dir * D.arrowL, y);
    arrow(tie.key, x2, y, dir);
    out.push({ kind: "ring", points: Array.from({ length: 16 }, (_unused, step) => ({ x: (mid + D.tieRing * Math.cos((step / 16) * Math.PI * 2)) * k, y: (y + D.tieRing * Math.sin((step / 16) * Math.PI * 2)) * k })), widthPt: pt(D.cable * 1.6), fill: "#ffffff", group: tie.key });
    const callout = callouts.find((one) => one.tie === tie);
    if (callout) {
      // Over the bar: the words above the names, and a leader down to the ring, between the two names.
      const base = labelTop - 14;
      callout.rows.forEach((one, index) => text(tie.key, mid, base - (callout.rows.length - 1 - index) * LEAD, one.line, one.bold));
      link(tie.key, "cable", mid, base + 4, mid, y - D.tieRing);
    } else {
      // Under the bar: the words sit in the clear band between the bar and the line.
      // Clear of the runs that rise to the ends stacked above this one.
      const from = stacked && past.some((node) => node.key === tie.from || node.key === tie.to) ? barR + 4 + 8 * past.length : Math.min(x1, x2);
      const wide = Math.max(x1, x2) - from - 6;
      const rows = [...wrap(tie.title, wide, true).map((line) => ({ line, bold: true })), ...wrap(tie.words, wide, false).map((line) => ({ line, bold: false }))];
      const at = (from + Math.max(x1, x2)) / 2;
      rows.forEach((one, index) => text(tie.key, at, y - D.tieRing - 5 - (rows.length - 1 - index) * LEAD, one.line, one.bold));
    }
  }

  // The bar last, over the ends of the runs that land on it.
  if (cellRoots.length > 0) {
    // The cell cloud: where the bar would be on a job all on cell, else over the cell gear past the bar's end.
    const roots = cellRoots.map((node) => at.get(node.key)!.cx);
    const cx = cellular ? (barL + barR) / 2 : (Math.min(...roots) + Math.max(...roots)) / 2;
    link("cell", "cell", cx, barY + D.cloudRy - 3, cx, busY);
    link("cell", "cell", Math.min(cx, ...roots), busY, Math.max(cx, ...roots), busY);
    out.push({ kind: "ring", points: cloudRing(cx * k, barY * k, D.cloudRx * k, D.cloudRy * k), widthPt: pt(D.outline * 1.6), fill: "#ffffff", group: "cell" });
    ["Cellular", "Network", "(LTE)"].forEach((line, index) => text("cell", cx, barY - LEAD + 2 + index * LEAD, line, true));
    model.cloud.forEach((line, index) => text("cell", cx, barY - D.cloudRy - 8 - (model.cloud.length - 1 - index) * LEAD, line, false));
  }
  if (!cellular) {
    out.push({ kind: "ring", points: pillRing(barL * k, (barY - D.barH / 2) * k, barW * k, D.barH * k), widthPt: pt(D.outline * 1.6), fill: INK_FILL[style].bar, group: "lan" });
    text("lan", (barL + barR) / 2, barY + T * 0.36, model.lanLabel, true);
  }
  return { items: out, fillW: frameW / (total + D.margin * 2), fillH: frameH / (up + down + top + 20), tall: up + down + top + 20, flex: (model.above.length > 0 ? D.rise : 0) + D.drop + 80 * (levels - 1) };
}

/** A bar with round ends, as SEC-D01 draws the LAN. */
function pillRing(x: number, y: number, w: number, h: number): { x: number; y: number }[] {
  const r = h / 2;
  const points: { x: number; y: number }[] = [];
  const steps = 10;
  for (let step = 0; step <= steps; step += 1) {
    const angle = -Math.PI / 2 + (Math.PI * step) / steps;
    points.push({ x: x + w - r + r * Math.cos(angle), y: y + r + r * Math.sin(angle) });
  }
  for (let step = 0; step <= steps; step += 1) {
    const angle = Math.PI / 2 + (Math.PI * step) / steps;
    points.push({ x: x + r + r * Math.cos(angle), y: y + r + r * Math.sin(angle) });
  }
  return points;
}

/** A cloud: round lobes around an oval, as Visio's cloud shape. */
function cloudRing(cx: number, cy: number, rx: number, ry: number): { x: number; y: number }[] {
  const lobes = 9;
  const points: { x: number; y: number }[] = [];
  const on = (angle: number, grow = 1) => ({ x: cx + rx * 0.86 * grow * Math.cos(angle), y: cy + ry * 0.82 * grow * Math.sin(angle) });
  for (let lobe = 0; lobe < lobes; lobe += 1) {
    const a0 = (lobe / lobes) * Math.PI * 2;
    const a1 = ((lobe + 1) / lobes) * Math.PI * 2;
    const from = on(a0);
    const to = on(a1);
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const r = Math.hypot(to.x - from.x, to.y - from.y) / 2;
    const start = Math.atan2(from.y - mid.y, from.x - mid.x);
    // The half circle on the outer side of the chord.
    for (let step = 0; step < 8; step += 1) {
      const angle = start + (Math.PI * step) / 8;
      points.push({ x: mid.x + r * Math.cos(angle), y: mid.y + r * Math.sin(angle) });
    }
  }
  return points;
}
