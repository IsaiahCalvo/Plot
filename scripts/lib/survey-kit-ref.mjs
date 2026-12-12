// Survey's own handle sizing, loaded from /home/user/survey (read only) and drawn
// the way SVGSelectionOverlay.jsx draws it, for the side-by-side pictures in
// docs/ui/handles-v2/. Survey's files are plain ES modules in a package that is
// not marked as one, so they are read as text and imported from data URLs.
import { readFileSync } from "node:fs";

const SURVEY = process.env.SURVEY_REPO ?? "/home/user/survey";
const asUrl = (text) => `data:text/javascript;base64,${Buffer.from(text).toString("base64")}`;

export async function loadSurvey() {
  const style = readFileSync(`${SURVEY}/src/utils/handleStyle.js`, "utf8");
  const vis = readFileSync(`${SURVEY}/src/utils/selectionHandleVisibility.js`, "utf8").replace("'./handleStyle.js'", `'${asUrl(style)}'`);
  const math = readFileSync(`${SURVEY}/src/utils/svgTransformMath.js`, "utf8");
  const zoom = readFileSync(`${SURVEY}/src/utils/pdfZoomMath.js`, "utf8");
  return {
    vis: await import(asUrl(vis)),
    math: await import(asUrl(math)),
    zoom: await import(asUrl(zoom)),
    style: await import(asUrl(style)),
  };
}

/**
 * Survey's overlay round a box, as SVG in screen px. `box` is in Survey page
 * units (points); `s` is Survey's zoom. Sizes follow SVGSelectionOverlay.jsx.
 */
export function surveyOverlaySvg(S, box, s) {
  const inv = 1 / s;
  const visual = S.math.clampInverseScale(inv);
  const m = S.vis.getSelectionHandleVisualMetrics(visual);
  const spec = S.vis.getAdaptiveSelectionHandleSpec({ bboxWidth: box.w, bboxHeight: box.h, inverseScale: inv, padding: 2 });
  const pad = 2;
  const x0 = (box.x - pad) * s;
  const y0 = (box.y - pad) * s;
  const x1 = (box.x + box.w + pad) * s;
  const y1 = (box.y + box.h + pad) * s;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const ring = S.style.HANDLE_RING;
  const k = (v) => v * s;
  const parts = [`<rect x="${box.x * s}" y="${box.y * s}" width="${box.w * s}" height="${box.h * s}" fill="none" stroke="#111" stroke-width="${k(1)}"/>`];
  parts.push(`<rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" fill="none" stroke="${ring}" stroke-width="2" stroke-dasharray="4,4"/>`);
  const rotY = y0 - k(spec.rotationOffset);
  parts.push(`<line x1="${cx}" y1="${y0}" x2="${cx}" y2="${rotY}" stroke="#d1d1d1" stroke-width="${k(m.scale)}"/>`);
  parts.push(`<circle cx="${cx}" cy="${rotY}" r="${k(m.rotationR)}" fill="#fff" stroke="${ring}" stroke-width="${k(m.scale)}"/>`);
  const show = new Set(spec.resizeHandles);
  const at = { tl: [x0, y0], tr: [x1, y0], bl: [x0, y1], br: [x1, y1], mt: [cx, y0], mb: [cx, y1], ml: [x0, cy], mr: [x1, cy] };
  for (const id of ["tl", "tr", "bl", "br"]) {
    if (!show.has(id)) continue;
    parts.push(`<circle cx="${at[id][0]}" cy="${at[id][1]}" r="${k(m.cornerR)}" fill="#fff" stroke="${ring}" stroke-width="${k(m.cornerStrokeWidth)}"/>`);
  }
  for (const id of ["mt", "mb", "ml", "mr"]) {
    if (!show.has(id)) continue;
    const across = id === "mt" || id === "mb";
    const w = k(across ? m.hPillW : m.vPillW);
    const h = k(across ? m.hPillH : m.vPillH);
    parts.push(`<rect x="${at[id][0] - w / 2}" y="${at[id][1] - h / 2}" width="${w}" height="${h}" rx="${k(m.pillRx)}" fill="#fff" stroke="${ring}" stroke-width="${k(m.scale)}"/>`);
  }
  return { svg: parts.join(""), dotPx: k(m.cornerR) * 2, stemPx: k(spec.rotationOffset), extent: { x0, y0, x1, y1, top: rotY - k(m.rotationR) } };
}
