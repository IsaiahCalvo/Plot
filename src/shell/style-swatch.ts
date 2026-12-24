import type { ByLayer } from "../document/layer-style.ts";
import { drawsCloud } from "../document/cloud-border.ts";
import { dashKeyOf, DASH_PRESETS } from "../document/dash-presets.ts";
import { canFill, fillOf, type FillStyle } from "../document/fill-style.ts";
import { commonPt } from "../document/line-weight.ts";
import type { Shape, StrokeStyle } from "../document/shapes.ts";

/**
 * The look of a pick or of a tool's next annotation, as one record: what the
 * settings row, the selection bar and the color pop-up all show. A swatch
 * button carries it (`data-fs-look`), so the pop-up can offer both its Fill and
 * its Border side and draw the sample on top, as Survey's does.
 */
export type StyleLook = {
  /** What the sample draws. */
  readonly kind: "box" | "ellipse" | "polygon" | "line" | "arrow" | "pen" | "text" | "callout" | "cloud";
  /** A color is null when the picks differ. */
  readonly line: { readonly color: string | null; readonly opacity: number | null; readonly byLayer: boolean; readonly pt: number | null; readonly style: string | null };
  /** Absent when nothing picked has an inside. */
  readonly fill?: { readonly color: string | "none" | null; readonly opacity: number | null };
};

export function common<T>(values: readonly T[]): T | null {
  return values.length > 0 && values.every((value) => value === values[0]) ? values[0]! : null;
}

export function lookOf(kind: StyleLook["kind"], strokes: readonly StrokeStyle[], styles: readonly string[], fills: readonly FillStyle[] | null): StyleLook {
  const by = (stroke: StrokeStyle, part: keyof ByLayer): boolean => stroke.byLayer?.[part] === true;
  return {
    kind,
    line: {
      color: common(strokes.map((stroke) => stroke.color.toLowerCase())),
      opacity: common(strokes.map((stroke) => stroke.opacity ?? 1)),
      byLayer: strokes.length > 0 && strokes.every((stroke) => by(stroke, "color")),
      pt: commonPt(strokes),
      style: common(styles),
    },
    ...(fills ? { fill: { color: common(fills.map((fill) => (fill.kind === "none" ? "none" : fill.color.toLowerCase()))), opacity: common(fills.map((fill) => (fill.kind === "none" ? 1 : fill.opacity ?? 1))) } } : {}),
  };
}

const KINDS: Readonly<Record<string, StyleLook["kind"]>> = { rectangle: "box", circle: "ellipse", cloud: "cloud", arrow: "arrow", pen: "pen", highlighter: "pen", freehand: "pen", text: "text", callout: "callout", polygon: "polygon", line: "line", polyline: "line", arc: "line" };

export const sampleKind = (tool: string): StyleLook["kind"] => KINDS[tool] ?? "line";

/** The Cloud tool's plain line is a cloud, as Survey names it. */
export const toolStyleKey = (tool: string, dash: readonly number[]): string => {
  const key = dashKeyOf(dash);
  return tool === "cloud" && key === "solid" ? "cloud" : key;
};

/** A line's style as the list names it: a dash choice's key, or "cloud". */
export const styleKeyOf = (shape: Shape): string => (shape.geom.kind === "cloud" ? toolStyleKey("cloud", shape.stroke.dash) : drawsCloud(shape) ? "cloud" : dashKeyOf(shape.stroke.dash));

export function lookOfShapes(shapes: readonly Shape[]): StyleLook {
  const geom = shapes[0]?.geom;
  const kind = !geom ? "line"
    : geom.kind === "rectangle" ? "box"
      : geom.kind === "circle" || (geom.kind === "curve" && geom.ellipse) ? "ellipse"
        : geom.kind === "polyline" ? (geom.closed ? "polygon" : "line")
          : geom.kind === "curve" && !geom.spline ? "pen" : geom.kind === "cloud" || geom.kind === "arrow" || geom.kind === "pen" || geom.kind === "text" || geom.kind === "callout" ? geom.kind : "line";
  return lookOf(kind, shapes.map((shape) => shape.stroke), shapes.map(styleKeyOf), shapes.length > 0 && shapes.every(canFill) ? shapes.map(fillOf) : null);
}

export function lookAttr(look: StyleLook): string {
  return `data-fs-look="${JSON.stringify(look).replaceAll("&", "&amp;").replaceAll('"', "&quot;")}"`;
}

export function readLook(button: HTMLElement): StyleLook | null {
  try {
    return button.dataset.fsLook ? (JSON.parse(button.dataset.fsLook) as StyleLook) : null;
  } catch {
    return null;
  }
}

/** Survey's sample on top of the pop-up: the annotation small, in its own colors. The pop-up sets the four `--cp-*` colors. */
export function sampleSvg(look: StyleLook): string {
  const width = Math.min(8, Math.max(1, (look.line.pt ?? 2) * 0.75));
  const dash = (DASH_PRESETS.find((preset) => preset.key === look.line.style)?.dash ?? []).map((part) => Math.round(part * 72 * Math.max(1, width / 2) * 10) / 10).join(" ");
  const line = `stroke="var(--cp-line)" stroke-opacity="var(--cp-line-a)" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"${dash ? ` stroke-dasharray="${dash}"` : ""}`;
  const both = `fill="var(--cp-fill)" fill-opacity="var(--cp-fill-a)" ${line}`;
  const cloud = `<path d="M57 13a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 9 0a5 5 0 0 1 0 8a5 5 0 0 1 -9 7a5 5 0 0 1 -9 0a5 5 0 0 1 -9 0a5 5 0 0 1 -9 0a5 5 0 0 1 -9 0a5 5 0 0 1 -9 0a5 5 0 0 1 -9 -7a5 5 0 0 1 0 -8z" ${both}/>`;
  const drawn: Record<StyleLook["kind"], string> = {
    box: `<rect x="58" y="11" width="76" height="19" ${both}/>`,
    ellipse: `<ellipse cx="96" cy="20.5" rx="38" ry="12" ${both}/>`,
    polygon: `<path d="M60 22 78 8h34l22 10-14 15H74z" ${both}/>`,
    line: `<path d="M58 20.5h76" fill="none" ${line}/>`,
    arrow: `<path d="M58 20.5h76" fill="none" ${line}/><path d="m126 13 8 7.500-8 7.500" fill="none" ${line.replace(/ stroke-dasharray="[^"]*"/, "")}/>`,
    pen: `<path d="M58 26c14-22 20-16 26-6s16 10 24-2 18-8 26-2" fill="none" ${line}/>`,
    text: `<text x="96" y="27" text-anchor="middle" font-size="18" fill="var(--cp-line)" fill-opacity="var(--cp-line-a)">Text</text>`,
    callout: `<path d="M60 31 84 20" fill="none" ${line}/><rect x="84" y="10" width="50" height="20" ${both}/>`,
    cloud,
  };
  return `<svg viewBox="0 0 192 41" width="192" height="41" aria-hidden="true">${look.line.style === "cloud" ? cloud : drawn[look.kind]}</svg>`;
}
