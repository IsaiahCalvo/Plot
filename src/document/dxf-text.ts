import { readableMirror, type DxfText } from "./dxf-geom.ts";
import { Tags } from "./dxf-tags.ts";

/**
 * TEXT and MTEXT as plain words. MTEXT's caret codes follow CADCraft v0.6.2
 * `crates/io/src/dxf_read/mtext_dxf.rs` (`decode_contents`) and its alignment
 * `crates/io/src/dxf_read.rs` (`text_from`, the MTEXT arm), MIT OR Apache-2.0
 * (vendor/cadcraft/README.md). Formatting (fonts, colors) is dropped, but for the
 * height of each line: a floor plan underlay draws in one font, black.
 */

/** TEXT's %% codes: diameter, degree, plus-minus, and the underline and overline switches. */
export function decodeTextCodes(value: string): string {
  return value.replace(/%%(\d{3}|[cdpuokCDPUOK%])/g, (_, code: string) => {
    const c = code.toLowerCase();
    if (c === "c") return "Ø";
    if (c === "d") return "°";
    if (c === "p") return "±";
    if (c === "%") return "%";
    if (/^\d{3}$/.test(c)) return String.fromCharCode(Number(c));
    return "";
  });
}

/** One line of an MTEXT, and the height most of its letters take, as a share of the MTEXT's own (a \H switch changes it). */
export type MTextLine = { readonly text: string; readonly size: number };

/** MTEXT contents to plain lines: \P breaks a line, {} groups and \X...; switches go. */
export function plainMText(contents: string): string[] {
  return mtextLines(contents, 0).map((line) => line.text);
}

/** The lines with the height each is set at. `height` is the MTEXT's own: \H2.5; gives a height, \H2x; a multiple. */
export function mtextLines(contents: string, height: number): MTextLine[] {
  // Letters at each size, line by line. A stacked fraction is often set smaller than the words beside it, so it counts little.
  const letters: Map<number, number>[] = [new Map()];
  const stack: number[] = [];
  let size = 1;
  const inked = (words: string, weight = 1): void => {
    const line = letters[letters.length - 1]!;
    if (words.trim()) line.set(size, (line.get(size) ?? 0) + weight);
  };
  const most = (line: Map<number, number>): number => [...line].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 1;
  const s = contents.replace(/\^J/g, "\n").replace(/\^I/g, "\t").replace(/\^ /g, "^");
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]!;
    if (ch === "{") {
      stack.push(size);
      continue;
    }
    if (ch === "}") {
      size = stack.pop() ?? size;
      continue;
    }
    if (ch !== "\\") {
      out += ch;
      if (ch === "\n") letters.push(new Map());
      else inked(ch);
      continue;
    }
    const next = s[i + 1] ?? "";
    i += 1;
    if (next === "P" || next === "X") {
      out += "\n";
      letters.push(new Map());
    }
    else if (next === "~") out += " ";
    else if (next === "\\" || next === "{" || next === "}") {
      out += next;
      inked(next);
    }
    else if ("LlOoKkNn".includes(next)) continue;
    else if (next === "S") {
      // Stacked: 1/2, 1#2 or 1^2 reads as 1/2.
      const end = s.indexOf(";", i + 1);
      const body = end >= 0 ? s.slice(i + 1, end) : s.slice(i + 1);
      // 6'-10\S1/2; reads 6'-10 1/2, not 6'-101/2.
      if (/\d$/.test(out) && /^\s*\d/.test(body)) out += " ";
      out += body.replace(/[#^]/g, "/").trim();
      inked(body, 0.01);
      i = end >= 0 ? end : s.length;
    } else if ("ACcFfHhQTWpa".includes(next)) {
      // A switch with a value up to its semicolon.
      const end = s.indexOf(";", i + 1);
      const given = next === "H" ? /^\s*([\d.]+)\s*(x?)\s*$/i.exec(s.slice(i + 1, end >= 0 ? end : s.length)) : null;
      const n = given ? Number(given[1]) : 0;
      if (given && n > 0) size = given[2] ? size * n : height > 0 ? n / height : size;
      i = end >= 0 ? end : s.length;
    } else {
      out += next;
      inked(next);
    }
  }
  return out.split("\n").map((line, i) => ({ text: decodeTextCodes(line).replace(/\t/g, "    ").replace(/\s+$/, ""), size: most(letters[i] ?? new Map()) }));
}

const H_ALIGN = ["left", "center", "right"] as const;

/** One TEXT, ATTRIB or ATTDEF in its own coordinates. Null when it draws nothing. */
export function textOf(t: Tags, mirrorX: boolean): DxfText | null {
  const value = decodeTextCodes(t.str(1).replace(/\^I/g, " ").replace(/\^ /g, "^")).replace(/\s+$/, "");
  if (!value.trim()) return null;
  const hCode = t.int(72);
  const vCode = t.has(73) ? t.int(73) : t.int(74);
  const plainStart = hCode === 0 && vCode === 0;
  // Aligned (3) and Fit (5) run from the start point; Middle (4) centres both ways.
  const useAlign = !plainStart && hCode !== 3 && hCode !== 5 && t.has(11);
  const x = useAlign ? t.num(11) : t.num(10);
  const y = useAlign ? t.num(21) : t.num(20);
  const swap = (side: DxfText["h"]): DxfText["h"] => (side === "left" ? "right" : side === "right" ? "left" : side);
  let h: DxfText["h"] = hCode === 1 || hCode === 4 ? "center" : hCode === 2 ? "right" : "left";
  let v: DxfText["v"] = hCode === 4 ? "middle" : vCode === 1 ? "bottom" : vCode === 2 ? "middle" : vCode === 3 ? "top" : "baseline";
  let rotation = (t.num(50) * Math.PI) / 180;
  // Backward (2) and upside-down (4) words are drawn readable, over the spot the flipped ones cover; both is a half turn.
  const flags = t.int(71) & 6;
  // Aligned and Fit words run from the first point to the second: their slope is the words' turn.
  const run = (hCode === 3 || hCode === 5) && t.has(11) ? { x: t.num(11) - t.num(10), y: t.num(21) - t.num(20) } : { x: 0, y: 0 };
  const across = Math.hypot(run.x, run.y);
  if (across > 0) rotation = Math.atan2(run.y, run.x);
  if (flags === 6) rotation += Math.PI;
  else if (flags === 2) h = swap(h);
  else if (flags === 4) v = v === "top" ? "baseline" : v === "middle" ? "middle" : "top";
  return {
    at: { x: mirrorX ? -x : x, y },
    height: Math.max(1e-9, Math.abs(t.num(40, 0.2))),
    rotation: mirrorX ? -rotation : rotation,
    lines: [value],
    h: mirrorX ? swap(h) : h,
    v,
    widthFactor: t.num(41, 1) > 0 ? t.num(41, 1) : 1,
    wrap: 0,
    spacing: 1,
    ...(across > 0 ? { fit: { across, tall: hCode === 3 } } : {}),
  };
}

/** AutoCAD's default MTEXT line spacing: 5/3 of the text height, times the factor. */
const MTEXT_SPACING = 5 / 3;

/** One MTEXT in its own coordinates. Null when it has no words. */
export function mtextOf(t: Tags, mirrorX: boolean): DxfText | null {
  // An embedded object (group 101) reuses MTEXT's codes; only the tags before it are the MTEXT's own.
  const cut = t.list.findIndex((tag) => tag.code === 101);
  const tags = cut > 0 ? new Tags(t.list.slice(0, cut)) : t;
  const raw = tags.list.filter((tag) => tag.code === 3).map((tag) => tag.value).join("") + tags.str(1);
  const height = Math.max(1e-9, Math.abs(tags.num(40, 0.2)));
  const read = mtextLines(raw, height);
  const lines = read.map((line) => line.text);
  if (!lines.some((line) => line.trim())) return null;
  const dx = tags.num(11);
  const dy = tags.num(21);
  const hasDir = dx !== 0 || dy !== 0;
  const angle = (tags.num(50) * Math.PI) / 180;
  const attach = Math.min(9, Math.max(1, tags.int(71, 1)));
  const row = Math.floor((attach - 1) / 3);
  const placed = { rotation: hasDir ? Math.atan2(dy, dx) : angle, h: H_ALIGN[(attach - 1) % 3]!, v: row === 0 ? "top" : row === 1 ? "middle" : "bottom" } as const;
  // OCS (0,0,-1) mirrors the words side to side: drawn readable over the spot they cover.
  const { rotation, h, v } = mirrorX ? readableMirror(hasDir ? placed.rotation : Math.PI - angle, hasDir ? placed.rotation + Math.PI : -angle, placed) : placed;
  return {
    // MTEXT's insertion point is in world coordinates already.
    at: { x: tags.num(10), y: tags.num(20) },
    height,
    rotation,
    lines,
    ...(read.some((line) => line.size !== 1) ? { sizes: read.map((line) => line.size) } : {}),
    h,
    v,
    widthFactor: 1,
    wrap: Math.max(0, tags.num(41)),
    spacing: MTEXT_SPACING * (tags.num(44, 1) > 0 ? tags.num(44, 1) : 1),
  };
}
