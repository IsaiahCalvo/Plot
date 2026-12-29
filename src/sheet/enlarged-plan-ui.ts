import { slot } from "../shell/paint-slots.ts";
import "../styles/enlarged-plans.css";
import { kitHandlesHtml } from "./kit-html.ts";
import { findBlock, type Device, type Stencil } from "../document/device.ts";
import { isLayerHidden, isDeviceHidden, LAYER_VIEWS } from "../document/layers.ts";
import type { Sheet } from "../document/sheet.ts";
import type { Closet } from "../document/links/types.ts";
import { underlayDisplayOf } from "../document/underlay-display.ts";
import { sheetSeenBy } from "../document/print-enlarged.ts";
import { planToPaper, sheetViewports, viewportCrop, viewportScaleLabel, viewportTitle, viewShows, type PlotViewport } from "../document/viewports.ts";
import { figureSvg } from "./figures.ts";
import { drawnSymbol, type SymbolHost } from "../document/plan-symbols.ts";
import { viewportCardHtml } from "./viewport-card.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { viewNorthPrims } from "../document/plan-furniture.ts";
import { CALLOUT_BUBBLE_R_IN, primsColumn, sheetCalloutPrims, titleBubblePrims, titleBubbleSpot } from "../document/view-callout.ts";

/**
 * The added views on the desk (docs/ui/viewports/DESIGN.md; ledger G14's
 * enlarged plans). Each one is a frame on the paper: the plan inside it at
 * its own scale and turn (the Underlay crop, then the Sheet's own Shape and
 * Pathway layers with their hooks taken off), the Devices it shows at their
 * paper size, and its title and scale under it, as print-enlarged.ts prints
 * it. The frame drags to move; the corner grip resizes it; a click picks it
 * and opens its card. The live view (Viewport mode in it) is drawn by the
 * desk's one live plan instead, so it is skipped here.
 */

let pickedId: string | null = null;

export function pickedEnlargedPlan(): string | null {
  return pickedId;
}

export function pickEnlargedPlan(id: string | null): void {
  pickedId = id;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type ViewHost = SymbolHost & {
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly closets?: readonly Closet[];
  readonly layers?: readonly { readonly id: string; readonly name: string }[];
};

/** The Sheet's live layer markup as a still picture: every `data-` hook off, so no desk lookup lands on it. */
export function passivePlanHtml(html: string): string {
  return html.replace(/\sdata-[a-z0-9-]+(="[^"]*")?/g, "").replace(/\stabindex="[^"]*"/g, "");
}

/**
 * The live device layer as a still picture (the main view while an added view
 * is live): the same marks and full tag bubbles as the plan, with every hook a
 * desk lookup reads taken off. `data-tag-for` keeps the tag layout working.
 */
export function stillDeviceLayerHtml(html: string): string {
  return html
    .replace(/\sdata-device-layer\b/g, "")
    .replace(/\sdata-block-id="[^"]*"/g, "")
    .replace(/\sdata-device-id="/g, ' data-tag-for="');
}

function symbolOf(host: ViewHost, device: Device, turn: number): string {
  const drawn = drawnSymbol(host, device);
  if (!drawn) return "";
  const deg = (drawn.turnDeg + turn) % 360;
  return figureSvg(drawn.key, deg ? `style="transform:rotate(${deg}deg)"` : "", drawn.style, deg);
}

function devicesHtml(host: ViewHost, sheet: Sheet, vp: PlotViewport, px: number): string {
  const seen = sheetSeenBy(sheet, vp);
  return host.devices
    .flatMap((device) => {
      const p = device.placement;
      if (p.kind !== "placed" || p.sheetId !== sheet.id || isDeviceHidden(seen.layerStates, device) || !viewShows(vp, p)) return [];
      if (!findBlock(host.stencil, device.blockId)) return [];
      const at = planToPaper(vp, p);
      const left = (at.xIn - vp.frame.xIn - p.widthIn / 2) * px;
      const top = (at.yIn - vp.frame.yIn - p.heightIn / 2) * px;
      return [
        `<span class="enlarged-plan-device" style="left:${left}px;top:${top}px;width:${p.widthIn * px}px;height:${p.heightIn * px}px">${symbolOf(host, device, vp.rotationDeg)}<span class="enlarged-plan-tag">${esc(device.name)}</span></span>`,
      ];
    })
    .join("");
}

/**
 * The turned box that holds the plan: the unturned crop at the view's zoom,
 * centered on the frame and turned about its middle. The Underlay paints into
 * its crop (enlarged-plan-paint.ts); the plan's layers sit in a world the size
 * of the main view, scaled and slid so the crop fills the box.
 */
/** The Highlighters' ink in the plan's still picture (draw-ui.ts renderHighlightLayerHtml), when there is any. */
const HIGHLIGHTS = /<svg class="shape-layer highlight-layer" style="[^"]*"[\s\S]*?<\/svg>/;

function viewBoxHtml(sheet: Sheet, vp: PlotViewport, px: number, planHtml: string, mainSize: { w: number; h: number }): string {
  const crop = viewportCrop(vp);
  const w = crop.widthIn * vp.k * px;
  const h = crop.heightIn * vp.k * px;
  const left = (vp.frame.widthIn * px - w) / 2;
  const top = (vp.frame.heightIn * px - h) / 2;
  const turn = vp.rotationDeg ? `;transform:rotate(${vp.rotationDeg}deg)` : "";
  const world = `--view-k:${vp.k};width:${mainSize.w * px}px;height:${mainSize.h * px}px;transform:scale(${vp.k}) translate(${-crop.xIn * px}px, ${-crop.yIn * px}px)`;
  const tone = underlayDisplayOf(sheet.viewport.underlay).tone;
  // The world is scaled, so what is in it blends inside it only: the ink that multiplies over the plan gets a world of its own.
  const highlights = HIGHLIGHTS.exec(planHtml)?.[0] ?? "";
  return `<div class="enlarged-plan-view" data-tone="${tone}" style="left:${left}px;top:${top}px;width:${w}px;height:${h}px${turn}">
      <div class="enlarged-plan-crop" data-enlarged-crop></div>
      <div class="enlarged-plan-world" style="${world}">${highlights ? planHtml.replace(highlights, "") : planHtml}</div>
      ${highlights ? `<div class="enlarged-plan-world" style="${world};mix-blend-mode:multiply">${highlights}</div>` : ""}
    </div>`;
}

/** The key plan's view of the whole floor (key-plan-view.ts): the floor plan alone, painted into its crop like any view. */
export function keyPictureHtml(sheet: Sheet, vp: PlotViewport, px: number): string {
  const main = viewportBoxInches(sheet);
  return `<div class="viewport-picture key-plan-picture" data-viewport-picture="key" aria-hidden="true" style="left:${vp.frame.xIn * px}px;top:${vp.frame.yIn * px}px;width:${vp.frame.widthIn * px}px;height:${vp.frame.heightIn * px}px">${viewBoxHtml(sheet, vp, px, "", { w: main.w, h: main.h })}</div>`;
}

/** The shape as CSS clip-path: polygon() in the frame's own box. */
export function shapeClipCss(vp: PlotViewport): string {
  if (vp.clip.kind !== "polygon") return "";
  const f = vp.frame;
  const pts = vp.clip.points.map((p) => `${(((p.xIn - f.xIn) / f.widthIn) * 100).toFixed(3)}% ${(((p.yIn - f.yIn) / f.heightIn) * 100).toFixed(3)}%`);
  return `polygon(${pts.join(", ")})`;
}

/**
 * A shaped view's edge, and, while it is picked, a handle on each point to
 * drag and a small one in the middle of each edge that adds a point there
 * (view-shape-bind.ts). Paper pixels in the frame's own box.
 */
function shapeHtml(vp: PlotViewport, px: number, picked: boolean): string {
  if (vp.clip.kind !== "polygon") return "";
  const f = vp.frame;
  const pts = vp.clip.points.map((p) => ({ x: (p.xIn - f.xIn) * px, y: (p.yIn - f.yIn) * px }));
  const line = pts.map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(" ");
  const outline = `<svg class="enlarged-plan-outline" width="${f.widthIn * px}" height="${f.heightIn * px}" aria-hidden="true"><polygon points="${line}"/></svg>`;
  if (!picked) return outline;
  const handles = pts
    .map((p, i) => {
      const next = pts[(i + 1) % pts.length]!;
      return `<span class="view-shape-point" data-view-point="${i}" style="left:${p.x}px;top:${p.y}px" title="Drag to move this point. Double-click to remove it."></span><span class="view-shape-insert" data-view-insert="${i}" style="left:${(p.x + next.x) / 2}px;top:${(p.y + next.y) / 2}px" title="Click to add a point here"></span>`;
    })
    .join("");
  return outline + handles;
}

/**
 * The callouts on the main plan (view-callout.ts) as one SVG in the main
 * view's inches: drawn in the live plan's world, so they pan and zoom with
 * it, and in the main view's picture while he works in an added view.
 */
export function calloutsSvgHtml(sheet: Sheet, pxPerIn: number): string {
  // The Enlarged views Layer off: no callout either, as in print (print-enlarged.ts drawEnlargedPlans).
  if (isLayerHidden(sheet.layerStates, LAYER_VIEWS)) return "";
  const prims = sheetCalloutPrims(sheet);
  if (prims.length === 0) return "";
  const box = viewportBoxInches(sheet);
  const item = generatedColumnSvg({ ...primsColumn(prims, box.w, box.h), typicalId: "view-callouts" });
  return `<svg class="view-callouts" data-view-callouts aria-hidden="true" width="${box.w * pxPerIn}" height="${box.h * pxPerIn}" viewBox="0 0 ${box.w} ${box.h}">${item}</svg>`;
}

/** A called-out view's title bubble, in the frame's own pixels under it. */
function titleBubbleHtml(sheet: Sheet, vp: PlotViewport, px: number): string {
  const prims = titleBubblePrims(sheet, vp);
  if (prims.length === 0) return "";
  const r = CALLOUT_BUBBLE_R_IN;
  const spot = titleBubbleSpot(vp);
  // Prims are paper inches; the box is the bubble's square, placed under the frame.
  const x = spot.cx - r - 0.02;
  const y = spot.cy - r - 0.02;
  const size = r * 2 + 0.04;
  const item = generatedColumnSvg({ ...primsColumn(prims, size, size), typicalId: "view-title-bubble" });
  return `<svg class="view-title-bubble" aria-hidden="true" style="left:${(x - vp.frame.xIn) * px}px;top:${(y - vp.frame.yIn) * px}px" width="${size * px}" height="${size * px}" viewBox="${x} ${y} ${size} ${size}">${item}</svg>`;
}

/** A turned view's own north arrow at the end of its title (plan-furniture.ts viewNorthPrims), over the frame's box in paper inches. */
function viewNorthHtml(sheet: Sheet, vp: PlotViewport, px: number): string {
  const { widthIn: w, heightIn: h, xIn, yIn } = vp.frame;
  const prims = viewNorthPrims(sheet, vp, xIn + (vp.callout ? titleBubbleSpot(vp).shiftIn : 0));
  if (prims.length === 0) return "";
  const { widthIn, heightIn } = sheet.template.paper;
  const item = generatedColumnSvg({ ...primsColumn(prims, widthIn, heightIn), typicalId: "view-north" });
  return `<svg class="view-title-bubble view-north" aria-hidden="true" style="left:0;top:0" width="${w * px}" height="${h * px}" viewBox="${xIn} ${yIn} ${w} ${h}">${item}</svg>`;
}

/** The title and scale under the frame, Schneider style: bold title, the scale on the line under it. */
function titleHtml(vp: PlotViewport, sheet?: Sheet, px = 0): string {
  const bubble = sheet && vp.callout ? titleBubbleHtml(sheet, vp, px) : "";
  return `${bubble}${sheet ? viewNorthHtml(sheet, vp, px) : ""}<p class="enlarged-plan-caption"${bubble ? ` style="padding-left:${titleBubbleSpot(vp).shiftIn * px}px"` : ""}><span class="enlarged-plan-title">${esc(viewportTitle(vp))}</span><span class="enlarged-plan-scale">${esc(viewportScaleLabel(vp))}</span></p>`;
}

export function renderEnlargedPlansHtml(input: {
  host: ViewHost;
  sheet: Sheet;
  pxPerIn: number;
  /** The view Viewport mode works in: drawn by the live plan, not here. */
  liveId?: string | null;
  /** The plan's layers as a still picture (passivePlanHtml), the same for every view. */
  planHtml?: string;
  /** A view's own still picture of the plan, when its Layer opacities differ (Rayon's view overrides). Missing: planHtml. */
  viewPlanHtml?: (vp: PlotViewport) => string;
  /** The main view's Devices as the plan draws them (stillDeviceLayerHtml), while an added view is live. */
  mainDevicesHtml?: string;
  /** An added view's Devices as the Issue prints them, full tag bubbles and all (view-tags.ts). */
  viewDevicesHtml?: (vp: PlotViewport) => string;
}): string {
  const px = input.pxPerIn;
  const views = sheetViewports(input.sheet);
  const main = views[0]!;
  const size = { w: main.frame.widthIn, h: main.frame.heightIn };
  const planHtml = input.planHtml ?? "";
  // With an added view live, the main view is the picture, so the edit shows there at once.
  const mainPicture = input.liveId
    ? `<div class="viewport-picture" data-viewport-picture="main" aria-hidden="true" style="left:${main.frame.xIn * px}px;top:${main.frame.yIn * px}px;width:${main.frame.widthIn * px}px;height:${main.frame.heightIn * px}px">${
        // Each still picture is its own paint slot: an edit that shows in a view swaps that picture
        // alone. Left in the page's frame, every such edit built and bound the whole desk again:
        // 92 ms after each release inside an added view on a job of 143 Devices (2026-11-10).
        slot("view-still-main", input.mainDevicesHtml !== undefined
          ? viewBoxHtml(input.sheet, main, px, planHtml + calloutsSvgHtml(input.sheet, px) + input.mainDevicesHtml, size)
          : `${viewBoxHtml(input.sheet, main, px, planHtml + calloutsSvgHtml(input.sheet, px), size)}<div class="enlarged-plan-devices">${devicesHtml(input.host, input.sheet, main, px)}</div>`)
      }</div>`
    : "";
  // The Enlarged views Layer off: the added views go (one he is working in stays live).
  const viewsOff = isLayerHidden(input.sheet.layerStates, LAYER_VIEWS);
  const added = views
    .slice(viewsOff ? views.length : 1)
    .map((vp, index) => ({ vp, index }))
    .filter(({ vp }) => vp.id !== input.liveId)
    .map(({ vp, index }) => {
      const picked = vp.id === pickedId;
      const shaped = vp.clip.kind === "polygon";
      return `<div class="enlarged-plan${picked ? " is-picked" : ""}${vp.locked ? " is-locked" : ""}${shaped ? " is-shaped" : ""}" data-enlarged-plan="${esc(vp.id)}" data-kit-box style="left:${vp.frame.xIn * px}px;top:${vp.frame.yIn * px}px;width:${vp.frame.widthIn * px}px;height:${vp.frame.heightIn * px}px${shaped ? `;--view-clip:${shapeClipCss(vp)}` : ""}">
        ${shaped ? `<div class="enlarged-plan-hitshape"></div>` : ""}
        <div class="enlarged-plan-clip">${slot(`view-still-${index}`, viewBoxHtml(input.sheet, vp, px, input.viewPlanHtml ? input.viewPlanHtml(vp) : planHtml, size))}</div>
        <div class="enlarged-plan-devices">${slot(`view-still-devices-${index}`, input.viewDevicesHtml ? input.viewDevicesHtml(vp) : devicesHtml(input.host, input.sheet, vp, px))}</div>
        ${shapeHtml(vp, px, picked)}
        ${titleHtml(vp, input.sheet, px)}
        ${vp.locked ? "" : kitHandlesHtml((handle) => `data-enlarged-resize="${handle}"`, "enlarged-kit-handle")}
        ${picked ? viewportCardHtml(input.host, input.sheet, vp) : ""}
      </div>`;
    })
    .join("");
  const liveTitle = input.liveId ? views.find((vp) => vp.id === input.liveId) : undefined;
  // The live view keeps its title on the paper while he works in it.
  const live = liveTitle
    ? `<div class="enlarged-plan-live-title" style="left:${liveTitle.frame.xIn * px}px;top:${liveTitle.frame.yIn * px}px;width:${liveTitle.frame.widthIn * px}px;height:${liveTitle.frame.heightIn * px}px">${titleHtml(liveTitle, input.sheet, px)}</div>`
    : "";
  return mainPicture + added + live;
}
