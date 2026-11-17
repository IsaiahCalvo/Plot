import type { DxfText } from "./dxf-geom.ts";
import { Tags } from "./dxf-tags.ts";

/**
 * TEXT and MTEXT as plain words. MTEXT's caret codes follow CADCraft v0.6.2
 * `crates/io/src/dxf_read/mtext_dxf.rs` (`decode_contents`) and its alignment
 * `crates/io/src/dxf_read.rs` (`text_from`, the MTEXT arm), MIT OR Apache-2.0
 * (vendor/cadcraft/README.md). Formatting (fonts, colors, heights inside the
 * text) is dropped: a floor plan underlay draws in one font, black.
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

/** MTEXT contents to plain lines: \P breaks a line, {} groups and \X...; switches go. */
export function plainMText(contents: string): string[] {
  let s = contents.replace(/\^J/g, "\n").replace(/\^I/g, "\t").replace(/\^ /g, "^");
  let out = "";
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i]!;
    if (ch === "{" || ch === "}") continue;
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = s[i + 1] ?? "";
    i += 1;
    if (next === "P" || next === "X") out += "\n";
    else if (next === "~") out += " ";
    else if (next === "\\" || next === "{" || next === "}") out += next;
    else if ("LlOoKkNn".includes(next)) continue;
    else if (next === "S") {
      // Stacked: 1/2, 1#2 or 1^2 reads as 1/2.
      const end = s.indexOf(";", i + 1);
      const body = end >= 0 ? s.slice(i + 1, end) : s.slice(i + 1);
      out += body.replace(/[#^]/g, "/");
      i = end >= 0 ? end : s.length;
    } else if ("ACcFfHhQTWpa".includes(next)) {
      // A switch with a value up to its semicolon.
      const end = s.indexOf(";", i + 1);
      i = end >= 0 ? end : s.length;
    } else out += next;
  }
  s = decodeTextCodes(out);
  return s.split("\n").map((line) => line.replace(/\t/g, "    ").replace(/\s+$/, ""));
}

const H_ALIGN = ["left", "center", "right"] as const;

/** One TEXT, ATTRIB or ATTDEF in its own coordinates. Null when it draws nothing. */
export function textOf(t: Tags, mirrorX: boolean): DxfText | null {
  const value = decodeTextCodes(t.str(1)).replace(/\s+$/, "");
  if (!value.trim()) return null;
  const hCode = t.int(72);
  const vCode = t.has(73) ? t.int(73) : t.int(74);
  const plainStart = hCode === 0 && vCode === 0;
  // Aligned (3) and Fit (5) run from the start point; Middle (4) centres both ways.
  const useAlign = !plainStart && hCode !== 3 && hCode !== 5 && t.has(11);
  const x = useAlign ? t.num(11) : t.num(10);
  const y = useAlign ? t.num(21) : t.num(20);
  const h = hCode === 1 || hCode === 4 ? "center" : hCode === 2 ? "right" : "left";
  const v = hCode === 4 ? "middle" : vCode === 1 ? "bottom" : vCode === 2 ? "middle" : vCode === 3 ? "top" : "baseline";
  const rotation = (t.num(50) * Math.PI) / 180;
  return {
    at: { x: mirrorX ? -x : x, y },
    height: Math.max(1e-9, Math.abs(t.num(40, 0.2))),
    rotation: mirrorX ? -rotation : rotation,
    lines: [value],
    h: mirrorX ? (h === "left" ? "right" : h === "right" ? "left" : h) : h,
    v,
    widthFactor: t.num(41, 1) > 0 ? t.num(41, 1) : 1,
    wrap: 0,
    spacing: 1,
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
  const lines = plainMText(raw);
  if (!lines.some((line) => line.trim())) return null;
  const dx = tags.num(11);
  const dy = tags.num(21);
  let rotation = dx !== 0 || dy !== 0 ? Math.atan2(dy, dx) : (tags.num(50) * Math.PI) / 180;
  let attach = Math.min(9, Math.max(1, tags.int(71, 1)));
  if (mirrorX) {
    // OCS (0,0,-1): read as CADCraft does, turned round with left and right swapped.
    rotation += Math.PI;
    if (attach % 3 === 1) attach += 2;
    else if (attach % 3 === 0) attach -= 2;
  }
  const row = Math.floor((attach - 1) / 3);
  return {
    // MTEXT's insertion point is in world coordinates already.
    at: { x: tags.num(10), y: tags.num(20) },
    height: Math.max(1e-9, Math.abs(tags.num(40, 0.2))),
    rotation,
    lines,
    h: H_ALIGN[(attach - 1) % 3]!,
    v: row === 0 ? "top" : row === 1 ? "middle" : "bottom",
    widthFactor: 1,
    wrap: Math.max(0, tags.num(41)),
    spacing: MTEXT_SPACING * (tags.num(44, 1) > 0 ? tags.num(44, 1) : 1),
  };
}
