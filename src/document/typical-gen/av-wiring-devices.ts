import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { jack, openTerminal, TERMINAL_R } from "./symbols.ts";
import { placeSymbol } from "./symbols/index.ts";
import { avTerminalText, type AvSlot } from "./av-wiring-layout.ts";
import type { PartSpec } from "./types.ts";

/**
 * AV device boxes, drawn the way SE-011 draws a device (0.5 pt box, terminals
 * as open circles on the top edge, names sideways in Arial, the device name
 * under the box) plus Bogen's own art inside: the T725 transformer and the
 * cone speaker in speakers and horns, the attenuator knob in attenuators,
 * and an RJ45 jack for network devices.
 */

const WORDS = { font: "arial" } as const;
/** Art sits this far under the deepest terminal name. */
const ART_GAP = pt(4);
const COIL_H = pt(27);

/** Depth taken by the sideways terminal names, from the box top. */
export function namesDepth(slot: AvSlot): number {
  const widths = slot.terminals.map((t) => textWidth(avTerminalText(t), TEXT.body, WORDS));
  return widths.length ? Math.max(...widths) + SE.termTextTop : 0;
}

/** Analog speakers and horns carry a line transformer (they have a tap); IP speakers have their own amplifier. */
const hasCoil = (p: PartSpec) => (p.kind === "speaker" || p.kind === "horn") && p.tapWatts !== undefined;
const isSpeaker = (p: PartSpec) => p.kind === "speaker" || p.kind === "horn";

export function avBoxHeight(slot: AvSlot): number {
  const p = slot.part;
  const art = hasCoil(p) ? COIL_H + pt(6) : p.kind === "attenuator" || isSpeaker(p) ? pt(26) : 0;
  return Math.max(SE.deviceH, namesDepth(slot) + (art ? ART_GAP + art : pt(1)));
}

/** The words under a box: its name (wrapped to the box), "(by others)", and the tap a speaker is set to. */
export function nameLines(slot: AvSlot): string[] {
  const p = slot.part;
  const words = p.nameLines ? [...p.nameLines] : wrap(p.label, TEXT.name, slot.box.w + pt(3) + 1e-6);
  if (p.byOthers) words.push("(by others)");
  if (p.tapWatts !== undefined) words.push(`Tap: ${wattText(p.tapWatts)}`);
  // The box note (an end-of-line setting, say) goes under the name.
  if (p.boxNote) words.push(...wrap(p.boxNote, TEXT.name, slot.box.w + pt(24)));
  return words;
}

/** 0.5 -> "1/2 W", 0.125 -> "1/8 W", 7.5 -> "7.5 W". */
export function wattText(w: number): string {
  const frac: Record<string, string> = { "0.125": "1/8", "0.25": "1/4", "0.5": "1/2" };
  return `${frac[String(w)] ?? String(w)} W`;
}

export function drawAvDevice(slot: AvSlot, top: number): Prim[] {
  const { part, box } = slot;
  const h = avBoxHeight(slot);
  const out: Prim[] = [{ t: "rect", x: box.x, y: top, w: box.w, h, sw: WEIGHT.box, tag: `device:${part.id}` }];
  for (const t of slot.terminals) {
    const x = slot.pins.get(t.name)!;
    const cy = top + SE.pitch / 2;
    out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
    out.push(...openTerminal(x, cy));
    out.push({ t: "text", x: x + SE.termTextDx, y: top + SE.termTextTop, s: avTerminalText(t), size: TEXT.body, rot: -90, anchor: "end", font: "arial", tag: "terminalName" });
  }
  if (slot.jackX !== undefined) {
    const jy = top + pt(20);
    out.push({ ...jack(slot.jackX, jy), tag: "jack" });
    out.push({ t: "text", x: slot.jackX, y: jy + pt(15), s: "RJ45", size: TEXT.body, anchor: "middle", font: "arial", tag: "jackName" });
  }
  out.push(...art(slot, top));
  nameLines(slot).forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: top + h + SE.nameGap + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "deviceName" }),
  );
  return out;
}

/** Bogen's art under the terminal names: transformer and speaker, or the attenuator knob. */
function art(slot: AvSlot, top: number): Prim[] {
  const { part, box } = slot;
  const y = top + namesDepth(slot) + ART_GAP;
  const left = slot.jackX !== undefined ? slot.jackX + pt(13.5) : box.x;
  const room = box.x + box.w - left;
  if (hasCoil(part)) {
    // T725 origin sits 4 pt right of the primary coil's left edge; the speaker's origin is its front flange.
    const cx = left + room / 2;
    return [
      ...placeSymbol("bogenT725", cx - pt(10), y, { tag: "art:transformer" }),
      ...placeSymbol("bogenSpeakerIcon", cx + pt(15), y + COIL_H / 2, { tag: "art:speaker" }),
    ];
  }
  if (isSpeaker(part)) return placeSymbol("bogenSpeakerIcon", left + room / 2 + pt(5), y + pt(12), { tag: "art:speaker" });
  if (part.kind === "attenuator") return placeSymbol("bogenAttenuatorDial", left + room / 2, y + pt(12), { tag: "art:dial" });
  return [];
}
