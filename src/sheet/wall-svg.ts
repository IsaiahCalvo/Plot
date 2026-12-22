import "../styles/walls.css";
import { haloAttrs } from "./halo.ts";
import type { Point } from "../document/geom.ts";
import type { SymbolMark } from "../document/openings.ts";
import { DOOR_TAG_PT, openingPickRing, openingRun, type DoorTag } from "../document/openings.ts";
import { DOOR_TAG_EDGE_IN, doorTagBaselineIn, doorTagPath } from "../document/print-door-tags.ts";
import type { Shape } from "../document/shapes.ts";
import type { Sheet } from "../document/sheet.ts";
import { wallOutline, type WallFillArea } from "../document/wall-geometry.ts";
import { fillSvg } from "../document/fill-paint.ts";
import { WALL_HATCH_SCALE } from "../document/fill-style.ts";
import { ARCH_LIGHT_LINE_IN } from "../document/print-arch-ink.ts";
import { sheetScale, WALL_FILL, WALL_SOLID, wallLineWeightIn, wallScene, ZONE_TINT_ALPHA, zoneTagLines, type WallScene } from "../document/wall-scene.ts";
import type { WallGeom } from "../document/walls.ts";
import { focusedOpening, noteSheet } from "./wall-focus.ts";
import { sceneLayers } from "../document/print-walls.ts";
import { deskFade, fadeAttr, fadedSvg } from "../document/layer-fade.ts";

/**
 * Walls, Openings and Zones on screen. The drawing is the same scene the issued
 * PDF prints (src/document/wall-scene.ts), at the same paper weights, so what he
 * sees is what goes to the GC. Selection marks here are interface: blue, and
 * held at a screen width.
 */

function n(value: number): string {
  return Number.isFinite(value) ? String(Math.round(value * 1000) / 1000) : "0";
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function ringsPath(rings: readonly (readonly Point[])[], px: number): string {
  return rings
    .filter((ring) => ring.length >= 2)
    .map((ring) => `M${ring.map((p) => `${n(p.xIn * px)} ${n(p.yIn * px)}`).join(" L")} Z`)
    .join(" ");
}

function markSvg(mark: SymbolMark, px: number, weightIn: number): string {
  if (mark.kind === "line") {
    const w = (mark.heavy ? weightIn : weightIn * 0.5) * px;
    return `<path d="M${n(mark.a.xIn * px)} ${n(mark.a.yIn * px)} L${n(mark.b.xIn * px)} ${n(mark.b.yIn * px)}" stroke-width="${n(w)}" />`;
  }
  if (mark.kind === "panel") {
    return `<path class="opening-panel" d="${ringsPath([mark.points], px)}" stroke-width="${n(weightIn * 0.5 * px)}" />`;
  }
  const end = mark.startRad + mark.sweepRad;
  const x0 = (mark.cx + Math.cos(mark.startRad) * mark.r) * px;
  const y0 = (mark.cy + Math.sin(mark.startRad) * mark.r) * px;
  const x1 = (mark.cx + Math.cos(end) * mark.r) * px;
  const y1 = (mark.cy + Math.sin(end) * mark.r) * px;
  const large = mark.sweepRad > Math.PI ? 1 : 0;
  return `<path d="M${n(x0)} ${n(y0)} A${n(mark.r * px)} ${n(mark.r * px)} 0 ${large} 1 ${n(x1)} ${n(y1)}" stroke-width="${n(weightIn * 0.5 * px)}" />`;
}

/**
 * A door number's tag: the same white pill and centered number the PDF prints
 * (print-door-tags.ts), at a fixed paper size and always upright.
 */
export function doorTagSvg(tag: DoorTag, px: number, ink: string): string {
  const path = doorTagPath(tag);
  const d = `M${n(path.start.xIn * px)} ${n(path.start.yIn * px)} ${path.segments
    .map((seg) => (seg.kind === "L" ? `L${n(seg.to.xIn * px)} ${n(seg.to.yIn * px)}` : `C${n(seg.c1.xIn * px)} ${n(seg.c1.yIn * px)} ${n(seg.c2.xIn * px)} ${n(seg.c2.yIn * px)} ${n(seg.to.xIn * px)} ${n(seg.to.yIn * px)}`))
    .join(" ")} Z`;
  const size = (DOOR_TAG_PT / 72) * px;
  return `<g class="door-tag"><path d="${d}" fill="#fff" stroke="${esc(ink)}" stroke-width="${n(DOOR_TAG_EDGE_IN * px)}" /><text x="${n(tag.at.xIn * px)}" y="${n(doorTagBaselineIn(tag) * px)}" font-size="${n(size)}" text-anchor="middle" fill="${esc(ink)}">${esc(tag.text)}</text></g>`;
}

/**
 * Over a Color Underlay the Walls, their doors and windows, and the Zones'
 * edges wear the same white casing drawn lines do: one white stroke `width`
 * wide under each outline, painted after the Zone fills and before the wall
 * bodies, so a wall reads on a dark roof the way a road reads on a map.
 */
export function wallSceneCasingSvg(scene: WallScene, sheet: Sheet, px: number, width: (weightIn: number) => number): string {
  const wall = width(scene.stroke.weightIn);
  const bodies = scene.bodies.map((body) => `<path d="${ringsPath(body.rings, px)}" stroke-width="${n(wall)}" />`).join("");
  const openings = scene.openings
    .flatMap((item) => item.marks.map((mark) => markSvg(mark, px, scene.stroke.weightIn)))
    .map((mark) => mark.replace(/stroke-width="[^"]*"/, `stroke-width="${n(wall)}"`))
    .join("");
  const zones = scene.zones
    .map((zone) => {
      const shape = sheet.shapes.find((item) => item.id === zone.shapeId);
      return `<path d="${ringsPath([zone.points], px)}" stroke-width="${n(width(shape?.stroke.weightIn ?? scene.stroke.weightIn))}" />`;
    })
    .join("");
  return `<g class="plan-casing-plain" fill="none" stroke="#fff" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${zones}${bodies}${openings}</g>`;
}


/**
 * Where walls paint their Fill: Solid lays the poche gray; Hatch lays thin 45°
 * lines over white, clipped to the area; a None wall paints nothing, so the
 * Underlay shows through. print-walls.ts paints the same.
 */
export function wallFillSvg(area: WallFillArea, px: number, ink: string, strokePx: number): string {
  void strokePx;
  const paint = area.paint ?? (area.fill === "solid" ? { kind: "solid" as const, color: WALL_SOLID } : { kind: "hatch" as const, pattern: "ANSI31", color: ink, scale: WALL_HATCH_SCALE, angleDeg: 0 });
  // The same Fill painter shapes use (fill-paint.ts); a hatched wall keeps white under its lines.
  const svg = fillSvg(paint, area.rings, px, "wall-fill", { under: WALL_FILL, lineIn: ARCH_LIGHT_LINE_IN });
  return svg.replace(`class="wall-fill"`, `class="wall-fill" data-wall-fill="${area.fill}"`).replace(`class="hatch-lines"`, `class="hatch-lines wall-hatch"`);
}

/** Zones and wall bodies: painted under every other Shape. `casing` goes between them. */
export function wallSceneBelowSvg(scene: WallScene, px: number, casing = "", sheet?: Sheet): string {
  // Each part fades by its Layer's opacity, as print-walls.ts prints it: a Zone by its own, the joined walls by theirs.
  const layers = sheet ? sceneLayers(sheet) : null;
  const zones = scene.zones
    .map((zone) => `<path class="zone-fill" d="${ringsPath([zone.points], px)}" fill="${esc(zone.color)}" fill-opacity="${ZONE_TINT_ALPHA}"${fadeAttr(deskFade(layers?.zone(zone)))} />`)
    .join("");
  const w = scene.stroke.weightIn * px;
  const fills = (scene.fills ?? []).map((area) => wallFillSvg(area, px, scene.stroke.color, w)).join("");
  const bodies = scene.bodies
    .map((body) => {
      const ink = `fill="none" stroke="${esc(body.color ?? scene.stroke.color)}"`;
      if (!body.edges) {
        return `<path class="wall-body" d="${ringsPath(body.rings, px)}" ${ink} fill-rule="evenodd" stroke-width="${n(wallLineWeightIn(body.weightIn ?? scene.stroke.weightIn) * px)}" />`;
      }
      // Walls of different weights or dashes joined in one run: each face at its own wall's weight and dash.
      const byLook = new Map<string, { w: number; dash: readonly number[]; color: string; d: string }>();
      for (const e of body.edges) {
        const color = e.color ?? scene.stroke.color;
        const key = `${e.weightIn}|${(e.dash ?? []).join(",")}|${color}`;
        const run = byLook.get(key) ?? { w: e.weightIn, dash: e.dash ?? [], color, d: "" };
        run.d += `M${n(e.a.xIn * px)} ${n(e.a.yIn * px)} L${n(e.b.xIn * px)} ${n(e.b.yIn * px)} `;
        byLook.set(key, run);
      }
      return [...byLook.values()]
        .map((run) => `<path class="wall-body" d="${run.d.trim()}" fill="none" stroke="${esc(run.color)}" stroke-linecap="${run.dash.length ? "butt" : "round"}" stroke-width="${n(wallLineWeightIn(run.w) * px)}"${run.dash.length ? ` stroke-dasharray="${run.dash.map((v) => n(v * px)).join(" ")}"` : ""} />`)
        .join("");
    })
    .join("");
  return `<g class="wall-scene" aria-hidden="true">${zones}${casing}${fadedSvg(`${fills}${bodies}`, deskFade(layers?.walls))}</g>`;
}

/**
 * Door and window symbols with their pick areas, and the zone tags: painted
 * over the Shapes so a door swing inside a Zone still takes the click. Along its
 * Wall an opening takes a press as wide as the Wall does (`hitUnits`): a window's
 * own area is only the Wall's thickness, a pixel or two, and the Wall took the rest.
 */
export function wallSceneAboveSvg(scene: WallScene, sheet: Sheet, px: number, hitUnits = 0): string {
  noteSheet(sheet, sheetScale(sheet));
  const focus = focusedOpening();
  const layers = sceneLayers(sheet);
  const openings = scene.openings
    .map((item) => {
      const wall = sheet.shapes.find((shape) => shape.id === item.wallId);
      const opening = wall?.geom.kind === "wall" ? wall.geom.openings.find((o) => o.id === item.openingId) : undefined;
      if (!wall || wall.geom.kind !== "wall" || !opening) {
        return "";
      }
      const picked = focus?.wallId === item.wallId && focus.openingId === item.openingId;
      const ring = ringsPath([openingPickRing(wall.geom, opening)], px);
      const [a, b] = openingRun(wall.geom, opening);
      const reach = hitUnits > 0 ? `<path class="opening-hit" d="M${n(a.xIn * px)} ${n(a.yIn * px)} L${n(b.xIn * px)} ${n(b.yIn * px)}" style="stroke:transparent;stroke-width:${n(hitUnits)}" />` : "";
      const marks = item.marks.map((mark) => markSvg(mark, px, scene.stroke.weightIn)).join("");
      const tag = item.tag ? doorTagSvg(item.tag, px, scene.stroke.color) : "";
      return `<g class="opening-mark ${picked ? "is-selected" : ""}"${fadeAttr(deskFade(layers.opening(item)))} data-opening-id="${esc(item.openingId)}" data-opening-wall="${esc(item.wallId)}"><path class="opening-hit" d="${ring}" />${reach}${picked ? `<path class="opening-frame" d="${ring}" />` : ""}<g class="opening-ink" stroke="${esc(item.color ?? scene.stroke.color)}" fill="${WALL_FILL}">${marks}</g>${tag}</g>`;
    })
    .join("");
  const tags = scene.zones
    .filter((zone) => !zone.hidden)
    .map((zone) => {
      const x = zone.at.xIn * px;
      const lines = zoneTagLines(zone)
        .map((line) => {
          const size = (line.pt / 72) * px;
          return `<text class="zone-${line.role}" x="${n(x)}" y="${n((zone.at.yIn + line.dyIn) * px)}" font-size="${n(size)}" fill="${esc(zone.color)}" ${haloAttrs(size)}>${esc(line.text)}</text>`;
        })
        .join("");
      return `<g class="zone-tag" aria-hidden="true"${fadeAttr(deskFade(layers.zone(zone)))}>${lines}</g>`;
    })
    .join("");
  return `<g class="wall-scene-above">${openings}${tags}</g>`;
}

/** The piece of one wall, square-ended, for its selection outline. */
function wallRect(geom: WallGeom): Point[] {
  const len = Math.max(Math.hypot(geom.b.xIn - geom.a.xIn, geom.b.yIn - geom.a.yIn), 1e-6);
  const nx = (-(geom.b.yIn - geom.a.yIn) / len) * (geom.thicknessIn / 2);
  const ny = ((geom.b.xIn - geom.a.xIn) / len) * (geom.thicknessIn / 2);
  return [
    { xIn: geom.a.xIn + nx, yIn: geom.a.yIn + ny },
    { xIn: geom.b.xIn + nx, yIn: geom.b.yIn + ny },
    { xIn: geom.b.xIn - nx, yIn: geom.b.yIn - ny },
    { xIn: geom.a.xIn - nx, yIn: geom.a.yIn - ny },
  ];
}

/**
 * The per-Shape parts `svgForShape` wraps for a Wall or a Zone: a fat
 * transparent hit target and, when picked or hovered, a blue outline.
 */
export function wallShapeParts(shape: Shape, px: number, hitUnits: number): { visible: string; extras: string } {
  const geom = shape.geom;
  if (geom.kind === "wall") {
    const d = `M${n(geom.a.xIn * px)} ${n(geom.a.yIn * px)} L${n(geom.b.xIn * px)} ${n(geom.b.yIn * px)}`;
    const width = Math.max(geom.thicknessIn * px, hitUnits);
    return {
      extras: `<path class="wall-hit" d="${d}" fill="none" stroke="transparent" stroke-width="${n(width)}" stroke-linecap="butt" />`,
      visible: `<path class="shape-stroke wall-outline" d="${ringsPath([wallRect(geom)], px)}" fill="none" />`,
    };
  }
  if (geom.kind === "zone") {
    const d = ringsPath([geom.points], px);
    return {
      // Fill only: the room's edge is the Walls' inside face, and a fat edge here would steal their press.
      extras: `<path class="zone-hit" d="${d}" fill="transparent" stroke="none" />`,
      visible: `<path class="shape-stroke zone-outline" d="${d}" fill="none" stroke="${esc(shape.stroke.color)}" />`,
    };
  }
  return { visible: "", extras: "" };
}

/** The Wall tool's draft: the run so far, joined, in selection blue. */
export function wallDraftSvg(points: readonly Point[], thicknessIn: number, px: number, closed = false): string {
  if (points.length < 2) {
    return "";
  }
  const corners = closed ? [...points, points[0]!] : points;
  const walls = corners.slice(1).map((b, index) => ({
    id: `draft-${index}`,
    geom: { kind: "wall" as const, a: corners[index]!, b, thicknessIn, fill: "solid" as const, openings: [] },
  }));
  const bodies = wallOutline(walls.filter((wall) => Math.hypot(wall.geom.b.xIn - wall.geom.a.xIn, wall.geom.b.yIn - wall.geom.a.yIn) > 1e-4)).bodies;
  return bodies.map((body) => `<path class="wall-draft" d="${ringsPath(body.rings, px)}" fill-rule="evenodd" />`).join("");
}

export { wallScene };
