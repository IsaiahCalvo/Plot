import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { SE } from "./se011.ts";
import { coil, contact, jack, openTerminal, TERMINAL_R } from "./symbols.ts";
import { anchorAt } from "./symbols/index.ts";
import { terminalLabel, terminalTextDepth, type DeviceSlot } from "./wiring-layout.ts";

/**
 * Device boxes along the bottom of a wiring diagram, laid out the way SE-011
 * draws them: 54 pt boxes, terminals on the top edge with their names in
 * Arial (every terminal the same open circle), pigtail circles 6.75 pt down, contact plates and the coil under them,
 * the note ("When the door is open") outside the box on its left.
 */

/** How far a device name may run past each side of its box before it wraps. */
const NAME_OVERHANG = pt(1.5);

export function deviceBoxHeight(slot: DeviceSlot): number {
  const depth = terminalTextDepth(slot.terminals, !!slot.part.terminalBlocks);
  return depth > SE.deviceH + pt(1) ? depth + pt(1) : SE.deviceH;
}

const isJack = (slot: DeviceSlot) => !!slot.part.internals?.some((i) => i.kind === "jack") || slot.part.terminals.length === 0;

/** Draw one device box with its terminals, internals, sideways note and name. */
export function drawDevice(slot: DeviceSlot, top: number): Prim[] {
  const { part, box } = slot;
  const h = deviceBoxHeight(slot);
  const out: Prim[] = [{ t: "rect", x: box.x, y: top, w: box.w, h, sw: WEIGHT.box, tag: `device:${part.id}` }];
  if (isJack(slot)) {
    out.push(jack(box.x + box.w / 2, top + SE.pitch * 2));
  } else {
    for (const t of slot.terminals) {
      const x = slot.pins.get(t.name)!;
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
        const cy = top + (blocks ? SE.blockPinY : SE.pitch / 2);
        out.push({ t: "line", x1: x, y1: top, x2: x, y2: cy - TERMINAL_R, w: WEIGHT.wire, tag: "pinStub" });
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
  if (part.terminalBlocks) out.push(...blockStrips(slot, top));
  const compact = !!part.internals?.some((i) => i.kind === "coil");
  for (const inner of part.internals ?? []) out.push(...drawInternal(slot, inner.kind, inner.terminals, inner.caption, top, compact));
  if (part.boxNote) {
    // SE-011: the note sits just outside the box, on its left, reading upward.
    out.push({ t: "text", x: box.x - SE.noteDx, y: top + h - SE.noteDy, s: part.boxNote, size: TEXT.body, rot: -90, anchor: "start", tag: "boxNote" });
  }
  // A name may run 1.5 pt past each side of its box before it wraps: "Card Reader"
  // stays on one line under the narrow four-terminal reader, while "Door / Contact"
  // still wraps under its 27 pt box exactly as SE-011 does.
  const words = part.nameLines ? [...part.nameLines] : wrap(part.label, TEXT.name, box.w + 2 * NAME_OVERHANG + 1e-6);
  if (part.byOthers) words.push("(by others)");
  words.forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: top + h + SE.nameGap + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "deviceName" }),
  );
  return out;
}

function drawInternal(slot: DeviceSlot, kind: string, terms: string[], caption: string | undefined, top: number, compact: boolean): Prim[] {
  const xs = terms.map((t) => slot.pins.get(t));
  if (kind === "jack" || !xs.length || xs.some((x) => x === undefined)) return [];
  const pins = xs as number[];
  const legTop = top + SE.pitch + (SE.pitch * 2) / 6; // bottom of the terminal circle (r 2.25 pt)
  const out: Prim[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number): Prim => ({ t: "line", x1, y1, x2, y2, w: WEIGHT.thin });
  if (kind === "coil") {
    const [xa, xb] = [Math.min(...pins), Math.max(...pins)];
    const y = top + SE.coilY;
    out.push(line(xa, legTop, xa, y), line(xb, legTop, xb, y), ...coil(xa, xb, y));
    if (caption) out.push(...captionLines(caption, (xa + xb) / 2, xb - xa, top));
    return out;
  }
  // Contact: plates under the first terminal, a bus along the bottom to the common.
  const plateY = top + (compact ? SE.plateYCompact : SE.plateY);
  const busY = top + (compact ? SE.busYCompact : SE.busY);
  const [x0, ...rest] = pins;
  out.push(line(x0!, legTop, x0!, plateY), ...contact(x0!, plateY, kind === "contactNC"), line(x0!, plateY + SE.plateGap, x0!, busY));
  for (const x of rest) out.push(line(x, legTop, x, busY), line(Math.min(x, x0!), busY, Math.max(x, x0!), busY));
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

/** "Lock" on one line, "REX / Switch" on two: wrapped to the group's span plus a pitch (SE-011). */
function captionLines(caption: string, cx: number, span: number, top: number): Prim[] {
  const lines = wrap(caption, TEXT.name, Math.max(span + SE.pitch, textWidth("Lock", TEXT.name)));
  const y0 = top + (lines.length > 1 ? SE.captionTwo : SE.captionOne);
  return lines.map((s, i) => ({ t: "text", x: cx, y: y0 + i * SE.nameLine, s, size: TEXT.name, anchor: "middle", tag: "caption" }) as Prim);
}
