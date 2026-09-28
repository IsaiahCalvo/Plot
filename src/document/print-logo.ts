import { EDC_LOGO_SVG as logoSvg } from "./print-logo-svg.ts";
import { parseSvgPath, type FigSegment } from "./print-svg-path.ts";

/**
 * The Eastern DataComm logo the title block shows (src/assets/edc-logo.svg),
 * read from a checked copy of the file the screen's `<img>` loads, so the printed mark is
 * the same vector outline in the same two colours.
 */
export type LogoPath = { readonly fill: string; readonly segments: readonly FigSegment[] };

function viewBox(svg: string): { w: number; h: number } {
  const match = /viewBox="\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*"/.exec(svg);
  return { w: Number(match?.[1] ?? 202), h: Number(match?.[2] ?? 43) };
}

const BOX = viewBox(logoSvg);

export const EDC_LOGO_VIEWBOX = BOX;
export const EDC_LOGO_ASPECT = BOX.w / BOX.h;

export const EDC_LOGO_PATHS: readonly LogoPath[] = [...logoSvg.matchAll(/<path\b[^>]*>/g)].map((match) => {
  const tag = match[0];
  const d = /\sd="([^"]*)"/.exec(tag)?.[1] ?? "";
  const fill = /\sfill="([^"]*)"/.exec(tag)?.[1] ?? "#000000";
  return { fill, segments: parseSvgPath(d) };
});

function hex(color: string): string {
  const raw = color.replace("#", "");
  const full = raw.length === 3 ? [...raw].map((ch) => ch + ch).join("") : raw.padEnd(6, "0");
  return [0, 2, 4].map((i) => Number((Number.parseInt(full.slice(i, i + 2), 16) / 255).toFixed(4)).toString()).join(" ");
}

const num = (value: number): string => Number(value.toFixed(3)).toString();

/**
 * PDF operators that fill the logo into `box`, given in the caller's own
 * y-down units (the title block draws it inside the strip's frame, in points).
 */
export function logoOperators(box: { x: number; y: number; w: number; h: number }): string {
  const sx = box.w / BOX.w;
  const sy = box.h / BOX.h;
  const p = (pt: { x: number; y: number }): string => `${num(box.x + pt.x * sx)} ${num(box.y + pt.y * sy)}`;
  const out: string[] = [];
  for (const path of EDC_LOGO_PATHS) {
    const parts: string[] = [];
    for (const seg of path.segments) {
      if (seg.kind === "M") {
        parts.push(`${p(seg.to)} m`);
      } else if (seg.kind === "L") {
        parts.push(`${p(seg.to)} l`);
      } else if (seg.kind === "C") {
        parts.push(`${p(seg.c1)} ${p(seg.c2)} ${p(seg.to)} c`);
      } else {
        parts.push("h");
      }
    }
    out.push(`${hex(path.fill)} rg`, `${parts.join(" ")} f`);
  }
  return out.join("\n");
}
