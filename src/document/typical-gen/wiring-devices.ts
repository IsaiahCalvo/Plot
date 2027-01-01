import { DASH, TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { coil, contact, jack, openTerminal, TERMINAL_R } from "./symbols.ts";
import { anchorAt } from "./symbols/index.ts";
import { terminalLabel, terminalTextDepth, type DeviceSlot } from "./wiring-layout.ts";
import { drawPortPanel, isPortPanel, portPanelHeight } from "./port-panel.ts";
import type { FactoryLink } from "./types.ts";

/**
 * Device boxes along the bottom of a wiring diagram, laid out the way SE-011
 * draws them: 54 pt boxes, terminals on the top edge with their names in
 * Arial (every terminal the same open circle), pigtail circles 6.75 pt down, contact plates and the coil under them,
 * the note ("When the door is open") outside the box on its left.
 */

/** How far a device name may run past each side of its box before it wraps. */
const NAME_OVERHANG = pt(1.5);

export function deviceBoxHeight(slot: DeviceSlot): number {
  if (isPortPanel(slot.part)) return portPanelHeight(slot.part);
  const depth = terminalTextDepth(slot.terminals, !!slot.part.terminalBlocks);
  return depth > SE.deviceH + pt(1) ? depth + pt(1) : SE.deviceH;
}

const isJack = (slot: DeviceSlot) => !!slot.part.internals?.some((i) => i.kind === "jack") || slot.part.terminals.length === 0;

/** Draw one device box with its terminals, internals, sideways note and name. */
export function drawDevice(slot: DeviceSlot, top: number): Prim[] {
  const { part, box } = slot;
  const h = deviceBoxHeight(slot);
  const out: Prim[] = [{ t: "rect", x: box.x, y: top, w: box.w, h, sw: WEIGHT.box, ...(part.existing ? { dash: DASH } : {}), tag: `device:${part.id}` }];
  const panel = isPortPanel(part);
  if (panel) {
    out.push(...drawPortPanel(part, slot.pins, slot.wired, top));
  } else if (isJack(slot)) {
    out.push(jack(box.x + box.w / 2, top + SE.pitch * 2));
  } else {
    for (const t of slot.terminals) {
      const x = slot.pins.get(t.name)!;
      // Bare leads land straight on the picture inside the box: no terminal circle.
      if (t.lead && part.bareLeads) continue;
      if (t.lead) {
        const cy = top + SE.pitch;
        const [, wy] = anchorAt("openTerminal", "wire", x, cy);
        // The conductor ends at the box top; inside the box it runs on to the circle.
        out.push({ t: "line", x1: x, y1: top, x2: x, y2: wy, w: WEIGHT.wire, tag: "pinStub" });
        out.push(...openTerminal(x, cy));
      } else {
        // The same open circle as a pigtail's, just under the box top (in a
        // printed block, in the middle of its strip); the wire runs on to it.
        const blocks = !!part.terminalBlocks;
        const cy = top + (blocks ? SE.blockPinY : part.pinY !== undefined ? pt(part.pinY) : SE.pitch / 2);
        // An unused terminal of a full strip shows no stub (SE-011's DS160 and reader blocks).
        if (!slot.wired || slot.wired.has(t.name)) {
          out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
        }
        out.push(...openTerminal(x, cy));
        out.push({
          t: "text",
          x: x + SE.termTextDx,
          y: top + (blocks ? SE.blockTextTop : SE.termTextTop),
          s: terminalLabel(t.text ?? t.name, t.pin),
          size: TEXT.body,
          rot: -90,
          anchor: "end",
          font: blocks ? "calibri" : "arial",
          tag: "terminalName",
        });
      }
    }
  }
  if (part.terminalBlocks && !panel) out.push(...blockStrips(slot, top));
  out.push(...contactCaptions(slot, top, h));
  if (part.pinRow) out.push(...pinRowWords(slot, top, h));
  // Galaxy D2's operator: its words centred in the box, 18.7 pt down, 7.2 pt apart.
  (part.boxCaption ?? []).forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: top + pt(18.7) + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "caption" }),
  );
  if (part.dipSwitch) out.push(...dipSwitch(box.x, top + h, part.dipSwitch, part.dipNote));
  for (const inner of part.internals ?? []) if (inner.kind === "pushButtonZ") out.push(...pushButtonZ(slot, inner.terminals, top));
  const compact = !!part.compactContacts || !!part.internals?.some((i) => i.kind === "coil");
  for (const inner of part.internals ?? []) out.push(...drawInternal(slot, inner.kind, inner.terminals, inner.caption, top, compact));
  out.push(...factoryLinks(slot, part.factoryWiring ?? [], top, h));
  if (part.boxNote) {
    // SE-011: the note sits just outside the box, on its left, reading upward.
    out.push({ t: "text", x: box.x - SE.noteDx, y: top + h - SE.noteDy, s: part.boxNote, size: TEXT.body, rot: -90, anchor: "start", tag: "boxNote" });
  }
  // A name may run 1.5 pt past each side of its box before it wraps: "Card Reader"
  // stays on one line under the narrow four-terminal reader, while "Door / Contact"
  // still wraps under its 27 pt box exactly as SE-011 does.
  const font = part.nameFont;
  const words = part.nameLines ? [...part.nameLines] : wrap(part.label, TEXT.name, box.w + 2 * NAME_OVERHANG + 1e-6, { font });
  if (part.byOthers) words.push("(by others)");
  if (part.existing) words.push("(existing)");
  words.forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: top + h + SE.nameGap + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "deviceName", ...(font ? { font } : {}) }),
  );
  return out;
}

function drawInternal(slot: DeviceSlot, kind: string, terms: string[], caption: string | undefined, top: number, compact: boolean): Prim[] {
  const xs = terms.map((t) => slot.pins.get(t));
  if (kind === "jack" || kind === "pushButtonZ" || !xs.length || xs.some((x) => x === undefined)) return [];
  const pins = xs as number[];
  // A lead's leg starts at the bottom of its circle (r 2.25 pt); a screw's under its printed name, never through it.
  const legOf = (name: string): number => {
    const t = slot.terminals.find((q) => q.name === name);
    if (!t || t.lead) return top + SE.pitch + (SE.pitch * 2) / 6;
    const blocks = !!slot.part.terminalBlocks;
    return top + (blocks ? SE.blockTextTop : SE.termTextTop) + textWidth(terminalLabel(t.text ?? t.name, t.pin), TEXT.body, { font: blocks ? "calibri" : "arial" }) + pt(1.5);
  };
  const legs = terms.map(legOf);
  const lowest = Math.max(...legs);
  const out: Prim[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number): Prim => ({ t: "line", x1, y1, x2, y2, w: WEIGHT.thin });
  if (kind === "coil") {
    const [xa, xb] = [Math.min(...pins), Math.max(...pins)];
    const y = Math.max(top + SE.coilY, lowest + pt(2));
    out.push(line(xa, legs[pins.indexOf(xa)]!, xa, y), line(xb, legs[pins.indexOf(xb)]!, xb, y), ...coil(xa, xb, y));
    if (caption) out.push(...captionLines(caption, (xa + xb) / 2, xb - xa, top));
    return out;
  }
  // Contact: plates under the first terminal, a bus along the bottom to the common.
  const plateY = Math.max(top + (compact ? SE.plateYCompact : SE.plateY), legs[0]! + pt(2.5));
  const busY = Math.max(top + (compact ? SE.busYCompact : SE.busY), plateY + SE.plateGap + pt(4), lowest + pt(2));
  const [x0, ...rest] = pins;
  out.push(line(x0!, legs[0]!, x0!, plateY), ...contact(x0!, plateY, kind === "contactNC"), line(x0!, plateY + SE.plateGap, x0!, busY));
  rest.forEach((x, i) => out.push(line(x, legs[i + 1]!, x, busY), line(Math.min(x, x0!), busY, Math.max(x, x0!), busY)));
  if (caption) {
    const group = slot.part.internals!.filter((i) => i.kind !== "coil" && i.terminals.some((t) => terms.includes(t))).flatMap((i) => i.terminals);
    const gx = group.map((t) => slot.pins.get(t)!).filter((x) => x !== undefined);
    const cx = (Math.min(...gx) + Math.max(...gx)) / 2;
    if (compact) out.push(...captionLines(caption, cx, Math.max(...gx) - Math.min(...gx), top));
    else if (textWidth(caption, TEXT.name) <= slot.box.w - pt(2)) {
      // Tall contacts leave 9 pt under the bus: room for one line, never two.
      out.push({ t: "text", x: slot.box.x + slot.box.w / 2, y: top + pt(52), s: caption, size: TEXT.name, anchor: "middle", tag: "caption" });
    }
  }
  return out;
}

/**
 * Wiring the maker puts inside the box (PartSpec.factoryWiring): a light
 * dashed link low in the box between the two terminals (each link a step
 * higher, so two never overlap), or a dashed drop from the one terminal the
 * diagram shows, and "Factory wired" once along the box bottom.
 */
function factoryLinks(slot: DeviceSlot, links: readonly FactoryLink[], top: number, h: number): Prim[] {
  const out: Prim[] = [];
  const notes = new Set<string>();
  const legTop = top + SE.pitch + (SE.pitch * 2) / 6;
  links.forEach((f) => {
    const xs = [f.from, f.to].map((t) => slot.pins.get(t)).filter((x): x is number => x !== undefined);
    if (!xs.length) return;
    const y = top + h - pt(8) - out.length * pt(2.5);
    const pts: [number, number][] = xs.length > 1 ? [[xs[0]!, legTop], [xs[0]!, y], [xs[1]!, y], [xs[1]!, legTop]] : [[xs[0]!, legTop], [xs[0]!, y]];
    out.push({ t: "poly", pts, w: WEIGHT.thin, dash: DASH, tag: "factoryWiring" });
    notes.add(f.note ?? "Factory wired");
  });
  if (out.length) out.push({ t: "text", x: slot.box.x + slot.box.w / 2, y: top + h - pt(2.5), s: [...notes].join(", "), size: TEXT.body, anchor: "middle", tag: "factoryWiring" });
  return out;
}

/** The printed terminal blocks: one 0.25 pt strip per run of terminals, half a pitch past each end. */
function blockStrips(slot: DeviceSlot, top: number): Prim[] {
  const runs: number[][] = [];
  for (const t of slot.terminals) {
    if (t.lead) continue;
    if (t.blockStart || !runs.length) runs.push([]);
    runs[runs.length - 1]!.push(slot.pins.get(t.name)!);
  }
  return runs.map((xs) => ({
    t: "rect",
    x: Math.min(...xs) - SE.pitch / 2,
    y: top + SE.blockTop,
    w: Math.max(...xs) - Math.min(...xs) + SE.pitch,
    h: SE.blockH,
    sw: WEIGHT.thin,
    tag: "terminalBlock",
  }));
}

/**
 * Contact sets with no picture, named under their pins along the box foot
 * ("Relay 1", "Relay 2"), as the TD63 datasheet (p.4) labels its block.
 */
function contactCaptions(slot: DeviceSlot, top: number, h: number): Prim[] {
  if (slot.part.kind !== "intercom" && slot.part.kind !== "cardReader") return [];
  const pictured = (name: string) => !!slot.part.internals?.some((i) => i.terminals.includes(name));
  const sets = new Map<string, number[]>();
  for (const t of slot.terminals) {
    if (!t.contact || t.lead || pictured(t.name)) continue;
    sets.set(t.contact, [...(sets.get(t.contact) ?? []), slot.pins.get(t.name)!]);
  }
  if (sets.size < 2) return [];
  return [...sets].map(([name, xs]) => ({ t: "text", x: (Math.min(...xs) + Math.max(...xs)) / 2, y: top + h - pt(3.4), s: name, size: TEXT.body, anchor: "middle", tag: "contactCaption" }) as Prim);
}

/** "Lock" on one line, "REX / Switch" on two: wrapped to the group's span plus a pitch (SE-011). */
function captionLines(caption: string, cx: number, span: number, top: number): Prim[] {
  const lines = wrap(caption, TEXT.name, Math.max(span + SE.pitch, textWidth("Lock", TEXT.name)));
  const y0 = top + (lines.length > 1 ? SE.captionTwo : SE.captionOne);
  return lines.map((s, i) => ({ t: "text", x: cx, y: y0 + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "caption" }) as Prim);
}

/**
 * SE-011 B4's form Z push button (page 83, measured in points from the box
 * top): the NO pair's leads turn in at 36 and 18 pt onto two plates, the NC
 * pair's at 18 and 36 pt onto two slashed plates, one plunger between them,
 * "NO" and "NC" in Calibri 6 pt. Terminals: NO lead, NO lead, NC lead, NC lead.
 */
function pushButtonZ(slot: DeviceSlot, terms: string[], top: number): Prim[] {
  const [a, b, c, d] = terms.map((t) => slot.pins.get(t));
  if (a === undefined || b === undefined || c === undefined || d === undefined) return [];
  const y = (v: number) => top + pt(v);
  const line = (x1: number, y1: number, x2: number, y2: number): Prim => ({ t: "line", x1, y1, x2, y2, w: WEIGHT.thin, tag: "pushButton" });
  const pNO = b + pt(6.75);
  const pNC = c - pt(6.75);
  const act = (pNO + pNC) / 2;
  const out: Prim[] = [
    line(a, top, a, y(36)), line(a, y(36), pNO, y(36)), line(pNO, y(32.62), pNO, y(39.38)),
    line(b, top, b, y(18)), line(b, y(18), pNO, y(18)), line(pNO, y(14.62), pNO, y(21.38)),
    line(c, top, c, y(18)), line(c, y(18), pNC, y(18)), line(pNC, y(14.62), pNC, y(21.38)),
    line(d, top, d, y(36)), line(d, y(36), pNC, y(36)), line(pNC, y(32.62), pNC, y(39.38)),
    line(act, y(21.38), act + pt(6.75), y(14.62)), line(act, y(21.38), act, y(32.62)), line(act, y(32.62), act + pt(6.75), y(39.38)),
  ];
  // The words sit where SE-011 puts them in its four-lead box; a grown box keeps the picture only.
  if (slot.part.terminals.length !== 4) return out;
  const box = slot.box.x;
  out.push({ t: "text", x: box + pt(9.6), y: y(28.9), s: "NO", size: TEXT.name, font: "calibri", tag: "caption" });
  out.push({ t: "text", x: box + pt(32.5), y: y(28.9), s: "NC", size: TEXT.name, font: "calibri", tag: "caption" });
  return out;
}

/**
 * Galaxy's 8-pin reader block (SEC-L03, SEC-L05): each lead's word under its
 * circle, ending 10.5 pt under the box top, and its pin number in a strip
 * along the box bottom (a line 38.25 pt down; numbers end 1.9 pt above the bottom).
 */
function pinRowWords(slot: DeviceSlot, top: number, h: number): Prim[] {
  const { box } = slot;
  // The pin strip only when the leads carry pin numbers (Galaxy's reader); a Verkada AD34's leads have none.
  const strip = slot.terminals.some((t) => t.lead && t.pin);
  const out: Prim[] = strip ? [{ t: "line", x1: box.x, y1: top + pt(38.25), x2: box.x + box.w, y2: top + pt(38.25), w: WEIGHT.thin, tag: "pinRow" }] : [];
  for (const t of slot.terminals) {
    if (!t.lead) continue; // a screw terminal added later is named the usual way
    const x = slot.pins.get(t.name)! + SE.termTextDx;
    out.push({ t: "text", x, y: top + pt(10.5), s: t.text ?? t.name, size: TEXT.body, rot: -90, anchor: "end", font: "calibri", tag: "terminalName" });
    if (t.pin) out.push({ t: "text", x, y: top + h - pt(1.9), s: t.pin, size: TEXT.body, rot: -90, anchor: "start", font: "calibri", tag: "pinNumber" });
  }
  return out;
}

/**
 * The DS160's 10-way DIP switch as SE-011 draws it under the motion detector
 * (page 83): a 0.5 pt frame 18 pt under the box, ten 5.62 x 11.25 pt cells
 * 6.75 pt apart, each with its slider filled at the top (ON) or the bottom
 * (OFF), the number in the cell, ON / OFF on the right.
 */
/** Baseline of the DIP note, points under the device box: 6.5 pt under the frame. */
export const DIP_NOTE_Y = 38;

function dipSwitch(x: number, bottom: number, on: number[], note?: string): Prim[] {
  const out: Prim[] = [{ t: "rect", x: x + pt(5.06), y: bottom + pt(18), w: pt(78.19), h: pt(13.5), sw: WEIGHT.box, tag: "dipSwitch" }];
  for (let i = 0; i < 10; i++) {
    const cx = x + pt(6.19 + 6.75 * i);
    const cy = bottom + pt(19.12);
    out.push({ t: "rect", x: cx, y: cy, w: pt(5.62), h: pt(11.25), sw: WEIGHT.thin });
    out.push({ t: "rect", x: cx, y: on.includes(i + 1) ? cy : cy + pt(9), w: pt(5.62), h: pt(2.25), sw: WEIGHT.thin, fill: "#000" });
    out.push({ t: "text", x: cx + pt(2.81), y: bottom + pt(26.4), s: String(i + 1), size: TEXT.body, anchor: "middle", font: "calibri" });
  }
  out.push({ t: "text", x: x + pt(73.67), y: bottom + pt(22.7), s: "ON", size: TEXT.body, font: "calibri" });
  out.push({ t: "text", x: x + pt(73.67), y: bottom + pt(30.3), s: "OFF", size: TEXT.body, font: "calibri" });
  // Isaiah (2026-10-01): one plain line under the picture, centred on the frame, so nobody decodes sliders.
  if (note) out.push({ t: "text", x: x + pt(5.06 + 78.19 / 2), y: bottom + pt(DIP_NOTE_Y), s: note, size: TEXT.body, anchor: "middle", font: "calibri", tag: "dipNote" });
  return out;
}
