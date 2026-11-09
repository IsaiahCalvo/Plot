import { boldWidthIn, regularWidthIn } from "../print-text.ts";
import type { SymbolKey, SymbolStyle } from "../plan-symbols.ts";
import { unitsFor, U } from "../riser/riser-geom.ts";
import type { DiagramModel, DiagramNode, LinkKind } from "./diagram-model.ts";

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
} as const;

export const LINK_WORDS: Readonly<Record<LinkKind, string>> = {
  network: "Physical Network Connection",
  cable: "Physical Other Cable Connection",
  wireless: "Wireless Connection",
};

const INK_FILL: Readonly<Record<SymbolStyle, { bar: string; wall: string }>> = {
  edc: { bar: "#bcd3ea", wall: "#e9b9a6" },
  line: { bar: "#e2e2e2", wall: "#ffffff" },
};

type Placed = { readonly node: DiagramNode; readonly cx: number; readonly cy: number; readonly children: readonly Placed[]; readonly leaves: number; readonly label: Label };
type Label = { readonly name: readonly string[]; readonly lines: readonly string[]; /** Under the symbol, or to the right of the line that drops from it. */ readonly side: boolean };

const leavesOf = (node: DiagramNode): number => Math.max(1, node.children.reduce((sum, child) => sum + leavesOf(child), 0));
const depthOf = (node: DiagramNode): number => 1 + Math.max(0, ...node.children.map(depthOf));
const kindsOf = (node: DiagramNode): LinkKind[] => [node.link, ...node.children.flatMap(kindsOf)];

export function diagramItems(model: DiagramModel, style: SymbolStyle, viewW: number, viewH: number): DiagramItem[] {
  const u = unitsFor(viewW, viewH);
  const k = u.k;
  const pt = (size: number): number => u.pt(size);
  const widthU = (value: string, bold: boolean): number => (bold ? boldWidthIn(value, pt(D.text)) : regularWidthIn(value, pt(D.text))) / k;
  const wrap = (value: string, maxU: number, bold: boolean): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of value.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && widthU(next, bold) > maxU) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  };
  const out: DiagramItem[] = [];
  const text = (group: string, x: number, y: number, value: string, bold: boolean, anchor: "start" | "middle" = "middle", size: number = D.text): void =>
    void out.push({ kind: "text", x: x * k, y: y * k, text: value, sizePt: pt(size), bold, anchor, group });
  const link = (group: string, kind: LinkKind, x1: number, y1: number, x2: number, y2: number): void =>
    void out.push({ kind: "line", x1: x1 * k, y1: y1 * k, x2: x2 * k, y2: y2 * k, widthPt: pt(D[kind]), ...(kind === "wireless" ? { dash: [D.wirelessDash[0] * k, D.wirelessDash[1] * k] as const } : {}), group });
  const figure = (group: string, node: DiagramNode, cx: number, cy: number): void => void out.push({ kind: "figure", figure: node.figure, style: node.style, cx: cx * k, cy: cy * k, size: D.icon * k, group });

  // Across: the WAN, the bar over its nodes, then the systems that stand apart from the network.
  const frameW = viewW / k;
  const frameH = viewH / k;
  const under = model.below.reduce((sum, node) => sum + leavesOf(node), 0);
  const slots = Math.max(under, model.above.length, 2);
  const apartLeaves = model.apart.reduce((sum, node) => sum + leavesOf(node), 0);
  const wanW = model.cloud.length > 0 ? D.wan : 0;
  const apartGap = apartLeaves > 0 ? 40 : 0;
  const room = frameW - D.margin * 2 - wanW - 40 - apartGap;
  const pitch = Math.max(D.minPitch, Math.min(D.pitch, room / (slots + apartLeaves)));
  const barW = slots * pitch + 40;
  const total = wanW + barW + apartGap + apartLeaves * pitch;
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
  const up = model.above.length > 0 ? D.rise + D.icon / 2 + 8 + upRows * D.lead : D.wallH / 2 + 22;
  const steps: number[] = [D.drop];
  for (let level = 1; level < levels; level += 1) {
    const rows = Math.max(0, ...rowsAt([...model.below, ...model.apart], 0, level - 1));
    steps.push(steps[level - 1]! + Math.max(80, D.icon + 16 + rows * D.lead + 14));
  }
  const down = steps.at(-1)! + D.icon / 2 + 10 + leafRows([...model.below, ...model.apart]) * D.lead;
  const legendRows = [...new Set<LinkKind>(["network", ...[...model.below, ...model.apart].flatMap((node) => node.children.flatMap(kindsOf))])];
  const legendH = 34 + legendRows.length * D.legendRow;
  // The bar sits where SEC-D01's does unless the job's own tree needs the room above or below it.
  const top = x0 < D.legendX + D.legendW + 10 ? D.legendY + legendH + 12 : 24;
  const barY = Math.max(top + up, Math.min(D.barY, frameH - 20 - down));
  const cyOf = steps.map((step) => barY + step);

  // The legend, as SEC-D01 sets it: a title over a rule, then one sample line per kind drawn.
  out.push({ kind: "box", x: D.legendX * k, y: D.legendY * k, w: D.legendW * k, h: legendH * k, widthPt: pt(D.outline), group: "legend" });
  text("legend", D.legendX + 6, D.legendY + 12, "Legend", true, "start", 7);
  out.push({ kind: "line", x1: D.legendX * k, y1: (D.legendY + 17) * k, x2: (D.legendX + D.legendW) * k, y2: (D.legendY + 17) * k, widthPt: pt(D.outline), group: "legend" });
  legendRows.forEach((kind, index) => {
    const y = D.legendY + 31 + index * D.legendRow;
    link("legend", kind, D.legendX + 8, y - 1.8, D.legendX + 68, y - 1.8);
    text("legend", D.legendX + 74, y, LINK_WORDS[kind], true, "start");
  });

  // The WAN cloud, its firewall, and the run into the bar.
  if (wanW > 0) {
    const cx = x0 + D.cloudRx;
    const wallX = x0 + D.cloudRx * 2 + 22;
    link("wan", "network", cx + D.cloudRx - 4, barY, barL + 4, barY);
    out.push({ kind: "ring", points: cloudRing(cx * k, barY * k, D.cloudRx * k, D.cloudRy * k), widthPt: pt(D.outline * 1.6), fill: "#ffffff", group: "wan" });
    ["Wide Area", "Network", "(WAN)"].forEach((line, index) => text("wan", cx, barY - D.lead + 2 + index * D.lead, line, true));
    model.cloud.forEach((line, index) => text("wan", cx, barY + D.cloudRy + 14 + index * D.lead, line, false));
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
  const upPitch = Math.max(pitch, Math.min(160, (slots * pitch) / Math.max(1, model.above.length)));
  model.above.forEach((node, index) => {
    const cx = (barL + barR) / 2 + (index - (model.above.length - 1) / 2) * upPitch;
    const cy = barY - D.rise;
    link(node.key, "network", cx, cy + D.icon / 2, cx, barY - D.barH / 2);
    figure(node.key, node, cx, cy);
    const label = aboveLabels[index]!;
    const rows = [...label.name.map((line) => ({ line, bold: true })), ...label.lines.map((line) => ({ line, bold: false }))];
    rows.forEach((row, at) => text(node.key, cx, cy - D.icon / 2 - 8 - (rows.length - 1 - at) * D.lead, row.line, row.bold));
  });

  // Under the bar, and past its end for the systems that stand apart.
  const draw = (placed: Placed, parent: Placed | null): void => {
    const { node, cx, cy } = placed;
    const top = cy - D.icon / 2;
    const bottom = cy + D.icon / 2;
    if (!parent && model.below.includes(node)) link(node.key, "network", cx, barY + D.barH / 2, cx, top);
    figure(node.key, node, cx, cy);
    const rows = [...placed.label.name.map((line) => ({ line, bold: true })), ...placed.label.lines.map((line) => ({ line, bold: false }))];
    rows.forEach((row, at) => (placed.label.side ? text(node.key, cx + 6, bottom + 9 + at * D.lead, row.line, row.bold, "start") : text(node.key, cx, bottom + 9 + at * D.lead, row.line, row.bold)));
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
  let left = barL + 20 + ((slots - under) * pitch) / 2;
  for (const node of model.below) {
    const placed = place(node, left, cyOf, 0);
    left += placed.leaves * pitch;
    draw(placed, null);
  }
  left = barR + apartGap;
  for (const node of model.apart) {
    const placed = place(node, left, cyOf, 0);
    left += placed.leaves * pitch;
    draw(placed, null);
  }

  // The bar last, over the ends of the runs that land on it.
  out.push({ kind: "ring", points: pillRing(barL * k, (barY - D.barH / 2) * k, barW * k, D.barH * k), widthPt: pt(D.outline * 1.6), fill: INK_FILL[style].bar, group: "lan" });
  text("lan", (barL + barR) / 2, barY + D.text * 0.36, model.lanLabel, true);
  return out;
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
