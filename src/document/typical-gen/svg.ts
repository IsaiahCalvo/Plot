import { r4, type Drawing, type Prim } from "./geometry.ts";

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
      return `<ellipse cx="${r4(p.cx)}" cy="${r4(p.cy)}" rx="${r4(p.rx)}" ry="${r4(p.ry)}" stroke-width="${IN(p.sw)}" fill="#fff"/>`;
    case "text": {
      const rot = p.rot ? ` transform="rotate(${p.rot} ${r4(p.x)} ${r4(p.y)})"` : "";
      const w = p.bold ? ` font-weight="bold"` : "";
      const it = p.italic ? ` font-style="italic"` : "";
      const paint = p.halo ? ` stroke="#fff" stroke-width="${IN(2.2)}" paint-order="stroke"` : ` stroke="none"`;
      return `<text x="${r4(p.x)}" y="${r4(p.y)}" font-size="${IN(p.size)}" text-anchor="${p.anchor ?? "start"}"${paint}${w}${it}${rot}>${esc(p.s)}</text>`;
    }
  }
}

/** A standalone SVG, `pxPerIn` wide per paper inch (96 = true size on screen). */
export function drawingToSvg(d: Drawing, pxPerIn = 96, margin = 0.1): string {
  const w = d.width + 2 * margin;
  const h = d.height + 2 * margin;
  // Haloed words go last so they sit on top of the wires they name.
  const ordered = [...d.prims.filter((p) => !(p.t === "text" && p.halo)), ...d.prims.filter((p) => p.t === "text" && p.halo)];
  const body = ordered.map(primToSvg).join("\n");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${r4(w * pxPerIn)}" height="${r4(h * pxPerIn)}" viewBox="${-margin} ${-margin} ${r4(w)} ${r4(h)}">`,
    `<rect x="${-margin}" y="${-margin}" width="${r4(w)}" height="${r4(h)}" fill="#fff"/>`,
    `<g stroke="#000" stroke-linecap="round" stroke-linejoin="round" font-family="Calibri, Carlito, Arial, Helvetica, sans-serif" fill="#000">`,
    body,
    `</g></svg>`,
  ].join("\n");
}
