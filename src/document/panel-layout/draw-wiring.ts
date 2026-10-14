import { portText, type Landing } from "./build.ts";
import { Ink, PT, W, widthOf } from "./draw-kit.ts";
import { terminationRows } from "./terminals.ts";

/**
 * Typical Terminations: Schneider's small terminal block wiring picture on
 * the panel sheet, one per door typical on the panel. Panel terminals on the
 * left, the device terminals at the door on the right, each conductor a line
 * named with its cable code and colour, grouped by cable.
 */

const ROW = 0.2;

/** A Mercury input's two screws both print its name and have no + or −; say so under the list (UI audit 11). */
const SCREW_NOTE = "Each input has two screws and no + or –. Land one wire on each.";
const twoScrews = (rows: readonly { panel: string }[]): boolean => rows.some((r) => / IN\d+ \(1st\)$/.test(r.panel));

/**
 * A terminal's minus as one sign: Mercury's "D0/DAT/TR-" printed a hyphen
 * beside "Card Reader Power –" (Schneider fidelity audit). A hyphen that ends
 * a terminal name, or a part of one ("TR-/"), is its minus, so it prints as "–".
 */
export function minusSign(name: string): string {
  return name.replace(/([A-Za-z0-9)])-(?=$|\s|\/|,)/g, "$1–");
}

/** A title's second line when the diagram sits in a narrow column (bughunt 27): the door and its port. */
const SPLIT = 0.18;

/** "Typical Terminations: Door Type A6" and "(100, AC62 Door 1)": one line, or two in a narrow column. */
function titleLines(landing: Landing, split: boolean): string[] {
  const t = landing.door.typical;
  const head = `Typical Terminations: ${landing.door.gateway ? "Gateway" : "Door"} Type ${t ? `${t.family}${t.number}` : ""}`;
  const tail = `(${landing.door.name}, ${landing.board?.product.model ?? ""} ${portText(landing)})`;
  return split ? [head, tail] : [`${head} ${tail}`];
}

/** Height the diagram for this door takes; `split`, its title on two lines. */
export function wiringHeight(landing: Landing, split = false): number {
  const rows = terminationRows(landing);
  const cables = new Set(rows.map((r) => r.cable)).size;
  return rows.length === 0 ? 0 : 0.62 + (split ? SPLIT : 0) + rows.length * ROW + cables * 0.08 + (twoScrews(rows) ? ROW : 0);
}

/** The panel side's width and the conductors' length, in a column `width` wide. */
function spans(rows: readonly { panel: string }[], width: number): { leftW: number; line: number } {
  return { leftW: Math.min(width * 0.32, Math.max(1.4, ...rows.map((r) => widthOf(r.panel, PT.small) + 0.15))), line: Math.min(2.8, width * 0.3) };
}

/** Width the diagram takes drawn `width` wide: its title, or its panel side, conductors and door words. */
export function wiringWidth(landing: Landing, width: number, split = false): number {
  const rows = terminationRows(landing);
  if (rows.length === 0) return 0;
  const { leftW, line } = spans(rows, width);
  const words = Math.max(widthOf("At the door", PT.small), ...rows.map((r) => widthOf(minusSign(r.field), PT.small)));
  return Math.max(leftW + line + 0.1 + words, ...titleLines(landing, split).map((one) => widthOf(one, PT.head, true)));
}

export function drawWiring(ink: Ink, landing: Landing, x: number, y: number, width: number, split = false): number {
  const rows = terminationRows(landing);
  if (rows.length === 0) return y;
  titleLines(landing, split).forEach((one, i) => ink.text(x, y + 0.2 + i * SPLIT, one, PT.head, { bold: true }));
  if (split) y += SPLIT;
  const { leftW, line } = spans(rows, width);
  const lineX1 = x + leftW;
  const lineX2 = lineX1 + line;
  ink.text(x, y + 0.42, "At the panel", PT.small, { italic: true });
  ink.text(lineX2 + 0.1, y + 0.42, "At the door", PT.small, { italic: true });
  let cy = y + 0.62;
  let last = "";
  const top = cy - 0.12;
  for (const r of rows) {
    if (last && r.cable !== last) cy += 0.08;
    last = r.cable;
    const spare = r.panel === "Spare" || r.panel === "Not landed";
    ink.text(lineX1 - 0.08, cy + 0.04, minusSign(r.panel), PT.small, { anchor: "end", italic: spare });
    if (!spare) ink.prims.push({ t: "circle", cx: lineX1, cy, r: 0.035, sw: W.thin, fill: "#ffffff" });
    // The conductor breaks for its words, as Schneider sets them; a line through them reads as struck out.
    const label = `${r.cable} ${r.color}`;
    const mid = (lineX1 + lineX2) / 2;
    const gap = widthOf(label, PT.small) / 2 + 0.05;
    ink.line(lineX1 + 0.035, cy, mid - gap, cy, W.thin, spare ? [2, 2] : undefined);
    ink.line(mid + gap, cy, lineX2 - 0.035, cy, W.thin, spare ? [2, 2] : undefined);
    ink.prims.push({ t: "circle", cx: lineX2, cy, r: 0.035, sw: W.thin, fill: "#ffffff" });
    ink.text(mid, cy + 0.035, label, PT.small, { anchor: "middle" });
    ink.text(lineX2 + 0.1, cy + 0.04, minusSign(r.field), PT.small);
    cy += ROW;
  }
  // The panel's side in one box, as the board's terminal strip.
  ink.rect(x - 0.05, top, leftW + 0.05, cy - top - 0.06, W.thin, { dash: [3, 2] });
  if (twoScrews(rows)) {
    ink.text(x, cy + 0.1, SCREW_NOTE, PT.small, { italic: true });
    cy += ROW;
  }
  return cy + 0.05;
}
