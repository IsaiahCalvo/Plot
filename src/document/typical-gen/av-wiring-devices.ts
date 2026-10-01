import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { jack, openTerminal, TERMINAL_R } from "./symbols.ts";
import { clipArt } from "./av-wiring-draw.ts";
import { placeSymbol } from "./symbols/index.ts";
import { avTerminalText, isJack, type AvSlot } from "./av-wiring-layout.ts";
import type { PartSpec, Terminal } from "./types.ts";

/**
 * AV device boxes, drawn the way SE-011 draws a device (0.5 pt box, screw
 * terminals as open circles on the top edge, names sideways in Arial, the
 * device name under the box). Flying leads (AT35A) have no screw: the lead
 * leaves the box and is spliced, so only its words are printed. Jacks are
 * squares with the word the product prints under them (ETHERNET, FXS/FXO,
 * POWER). Bogen's art sits under the names: the T725 transformer wired from
 * COM and the tap to its primary and from its secondary to the cone, and the
 * attenuator knob.
 */

const WORDS = { font: "arial" } as const;
const ART_GAP = pt(4);
const COIL_H = pt(27);
/** Jack square side and its centre under the box top. */
const JACK_S = pt(13.5);
const JACK_Y = pt(12);

const isLead = (t: Terminal) => !!t.lead && !t.jack;
const named = (slot: AvSlot) => slot.terminals.filter((t) => !isJack(t));

/** Names start lower under a shorting clip, which rings the screws. */
const textTop = (slot: AvSlot) => SE.termTextTop + (slot.part.clip ? pt(1.2) : 0);

/** Depth taken by the sideways terminal names, from the box top. */
export function namesDepth(slot: AvSlot): number {
  const widths = named(slot).map((t) => textWidth(avTerminalText(t), TEXT.body, WORDS));
  return widths.length ? Math.max(...widths) + textTop(slot) : 0;
}

/** Analog speakers and horns carry a line transformer (they have a tap); IP speakers have their own amplifier. */
const hasCoil = (p: PartSpec) => p.kind === "speaker" && p.tapTerminal !== undefined;
const isSpeaker = (p: PartSpec) => p.kind === "speaker" || p.kind === "horn";

/** Printed strip names under the terminal names (UTI1 "AUX CONTACT", "TONES"): each strip's name centred under its screws. */
function stripNames(slot: AvSlot, top: number): Prim[] {
  const ts = named(slot);
  const out: Prim[] = [];
  ts.forEach((t, k) => {
    if (!t.strip) return;
    let e = k;
    while (e + 1 < ts.length && !ts[e + 1]!.strip && !ts[e + 1]!.blockStart) e++;
    const x = (slot.pins.get(t.name)! + slot.pins.get(ts[e]!.name)!) / 2;
    // The AUX CONTACT name goes under the relay drawn below its screws, which are wired down to it.
    const under = t.name === "NC" && hasRelay(slot) ? ART_GAP + RELAY_H : 0;
    out.push({ t: "text", x, y: top + namesDepth(slot) + pt(6) + under, s: t.strip, size: TEXT.body, anchor: "middle", font: "arial", tag: "stripName" });
  });
  return out;
}

const STRIP_H = pt(8);
const RELAY_H = pt(12);
const hasRelay = (slot: AvSlot) => slot.pins.has("NC") && slot.pins.has("AUXCOM") && slot.pins.has("NO");
const hasStrips = (slot: AvSlot) => named(slot).some((t) => !!t.strip);

export function avBoxHeight(slot: AvSlot): number {
  const p = slot.part;
  const art = hasCoil(p) ? COIL_H + pt(6) : p.kind === "attenuator" || isSpeaker(p) ? pt(26) : hasRelay(slot) ? RELAY_H + pt(4) : 0;
  const jacks = slot.jacks.size ? JACK_Y + JACK_S / 2 + pt(10) : 0;
  return Math.max(SE.deviceH, namesDepth(slot) + (hasStrips(slot) ? STRIP_H : 0) + (art ? ART_GAP + art : pt(1)), jacks);
}

/** The words under a box: its name (wrapped to the box), "(by others)", the tap and the box note. */
export function nameLines(slot: AvSlot): string[] {
  const p = slot.part;
  const words = p.nameLines ? [...p.nameLines] : wrap(p.label, TEXT.name, slot.box.w + pt(3) + 1e-6);
  if (p.byOthers) words.push("(by others)");
  if (p.tapText) words.push(p.tapText);
  if (p.boxNote) words.push(...wrap(p.boxNote, TEXT.name, slot.box.w + pt(24)));
  return words;
}

/** Plug end of a cord above a jack: the top of the plug, where the cord comes in. */
export const plugTop = (devTop: number) => devTop - pt(4.5) - pt(18);

export function drawAvDevice(slot: AvSlot, top: number, nameTop?: number): Prim[] {
  const { part, box } = slot;
  const h = avBoxHeight(slot);
  const out: Prim[] = [{ t: "rect", x: box.x, y: top, w: box.w, h, sw: WEIGHT.box, tag: `device:${part.id}` }];
  for (const t of slot.terminals) {
    if (isJack(t)) {
      const x = slot.jacks.get(t.name)!;
      if (t.jack === "cord") continue;
      out.push({ ...jack(x, top + JACK_Y, JACK_S), tag: "jack" });
      out.push({ t: "text", x, y: top + JACK_Y + JACK_S / 2 + pt(6), s: t.text ?? t.name, size: TEXT.body, anchor: "middle", font: "arial", tag: "jackName" });
      continue;
    }
    const x = slot.pins.get(t.name)!;
    if (!isLead(t)) {
      const cy = top + SE.pitch / 2;
      out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
      out.push(...openTerminal(x, cy));
    }
    out.push({ t: "text", x: x + SE.termTextDx, y: top + textTop(slot), s: avTerminalText(t), size: TEXT.body, rot: -90, anchor: "end", font: "arial", tag: "terminalName" });
  }
  out.push(...stripNames(slot, top), ...art(slot, top));
  // A factory shorting clip ringing two screws (TPU60B COM and GND).
  if (part.clip) {
    // Named on a short leader to its right, at the screw row.
    const [a, c] = [slot.pins.get(part.clip[0])!, slot.pins.get(part.clip[1])!];
    const cy = top + SE.pitch / 2;
    const r = Math.max(a, c) + TERMINAL_R + pt(0.7);
    out.push(clipArt(a, c, cy));
    out.push({ t: "line", x1: r, y1: cy, x2: r + pt(3.5), y2: cy, w: WEIGHT.thin, tag: "clipLeader" });
    out.push({ t: "text", x: r + pt(4.5), y: cy + pt(1.75), s: "Shorting Clip", size: TEXT.body, font: "arial", tag: "clipName" });
  }
  const nt = nameTop ?? top + h;
  nameLines(slot).forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: nt + SE.nameGap + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "deviceName" }),
  );
  return out;
}

/** Bogen's art under the terminal names: transformer and speaker, a lone speaker, or the attenuator knob. */
function art(slot: AvSlot, top: number): Prim[] {
  const { part, box } = slot;
  const y = top + namesDepth(slot) + (hasStrips(slot) && !hasRelay(slot) ? STRIP_H : 0) + ART_GAP;
  const jackRight = Math.max(box.x, ...[...slot.jacks.values()].map((x) => x + pt(10)));
  const left = jackRight;
  const room = box.x + box.w - left;
  if (hasCoil(part)) {
    // Bogen's T725 right of the two screws in use: the tap (left) to the primary's bottom lead,
    // COM (right) to its top lead, each leaving its screw sideways so no wire runs through a name.
    const com = slot.pins.get("COM")!;
    const tap = slot.pins.get(part.tapTerminal!)!;
    const lx = Math.max(com, tap) + pt(8);
    const ox = lx + 0.03993;
    const sx = ox + pt(25);
    const sy = y + COIL_H / 2;
    const cy = top + SE.pitch / 2;
    const wire = (pts: [number, number][]): Prim => ({ t: "poly", pts, w: WEIGHT.wire, tag: "art:lead" });
    const out = [...placeSymbol("bogenT725", ox, y, { tag: "art:transformer" }), ...placeSymbol("bogenSpeakerIcon", sx, sy, { tag: "art:speaker" })];
    const [l, r] = tap < com ? [tap, com] : [com, tap];
    out.push(wire([[r + TERMINAL_R, cy], [r + pt(4), cy], [r + pt(4), y], [lx, y]]));
    out.push(wire([[l - TERMINAL_R, cy], [l - pt(4), cy], [l - pt(4), y + COIL_H], [lx, y + COIL_H]]));
    // Secondary to the voice coil.
    const qx = ox + 0.13194;
    const mx = sx - 0.13082;
    out.push(wire([[qx, y], [qx + pt(3), y], [qx + pt(3), sy - pt(2.3)], [mx, sy - pt(2.3)]]));
    out.push(wire([[qx, y + COIL_H], [qx + pt(3), y + COIL_H], [qx + pt(3), sy + pt(2.3)], [mx, sy + pt(2.3)]]));
    return out;
  }
  const [nc, com, no] = [slot.pins.get("NC"), slot.pins.get("AUXCOM"), slot.pins.get("NO")];
  if (nc !== undefined && com !== undefined && no !== undefined) return relayArt(nc, com, no, top + SE.pitch / 2, y);
  if (part.kind === "horn" && part.tapText) return hornArt(left + room / 2, y + pt(2));
  if (isSpeaker(part)) return placeSymbol("bogenSpeakerIcon", left + room / 2 + pt(5), y + pt(12), { tag: "art:speaker" });
  if (part.kind === "attenuator") return placeSymbol("bogenAttenuatorDial", left + room / 2, y + pt(12), { tag: "art:dial" });
  return [];
}

/**
 * A re-entrant horn seen from the side (driver, folded throat, bell) with its
 * rotary tap selector beside it, after Bogen's SPT15A tap sheet.
 */
function hornArt(cx: number, y: number): Prim[] {
  const P = (dx: number, dy: number): [number, number] => [cx + pt(dx), y + pt(dy)];
  const line = (pts: [number, number][], tag = "art:horn"): Prim => ({ t: "poly", pts, w: WEIGHT.wire, tag });
  return [
    // Driver can, throat and bell, mouth to the right.
    line([P(-14, 7), P(-8, 7), P(-8, 15), P(-14, 15)]),
    line([P(-8, 9), P(-2, 9), P(10, 1), P(10, 21), P(-2, 13), P(-8, 13)]),
    line([P(4, 5), P(4, 17)]),
    // Selector: knob with its pointer.
    { t: "circle", cx: cx - pt(11), cy: y + pt(24), r: pt(3), sw: WEIGHT.wire, tag: "art:selector" },
    line([P(-11, 24), P(-13, 22)], "art:selector"),
  ];
}

/**
 * The AUX relay under its N.C., COM and N.O. screws: the blade from COM rests
 * on N.C. and lifts to N.O. on an event. Each contact is wired up to its own
 * screw, in the lane left of that screw's name so no line runs through a word.
 */
function relayArt(nc: number, com: number, no: number, screwY: number, y: number): Prim[] {
  const line = (x1: number, y1: number, x2: number, y2: number): Prim => ({ t: "line", x1, y1, x2, y2, w: WEIGHT.wire, tag: "art:relay" });
  const lane = pt(3.2);
  const pivot = y + pt(10);
  const up = (x: number): Prim[] => {
    const k = TERMINAL_R * 0.7071;
    return [line(x - k, screwY + k, x - lane, screwY + lane), line(x - lane, screwY + lane, x - lane, y)];
  };
  const [c, n, o] = [com - lane, nc - lane, no - lane];
  return [
    ...up(nc), ...up(com), ...up(no),
    line(c, y, c, pivot),
    line(n, y, n, y + pt(5)),
    line(o, y, o, y + pt(5)),
    line(c, pivot, n + pt(0.8), y + pt(5.6)),
    { t: "circle", cx: c, cy: pivot, r: pt(0.8), sw: WEIGHT.wire, fill: "#000", tag: "art:relay" },
  ];
}
