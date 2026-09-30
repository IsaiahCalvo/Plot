import { TEXT, WEIGHT, pt, textWidth, wrap, type Prim } from "./geometry.ts";
import { coil, contact, jack, openTerminal, screwTerminal } from "./symbols.ts";
import { terminalLabel, terminalTextDepth, type DeviceSlot } from "./wiring-layout.ts";

/** Device boxes along the bottom of a wiring diagram. */

const INTERNAL_DEPTH = 0.5;

export function deviceBoxHeight(slot: DeviceSlot): number {
  const p = slot.part;
  if (p.internals?.some((i) => i.kind === "jack") || p.terminals.length === 0) return 0.75;
  const text = terminalTextDepth(p);
  const inner = p.internals?.length ? INTERNAL_DEPTH + (p.internals.some((i) => i.caption) ? 0.18 : 0) : 0;
  const note = p.boxNote ? textWidth(p.boxNote, TEXT.body) + 0.08 : 0;
  return Math.max(text, inner, note, 0.35) + 0.12;
}

/** Draw one device box with its terminals, internals, sideways note and name. */
export function drawDevice(slot: DeviceSlot, top: number): Prim[] {
  const { part, box } = slot;
  const h = deviceBoxHeight(slot);
  const out: Prim[] = [{ t: "rect", x: box.x, y: top, w: box.w, h, sw: WEIGHT.box, tag: `device:${part.id}` }];
  const isJack = part.internals?.some((i) => i.kind === "jack") || part.terminals.length === 0;
  if (isJack) {
    out.push(jack(box.x + box.w / 2, top + 0.2));
  } else {
    for (const t of part.terminals) {
      const x = slot.pins.get(t.name)!;
      if (t.lead) {
        out.push(openTerminal(x, top + 0.045));
      } else {
        out.push(...screwTerminal(x, top + 0.045));
        out.push({
          t: "text",
          x: x + pt(TEXT.body) * 0.36,
          y: top + 0.09,
          s: terminalLabel(t.text ?? t.name, t.pin),
          size: TEXT.body,
          rot: -90,
          anchor: "end",
        });
      }
    }
  }
  for (const inner of part.internals ?? []) out.push(...drawInternal(slot, inner.kind, inner.terminals, inner.caption, top));
  if (part.boxNote) {
    out.push({ t: "text", x: box.x + 0.06, y: top + h - 0.04, s: part.boxNote, size: TEXT.body, rot: -90, anchor: "start" });
  }
  const words = wrap(part.label, TEXT.name, Math.max(box.w + 0.25, 0.7));
  if (part.byOthers) words.push("(by others)");
  words.forEach((s, i) =>
    out.push({ t: "text", x: box.x + box.w / 2, y: top + h + 0.11 + i * pt(TEXT.name) * 1.25, s, size: TEXT.name, anchor: "middle" }),
  );
  return out;
}

function drawInternal(slot: DeviceSlot, kind: string, terms: string[], caption: string | undefined, top: number): Prim[] {
  const xs = terms.map((t) => slot.pins.get(t)).filter((x): x is number => x !== undefined);
  if (!xs.length || kind === "jack") return [];
  const y0 = top + 0.075;
  const out: Prim[] = [];
  if (kind === "coil") {
    const [xa, xb] = [Math.min(...xs), Math.max(...xs)];
    out.push({ t: "line", x1: xa, y1: y0, x2: xa, y2: y0 + 0.2, w: WEIGHT.thin });
    out.push({ t: "line", x1: xb, y1: y0, x2: xb, y2: y0 + 0.2, w: WEIGHT.thin });
    out.push(...coil(xa, xb, y0 + 0.2));
    if (caption) out.push({ t: "text", x: (xa + xb) / 2, y: y0 + 0.43, s: caption, size: TEXT.name, anchor: "middle" });
    return out;
  }
  // Contact: plates under the first terminal, a bus along the bottom to the common.
  const [xs0, ...rest] = xs;
  out.push(...contact(xs0!, y0, kind === "contactNC"));
  const busY = y0 + 0.3;
  for (const x of rest) {
    out.push({ t: "line", x1: x, y1: y0, x2: x, y2: busY, w: WEIGHT.thin });
    out.push({ t: "line", x1: Math.min(x, xs0!), y1: busY, x2: Math.max(x, xs0!), y2: busY, w: WEIGHT.thin });
  }
  if (caption) out.push({ t: "text", x: (Math.min(...xs) + Math.max(...xs)) / 2, y: busY + 0.13, s: caption, size: TEXT.name, anchor: "middle" });
  return out;
}
