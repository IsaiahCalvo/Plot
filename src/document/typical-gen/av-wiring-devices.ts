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
/** A 25/70 V horn (SPT15A): its line goes through the tap selector and transformer to the driver. */
const isLineHorn = (p: PartSpec) => p.kind === "horn" && !!p.tapText;
/** The selector knob's centre under the top of the coil. */
const KNOB_DY = pt(4);
const KNOB_R = pt(3);
const isSpeaker = (p: PartSpec) => p.kind === "speaker" || p.kind === "horn";

/** Printed strip names under the terminal names (UTI1 "AUX CONTACT", "TONES"): each strip's name centred under its screws. */
function stripNames(slot: AvSlot, top: number): Prim[] {
  const ts = named(slot);
  const out: Prim[] = [];
  let end = -Infinity;
  ts.forEach((t, k) => {
    if (!t.strip) return;
    let e = k;
    while (e + 1 < ts.length && !ts[e + 1]!.strip && !ts[e + 1]!.blockStart) e++;
    // Centred under its screws, but never past the box's edge.
    const half = textWidth(t.strip, TEXT.body, { font: "arial" }) / 2 + pt(2);
    const mid = (slot.pins.get(t.name)! + slot.pins.get(ts[e]!.name)!) / 2;
    const own = 2 * half > slot.box.w ? slot.box.x + slot.box.w / 2 : Math.min(Math.max(mid, slot.box.x + half), slot.box.x + slot.box.w - half);
    // Two strip names on one line keep a gap between them.
    const under = t.name === "NC" && hasRelay(slot) ? ART_GAP + RELAY_H : 0;
    const x = under ? own : Math.max(own, end + half);
    if (!under) end = x + half;
    // The AUX CONTACT name goes under the relay drawn below its screws, which are wired down to it.
    out.push({ t: "text", x, y: top + namesDepth(slot) + pt(6) + under, s: t.strip, size: TEXT.body, anchor: "middle", font: "arial", tag: "stripName" });
  });
  return out;
}

const STRIP_H = pt(8);
const RELAY_H = pt(12);
const hasRelay = (slot: AvSlot) => slot.pins.has("NC") && slot.pins.has("AUXCOM") && slot.pins.has("NO");
const hasStrips = (slot: AvSlot) => named(slot).some((t) => !!t.strip);

/** Line pitch of a jack name, and the most lines any jack name on the box takes. */
const JACK_LEAD = pt(6);
const jackLines = (slot: AvSlot) => Math.max(1, ...slot.terminals.filter(isJack).map((t) => (t.text ?? t.name).split("\n").length));

export function avBoxHeight(slot: AvSlot): number {
  const p = slot.part;
  const art = hasCoil(p) || (isLineHorn(p) && !slot.jacks.size) ? COIL_H + pt(6) : p.kind === "attenuator" || isSpeaker(p) ? pt(26) : hasRelay(slot) ? RELAY_H + pt(4) : 0;
  const jacks = slot.jacks.size ? JACK_Y + JACK_S / 2 + pt(10) + (jackLines(slot) - 1) * JACK_LEAD : 0;
  return Math.max(SE.deviceH, namesDepth(slot) + (hasStrips(slot) ? STRIP_H : 0) + (art ? ART_GAP + art : pt(1)), jacks);
}

/** The words under a box: its name (wrapped to the box), "(by others)", the tap and the box note. */
export function nameLines(slot: AvSlot): string[] {
  const p = slot.part;
  const words = p.nameLines ? [...p.nameLines] : wrap(p.label, TEXT.name, slot.box.w + pt(3) + 1e-6);
  if (p.byOthers && !/\(by others\)\s*$/i.test(p.label)) words.push("(by others)");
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
      // A jack name can break where the maker breaks it ("TRUNK/" over "PAGE PORT").
      (t.text ?? t.name).split("\n").forEach((s, i) => {
        out.push({ t: "text", x, y: top + JACK_Y + JACK_S / 2 + pt(6) + i * JACK_LEAD, s, size: TEXT.body, anchor: "middle", font: "arial", tag: "jackName" });
      });
      continue;
    }
    const x = slot.pins.get(t.name)!;
    if (!isLead(t)) {
      const cy = top + SE.pitch / 2;
      // An unused screw of a full strip shows no stub, as Bogen and SE-011 draw it.
      if (!slot.wired || slot.wired.has(t.name)) out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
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
    // Bogen's T725 right of the two screws in use, wired as Bogen's "Speaker with Recessed Volume
    // Control Assembly": the tap (70 V) to the primary's top end, COM to its bottom end. The tap
    // leaves its screw to the left and drops to the top end; COM leaves to the right, passes over
    // the transformer and the speaker, down their right side and under them to the bottom end, so
    // the two leads never cross (the strip puts the tap left of COM, Bogen's order).
    const com = slot.pins.get("COM")!;
    const tap = slot.pins.get(part.tapTerminal!)!;
    const lx = Math.max(com, tap) + pt(8);
    const ox = lx + 0.03993;
    const sx = ox + pt(25);
    const sy = y + COIL_H / 2;
    const cy = top + SE.pitch / 2;
    const wire = (pts: [number, number][]): Prim => ({ t: "poly", pts, w: WEIGHT.wire, tag: "art:lead" });
    const out = [...placeSymbol("bogenT725", ox, y, { tag: "art:transformer" }), ...placeSymbol("bogenSpeakerIcon", sx, sy, { tag: "art:speaker" })];
    out.push(wire([[tap - TERMINAL_R, cy], [tap - pt(4), cy], [tap - pt(4), y], [lx, y]]));
    const ex = sx + pt(5);
    const by = y + COIL_H + pt(4);
    out.push(wire([[com + TERMINAL_R, cy], [ex, cy], [ex, by], [lx - pt(4), by], [lx - pt(4), y + COIL_H], [lx, y + COIL_H]]));
    // Secondary to the voice coil.
    const qx = ox + 0.13194;
    const mx = sx - 0.13082;
    out.push(wire([[qx, y], [qx + pt(3), y], [qx + pt(3), sy - pt(2.3)], [mx, sy - pt(2.3)]]));
    out.push(wire([[qx, y + COIL_H], [qx + pt(3), y + COIL_H], [qx + pt(3), sy + pt(2.3)], [mx, sy + pt(2.3)]]));
    return out;
  }
  const [nc, com, no] = [slot.pins.get("NC"), slot.pins.get("AUXCOM"), slot.pins.get("NO")];
  if (nc !== undefined && com !== undefined && no !== undefined) return relayArt(nc, com, no, top + SE.pitch / 2, y);
  if (isLineHorn(part) && !slot.jacks.size) return lineHornArt(slot, top, y);
  if (isSpeaker(part)) return placeSymbol("bogenSpeakerIcon", left + room / 2 + pt(5), y + pt(12), { tag: "art:speaker" });
  if (part.kind === "attenuator") return placeSymbol("bogenAttenuatorDial", left + room / 2, y + pt(12), { tag: "art:dial" });
  return [];
}

/**
 * Bogen SPT15A: screw 1 to the common end of the line transformer's primary,
 * screw 2 through the rotary tap selector (Bogen's tap sheet: the selector
 * picks the primary tap, positions 1 to 7) to the tap in use, and the
 * secondary to the driver of the re-entrant horn (driver, folded throat, bell).
 */
function lineHornArt(slot: AvSlot, top: number, y: number): Prim[] {
  const x1 = slot.pins.get("1")!;
  const x2 = slot.pins.get("2")!;
  const cy = top + SE.pitch / 2;
  const lx = x2 + pt(18);
  const ox = lx + 0.03993;
  const wire = (pts: [number, number][], tag = "art:lead"): Prim => ({ t: "poly", pts, w: WEIGHT.wire, tag });
  const out: Prim[] = [...placeSymbol("bogenT725", ox, y, { tag: "art:transformer" })];
  // Screw 1 to the common (bottom) end of the primary.
  out.push(wire([[x1 - TERMINAL_R, cy], [x1 - pt(4), cy], [x1 - pt(4), y + COIL_H], [lx, y + COIL_H]]));
  // Screw 2 to the selector knob; its wiper rests on the tap of the set position.
  const kx = lx - pt(8);
  const ky = y + KNOB_DY;
  out.push(wire([[x2 + TERMINAL_R, cy], [kx, cy], [kx, ky - KNOB_R]]));
  out.push({ t: "circle", cx: kx, cy: ky, r: KNOB_R, sw: WEIGHT.wire, tag: "art:selector" });
  // Seven primary taps (Bogen's tap sheet: positions 1 to 7), evenly spaced down the primary from its
  // top end; position 7 is nearest the common end. Each tap is a stub from the winding out to a dot on
  // the coil's left line, and the wiper lands on the dot of the set position.
  const pos = Number(/Position (\d)/.exec(slot.part.tapText ?? "")?.[1] ?? 4);
  const TAPS = 7;
  const pitch = COIL_H / TAPS;
  const DOT = pt(0.7);
  for (let k = 0; k < TAPS; k++) {
    const yy = k * pitch;
    const h = Math.min(5, Math.floor(yy / 0.0625));
    const d = yy - (h * 0.0625 + 0.03125);
    const wx = ox - 0.00868 + Math.sqrt(Math.max(0, 0.03125 ** 2 - d * d));
    out.push({ t: "line", x1: lx, y1: y + yy, x2: wx, y2: y + yy, w: WEIGHT.wire, tag: "art:tap" });
    out.push({ t: "circle", cx: lx, cy: y + yy, r: DOT, sw: WEIGHT.wire, fill: "#000", tag: "art:tap" });
  }
  const ty = y + (pos - 1) * pitch;
  const dx = lx - kx;
  const dy = ty - ky;
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  const [bx, by] = [lx - ux * (DOT + pt(2.4)), ty - uy * (DOT + pt(2.4))];
  out.push(wire([[kx + ux * KNOB_R, ky + uy * KNOB_R], [bx, by]], "art:selector"));
  out.push({ t: "path", segs: [["M", lx - ux * DOT, ty - uy * DOT], ["L", bx - uy * pt(1), by + ux * pt(1)], ["L", bx + uy * pt(1), by - ux * pt(1)], ["Z"]], w: WEIGHT.wire, fill: "#000", tag: "art:selector" });
  // Secondary to the driver.
  const qx = ox + 0.13194;
  const cx = qx + pt(20);
  const hy = y + COIL_H / 2 - pt(11);
  const P = (ddx: number, ddy: number): [number, number] => [cx + pt(ddx), hy + pt(ddy)];
  out.push(wire([[qx, y], [qx + pt(3), y], [qx + pt(3), hy + pt(9)], P(-14, 9)]));
  out.push(wire([[qx, y + COIL_H], [qx + pt(3), y + COIL_H], [qx + pt(3), hy + pt(13)], P(-14, 13)]));
  const line = (pts: [number, number][]): Prim => ({ t: "poly", pts, w: WEIGHT.wire, tag: "art:horn" });
  out.push(
    line([P(-14, 7), P(-8, 7), P(-8, 15), P(-14, 15), P(-14, 7)]),
    line([P(-8, 9), P(-2, 9), P(10, 1), P(10, 21), P(-2, 13), P(-8, 13)]),
    line([P(4, 5), P(4, 17)]),
  );
  return out;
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
