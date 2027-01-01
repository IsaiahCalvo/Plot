import { TEXT, WEIGHT, pt, textWidth, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { jack, openTerminal, TERMINAL_R } from "./symbols.ts";
import { terminalLabel, terminalTextDepth } from "./wiring-layout.ts";
import type { PartSpec, Terminal } from "./types.ts";

/**
 * A plug-in device's wiring box that prints every port as the maker does:
 * each jack a square with its printed name under it (HALO 3C: IN, OUT), then
 * the screw terminals in their printed block, in the maker's order, left to
 * right. Used when a jack device has more than one jack, or asks for its
 * terminal block or all its terminals; a one-jack device keeps SE-011's single
 * blank jack. A cord lands on the jack its cable names (CableSpec.plugJack).
 */

const JACK = pt(18);
const PAD = pt(6);
const JACK_GAP = pt(6);
const BLOCK_GAP = pt(9);
/** Jack centre under the box top (SE-011's single jack: two pitches). */
const JACK_Y = SE.pitch * 2;
/** The jack's name: baseline 6.5 pt under the jack. */
const NAME_Y = JACK_Y + JACK / 2 + pt(6.5);
const WORDS = { font: "arial" } as const;

const isPort = (t: Terminal) => !!t.jack && t.jack !== "cord";

export function isPortPanel(part: PartSpec): boolean {
  if (!part.internals?.some((i) => i.kind === "jack")) return false;
  const jacks = part.terminals.filter(isPort);
  return jacks.length > 0 && part.terminals.length > 1 && (!!part.terminalBlocks || !!part.showAllTerminals || jacks.length > 1);
}

const jackName = (t: Terminal) => t.text ?? t.name;

/** Box width and each terminal's x from the box's left edge. */
export function portPanelLayout(part: PartSpec): { w: number; pins: Map<string, number> } {
  const pins = new Map<string, number>();
  let x = PAD;
  const jacks = part.terminals.filter(isPort);
  jacks.forEach((t, i) => {
    const cell = Math.max(JACK, textWidth(jackName(t), TEXT.body, WORDS));
    if (i > 0) x += JACK_GAP;
    pins.set(t.name, x + cell / 2);
    x += cell;
  });
  const screws = part.terminals.filter((t) => !isPort(t));
  screws.forEach((t, i) => {
    x += i === 0 ? BLOCK_GAP + SE.pitch / 2 : t.blockStart ? 2 * SE.pitch : SE.pitch;
    pins.set(t.name, x);
  });
  if (screws.length) x += SE.pitch / 2;
  return { w: x + PAD, pins };
}

export function portPanelHeight(part: PartSpec): number {
  const screws = part.terminals.filter((t) => !isPort(t));
  const depth = terminalTextDepth(screws, !!part.terminalBlocks);
  return Math.max(SE.deviceH, NAME_Y + pt(4), depth + pt(1));
}

/** The jacks with their names and the screw block, inside a box drawn by the caller. */
export function drawPortPanel(part: PartSpec, pins: Map<string, number>, wired: Set<string> | undefined, top: number): Prim[] {
  const out: Prim[] = [];
  const blocks = !!part.terminalBlocks;
  const runs: number[][] = [];
  for (const t of part.terminals) {
    const x = pins.get(t.name);
    if (x === undefined) continue;
    if (isPort(t)) {
      out.push({ ...jack(x, top + JACK_Y, JACK), tag: `jack:${part.id}:${t.name}` });
      out.push({ t: "text", x, y: top + NAME_Y, s: jackName(t), size: TEXT.body, anchor: "middle", font: "arial", tag: "terminalName" });
      continue;
    }
    if (t.blockStart || !runs.length) runs.push([]);
    runs[runs.length - 1]!.push(x);
    const cy = top + (blocks ? SE.blockPinY : SE.pitch / 2);
    if (wired?.has(t.name)) out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
    out.push(...openTerminal(x, cy));
    out.push({ t: "text", x: x + SE.termTextDx, y: top + (blocks ? SE.blockTextTop : SE.termTextTop), s: terminalLabel(t.text ?? t.name, t.pin), size: TEXT.body, rot: -90, anchor: "end", font: blocks ? "calibri" : "arial", tag: "terminalName" });
  }
  if (blocks) {
    for (const xs of runs) {
      out.push({ t: "rect", x: Math.min(...xs) - SE.pitch / 2, y: top + SE.blockTop, w: Math.max(...xs) - Math.min(...xs) + SE.pitch, h: SE.blockH, sw: WEIGHT.thin, tag: "terminalBlock" });
    }
  }
  return out;
}
