import { textWidth, wrap, type Face, type Prim } from "./geometry.ts";
import type { TypicalSpec } from "./types.ts";
import { formatFeetInchesFraction } from "../dimension-format.ts";

/**
 * Words a lifted scene takes from the typical's data, so the Typical model,
 * the terminal editor and a device swap still change the drawing. A source:
 *   title               the typical's title
 *   key:<part>          the part's key-list words
 *   label:<part>        the part's box words in the wiring
 *   term:<part>:<k>     the part's k-th terminal (its printed text, else its name)
 *   note:<k>            the k-th note paragraph
 *   cable:<id>:<field>  a cable's label, home, tickText or code
 *   height:<part>       the part's top above finished floor (4'-11"), from its floor mount
 * While the data says what Schneider wrote, his lines stay exactly as lifted.
 * When it says something else, the words are set again in the same face and
 * size, wrapped to the widest of his lines, from his first line's place.
 */

export type Text = Extract<Prim, { t: "text" }>;

export function boundValue(spec: TypicalSpec, src: string): string | null {
  const [kind, a, b] = src.split(":");
  const part = (id?: string) => spec.parts.find((p) => p.id === id);
  if (kind === "title") return spec.title;
  if (kind === "key") return part(a) ? (part(a)!.keyText ?? part(a)!.label) : null;
  if (kind === "label") return part(a)?.label ?? null;
  if (kind === "term") {
    const t = part(a)?.terminals[Number(b)];
    return t ? (t.text ?? t.name) : null;
  }
  if (kind === "height") {
    const p = part(a);
    return p?.mount?.ref === "floor" ? formatFeetInchesFraction(p.mount.heightIn + p.size.h / 2, 1) : null;
  }
  if (kind === "note") return spec.notes?.paragraphs[Number(a)] ?? null;
  if (kind === "cable") {
    const c = spec.cables.find((x) => x.id === a) as Record<string, unknown> | undefined;
    const v = c?.[b ?? ""];
    return typeof v === "string" ? v : null;
  }
  return null;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim();

/** Turn of a word run: unit vector along its baseline. */
const along = (t: Text): [number, number] => {
  const r = ((t.rot ?? 0) * Math.PI) / 180;
  return [Math.cos(r), Math.sin(r)];
};

/**
 * Lines of one bound source (in line order) set for `value`. Returns them
 * unchanged when the value is what they say; null when the value is gone.
 */
/** `rightEdge`: keep the line's right end where Schneider set it (tick words that end at their leader). */
export function rebind(lines: Text[], value: string | null, centered: boolean, maxWidth?: number, rightEdge = false): { same: boolean; prims: Text[] } {
  if (value === null) return { same: false, prims: [] };
  if (norm(value) === norm(lines.map((l) => l.s).join(" "))) return { same: true, prims: lines };
  const first = lines[0]!;
  const face = (first.font ?? "arial") as Face;
  const style = { font: face, bold: first.bold, italic: first.italic };
  const widest = Math.max(...lines.map((l) => l.len ?? textWidth(l.s, l.size, style)));
  const words = lines.length > 1 ? wrap(value, first.size, widest * 1.02, style) : maxWidth && textWidth(value, first.size, style) > maxWidth ? wrap(value, first.size, maxWidth, style) : [value];
  const [ux, uy] = along(first);
  const [nx, ny] = [-uy, ux];
  const pitch = lines.length > 1 ? (lines[1]!.x - first.x) * nx + (lines[1]!.y - first.y) * ny : first.size / 72 * 1.2;
  const prims = words.map((s, k): Text => {
    const base = lines[k] ?? { ...first, x: first.x + nx * pitch * k, y: first.y + ny * pitch * k };
    const len = textWidth(s, first.size, style);
    let x = base.x;
    let y = base.y;
    if (centered && first.anchor !== "middle") {
      const old = base.len ?? textWidth(base.s, base.size, style);
      x += ux * (old - len) / 2;
      y += uy * (old - len) / 2;
    } else if (rightEdge && first.anchor !== "middle" && first.anchor !== "end") {
      const old = base.len ?? textWidth(base.s, base.size, style);
      x += ux * (old - len);
      y += uy * (old - len);
    }
    const { len: _len, ...rest } = first;
    return { ...rest, x, y, s, ...(face === "verdana" ? { len } : {}) };
  });
  return { same: false, prims };
}
