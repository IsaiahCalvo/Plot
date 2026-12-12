import { getBodyFace, r4, setBodyFace, type Drawing, type Face, type Prim } from "./geometry.ts";

/**
 * Paper-inch geometry to an SVG string. The viewBox is in inches; stroke
 * widths and text sizes arrive in points and are converted here.
 */

const IN = (pt: number) => r4(pt / 72);

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function dash(d?: number[]): string {
  return d ? ` stroke-dasharray="${d.map(IN).join(" ")}"` : "";
}

export function primToSvg(p: Prim): string {
  switch (p.t) {
    case "line":
      return `<line x1="${r4(p.x1)}" y1="${r4(p.y1)}" x2="${r4(p.x2)}" y2="${r4(p.y2)}" stroke-width="${IN(p.w)}"${dash(p.dash)}/>`;
    case "poly": {
      const pts = p.pts.map(([x, y]) => `${r4(x)},${r4(y)}`).join(" ");
      const tag = p.closed || p.fill ? "polygon" : "polyline";
      return `<${tag} points="${pts}" stroke-width="${IN(p.w)}" fill="${p.fill ?? "none"}"${dash(p.dash)}/>`;
    }
    case "rect":
      return `<rect x="${r4(p.x)}" y="${r4(p.y)}" width="${r4(p.w)}" height="${r4(p.h)}" stroke-width="${IN(p.sw)}" fill="${p.fill ?? "none"}"${dash(p.dash)}/>`;
    case "circle":
      return `<circle cx="${r4(p.cx)}" cy="${r4(p.cy)}" r="${r4(p.r)}" stroke-width="${IN(p.sw)}" fill="${p.fill ?? "none"}"/>`;
    case "ellipse":
      // Open: a cable passes through its code tag, as on SE-011.
      return `<ellipse cx="${r4(p.cx)}" cy="${r4(p.cy)}" rx="${r4(p.rx)}" ry="${r4(p.ry)}" stroke-width="${IN(p.sw)}" fill="none"/>`;
    case "path": {
      const d = p.segs.map((sg) => sg[0] + (sg.length > 1 ? sg.slice(1).map((n) => r4(n as number)).join(" ") : "")).join("");
      const stroke = p.w > 0 ? ` stroke-width="${IN(p.w)}"${p.stroke ? ` stroke="${p.stroke}"` : ""}` : ` stroke="none"`;
      const rule = p.evenOdd ? ` fill-rule="evenodd"` : "";
      return `<path d="${d}"${stroke} fill="${p.fill ?? "none"}"${rule}${dash(p.dash)}/>`;
    }
    case "text": {
      const rot = p.rot ? ` transform="rotate(${p.rot} ${r4(p.x)} ${r4(p.y)})"` : "";
      const w = p.bold ? ` font-weight="bold"` : "";
      const it = p.italic ? ` font-style="italic"` : "";
      const face = FAMILY[p.font ?? getBodyFace()];
      const paint = p.halo ? ` stroke="#fff" stroke-width="${IN(1.2)}" paint-order="stroke"` : ` stroke="none"`;
      // Verdana's free stand-in (DejaVu Sans) is fitted to the width Schneider's Verdana set.
      const fit = p.len && (p.font ?? getBodyFace()) === "verdana" ? ` textLength="${r4(p.len)}" lengthAdjust="spacingAndGlyphs"` : "";
      // Schneider's double spaces after a full stop (550 Madison's notes) are kept, not collapsed.
      const keep = p.s.includes("  ") || p.tail ? ` xml:space="preserve"` : "";
      const tail = p.tail ? `<tspan font-family="${FAMILY[p.tail.font]}">${esc(p.tail.s)}</tspan>` : "";
      return `<text x="${r4(p.x)}" y="${r4(p.y)}" font-family="${face}" font-size="${IN(p.size)}" text-anchor="${p.anchor ?? "start"}"${paint}${w}${it}${rot}${fit}${keep}>${esc(p.s)}${tail}</text>`;
    }
  }
}

/** Font stacks: the real face first, then its metric-compatible open twin. */
export const FAMILY: Record<Face, string> = {
  calibri: "Calibri, Carlito, sans-serif",
  arial: "Arial, &apos;Liberation Sans&apos;, Helvetica, sans-serif",
  verdana: "&apos;DejaVu Sans&apos;, &apos;Bitstream Vera Sans&apos;, Verdana, sans-serif",
};

/** A standalone SVG, `pxPerIn` wide per paper inch (96 = true size on screen). */
export interface SvgOptions {
  /** Extra CSS inside the SVG, e.g. @font-face rules that load Carlito. */
  css?: string;
}

export function drawingToSvg(d: Drawing, pxPerIn = 96, margin = 0.1, options: SvgOptions = {}): string {
  const w = d.width + 2 * margin;
  const h = d.height + 2 * margin;
  const prev = d.face ? setBodyFace(d.face) : getBodyFace();
  try {
    // Haloed words go last so they sit on top of the wires they name.
    const ordered = [...d.prims.filter((p) => !(p.t === "text" && p.halo)), ...d.prims.filter((p) => p.t === "text" && p.halo)];
    const body = ordered.map(primToSvg).join("\n");
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${r4(w * pxPerIn)}" height="${r4(h * pxPerIn)}" viewBox="${-margin} ${-margin} ${r4(w)} ${r4(h)}">`,
      options.css ? `<style>${options.css}</style>` : "",
      `<rect x="${-margin}" y="${-margin}" width="${r4(w)}" height="${r4(h)}" fill="#fff"/>`,
      `<g stroke="#000" stroke-linecap="round" stroke-linejoin="round" fill="#000">`,
      body,
      `</g></svg>`,
    ].join("\n");
  } finally {
    setBodyFace(prev);
  }
}
