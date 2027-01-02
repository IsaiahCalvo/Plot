import { isReadOnlyTab } from "../shell/read-only.ts";
import { clipUv } from "../document/underlay-clip.ts";
import { shownUnderlay } from "../document/plan-marks.ts";
import type { Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { MIN_VIEW_IN, underlayOriginInView } from "../document/sheet-view.ts";
import { isLayerHidden } from "../document/layers.ts";
import { PX_PER_IN } from "./camera.ts";
import { paperInchesFromClient } from "./notes.ts";
import { imageUnderlaySrc, rasterPdfUnderlay } from "./underlay-raster.ts";
import { wheelIntent } from "./wheel.ts";
import { kitHandlesHtml, showKitSize } from "./kit-html.ts";
import { DRAG_START_PX, resizeAbout, resizeAnchorFor } from "./handle-kit.ts";
import { cornerOf } from "./handle-drag.ts";
import type { HandleId } from "./handles.ts";
import { holdFarSide } from "./hold-far-side.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function renderSheetViewsHtml(input: { sheet: Sheet; pxPerIn: number; liveViewId?: string | null }): string {
  return input.sheet.views
    .map((view) => {
      const live = input.liveViewId === view.id;
      const label = live
        ? `View · ${Math.round(view.zoom * 100)}% · Esc leaves`
        : `View · ${view.widthIn.toFixed(1)} × ${view.heightIn.toFixed(1)} in`;
      const filled = input.sheet.viewport.underlay ? " is-filled" : "";
      return `<div class="sheet-view${filled}" data-sheet-view="${escapeAttr(view.id)}" data-kit-box style="left:${view.xIn * input.pxPerIn}px;top:${view.yIn * input.pxPerIn}px;width:${view.widthIn * input.pxPerIn}px;height:${view.heightIn * input.pxPerIn}px"><div class="sheet-view-crop" data-sheet-view-crop></div><p class="sheet-view-label" data-sheet-view-move>${escapeAttr(label)}</p>${live ? "" : kitHandlesHtml((handle) => `data-sheet-view-handle="${handle}"`, "sheet-view-handle")}</div>`;
    })
    .join("");
}


export async function paintSheetViewCrops(root: ParentNode, sheet: Sheet): Promise<void> {
  const underlay = shownUnderlay(sheet);
  const hidden = underlay ? isLayerHidden(sheet.layerStates, underlay.layerId) : true;
  const box = viewportBoxInches(sheet);
  for (const frame of root.querySelectorAll<HTMLElement>("[data-sheet-view]")) {
    const crop = frame.querySelector<HTMLElement>("[data-sheet-view-crop]");
    const view = sheet.views.find((item) => item.id === frame.dataset.sheetView);
    if (!crop || !view) {
      continue;
    }
    crop.replaceChildren();
    if (!underlay || hidden) {
      continue;
    }
    const origin = underlayOriginInView({
      view,
      viewportOrigin: { x: box.x, y: box.y },
      placement: underlay.placement,
    });
    const graphic =
      underlay.source.kind === "image" ? document.createElement("img") : document.createElement("canvas");
    graphic.className = "underlay-graphic";
    graphic.style.left = `${origin.xIn * PX_PER_IN}px`;
    graphic.style.top = `${origin.yIn * PX_PER_IN}px`;
    graphic.style.width = `${underlay.placement.widthIn * PX_PER_IN}px`;
    graphic.style.height = `${underlay.placement.heightIn * PX_PER_IN}px`;
    graphic.style.transform = `scale(${view.zoom})`;
    graphic.style.transformOrigin = "0 0";
    // Crop plan (underlay-clip.ts): the boundary as shares of the page, cut on the picture itself.
    const c = clipUv(underlay);
    if (underlay.clip) graphic.style.clipPath = `inset(${c.v0 * 100}% ${(1 - c.u1) * 100}% ${(1 - c.v1) * 100}% ${c.u0 * 100}%)`;
    crop.append(graphic);
    if (graphic instanceof HTMLImageElement) {
      graphic.alt = underlay.source.fileName;
      graphic.draggable = false;
      graphic.src = imageUnderlaySrc(underlay);
    } else {
      await rasterPdfUnderlay({
        underlay,
        canvas: graphic,
        widthPx: Math.max(1, Math.round(underlay.placement.widthIn * PX_PER_IN)),
        heightPx: Math.max(1, Math.round(underlay.placement.heightIn * PX_PER_IN)),
        tone: "faded",
      });
    }
  }
}

export function bindSheetViews(input: {
  root: ParentNode;
  paper: HTMLElement;
  sheet: Sheet;
  liveViewId?: string | null;
  onMove: (viewId: string, xIn: number, yIn: number, size?: { widthIn: number; heightIn: number }) => void;
  onEnter: (viewId: string) => void;
  onZoom: (viewId: string, zoom: number) => void;
}): void {
  for (const frame of input.root.querySelectorAll<HTMLElement>("[data-sheet-view]")) {
    const viewId = frame.dataset.sheetView;
    const view = input.sheet.views.find((item) => item.id === viewId);
    if (!viewId || !view) {
      continue;
    }
    let moving = false;
    let moved = false;
    let lastDown = 0;
    let grabX = 0;
    let grabY = 0;
    let downX = 0;
    let downY = 0;
    let xIn = view.xIn;
    let yIn = view.yIn;
    let widthIn = Math.max(view.widthIn, MIN_VIEW_IN);
    let heightIn = Math.max(view.heightIn, MIN_VIEW_IN);
    // A corner or side grabber resizes (the shared kit, as on a placed schedule and the Note: box):
    // the far side holds still, Shift keeps the shape, Ctrl, Cmd or Alt holds the middle.
    let resize: { handle: HandleId; grab: { xIn: number; yIn: number }; start: { xIn: number; yIn: number; widthIn: number; heightIn: number } } | null = null;
    /**
     * The frame is a window on the plan: the plan holds still on the paper while the frame's
     * edges move over it (AutoCAD's viewport grips), so the picture inside slides back by as much
     * as the frame's corner moved.
     */
    const show = (): void => {
      frame.style.left = `${xIn * PX_PER_IN}px`;
      frame.style.top = `${yIn * PX_PER_IN}px`;
      frame.style.width = `${widthIn * PX_PER_IN}px`;
      frame.style.height = `${heightIn * PX_PER_IN}px`;
      const graphic = frame.querySelector<HTMLElement>(".sheet-view-crop .underlay-graphic");
      if (graphic) {
        if (graphic.dataset.homeLeft === undefined) {
          graphic.dataset.homeLeft = String(parseFloat(graphic.style.left) || 0);
          graphic.dataset.homeTop = String(parseFloat(graphic.style.top) || 0);
        }
        graphic.style.left = `${Number(graphic.dataset.homeLeft) - (xIn - view.xIn) * PX_PER_IN}px`;
        graphic.style.top = `${Number(graphic.dataset.homeTop) - (yIn - view.yIn) * PX_PER_IN}px`;
      }
      // The live size, where a placed schedule and the Note: box show theirs.
      showKitSize(frame, resize ? { widthIn, heightIn } : null);
    };
    // The whole View takes the press in Sheet mode (draw.css), as a placed schedule and the Notes box
    // do: its label alone was 28 by 4 px on screen at fit, too small to find (drag audit, 2026-11-09).
    // While he works inside the View only the label does, and the plan under it takes the rest.
    const handle = frame;
    handle.addEventListener("pointerdown", (event) => {
      if (!(event instanceof PointerEvent) || event.button !== 0 || isReadOnlyTab()) {
        return;
      }
      // Inside a live View the press is the plan's; only the label still moves the View.
      const onLabel = event.target instanceof Element && event.target.closest("[data-sheet-view-move]") !== null;
      if (!onLabel && (frame.classList.contains("is-live") || frame.closest("[data-focus]")?.getAttribute("data-focus") !== "sheet")) {
        return;
      }
      const grabber = event.target instanceof Element ? ((event.target.closest<HTMLElement>("[data-sheet-view-handle]")?.dataset.sheetViewHandle ?? null) as HandleId | null) : null;
      if (grabber) {
        const at = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
        const start = { xIn, yIn, widthIn, heightIn };
        const corner = cornerOf(grabber, start);
        // The grabber keeps the point it was pressed at, so the corner never jumps onto the pointer.
        resize = { handle: grabber, grab: { xIn: at.xIn - corner.xIn, yIn: at.yIn - corner.yIn }, start };
        moving = true;
        moved = false;
        downX = event.clientX;
        downY = event.clientY;
        frame.setPointerCapture(event.pointerId);
        window.addEventListener("keydown", onKey, true);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const now = performance.now();
      const secondClick = event.detail >= 2 || now - lastDown < 400;
      lastDown = now;
      if (secondClick) {
        event.preventDefault();
        event.stopPropagation();
        input.onEnter(viewId);
        return;
      }
      const origin = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
      moving = true;
      moved = false;
      downX = event.clientX;
      downY = event.clientY;
      grabX = origin.xIn - xIn;
      grabY = origin.yIn - yIn;
      frame.setPointerCapture(event.pointerId);
      window.addEventListener("keydown", onKey, true);
      event.preventDefault();
      event.stopPropagation();
    });
    handle.addEventListener("dblclick", (event) => {
      event.preventDefault();
      event.stopPropagation();
      input.onEnter(viewId);
    });
    if (input.liveViewId === viewId) {
      frame.classList.add("is-live");
      input.paper.addEventListener(
        "wheel",
        (event) => {
          const rect = frame.getBoundingClientRect();
          const inside =
            event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom;
          // The one wheel rule (wheel.ts): only a pinch or Ctrl/Cmd + wheel
          // zooms the View. A plain scroll pans the desk, as it does outside.
          const intent = wheelIntent(event, frame.clientHeight);
          // This zoom is an edit to the job, so the mouse wheel's own setting never does it by itself.
          if (!inside || intent.kind !== "zoom" || !(event.ctrlKey || event.metaKey)) {
            return;
          }
          event.preventDefault();
          event.stopPropagation();
          input.onZoom(viewId, view.zoom * intent.factor);
        },
        { passive: false, capture: true },
      );
    }
    frame.addEventListener("pointermove", (event) => {
      if (!moving) {
        return;
      }
      // A press whose release never came here (the page was painted under it) is over.
      if ((event.buttons & 1) === 0) {
        if (moved) putBack();
        else moving = false;
        return;
      }
      if (!moved && Math.hypot(event.clientX - downX, event.clientY - downY) < DRAG_START_PX) {
        return;
      }
      moved = true;
      const point = paperInchesFromClient(input.paper, input.sheet, event.clientX, event.clientY);
      const paper = input.sheet.template.paper;
      if (resize) {
        const pointer = { xIn: point.xIn - resize.grab.xIn, yIn: point.yIn - resize.grab.yIn };
        const anchor = resizeAnchorFor({ handle: resize.handle, box: resize.start, centered: event.ctrlKey || event.metaKey || event.altKey });
        const next = resizeAbout({ handle: resize.handle, box: resize.start, pointer, anchor, constrained: event.shiftKey });
        const box = holdFarSide(resize.handle, resize.start, next, paper, event.ctrlKey || event.metaKey || event.altKey, { widthIn: MIN_VIEW_IN, heightIn: MIN_VIEW_IN });
        xIn = box.xIn;
        yIn = box.yIn;
        widthIn = box.widthIn;
        heightIn = box.heightIn;
        show();
        return;
      }
      xIn = Math.min(Math.max(point.xIn - grabX, 0), paper.widthIn - widthIn);
      yIn = Math.min(Math.max(point.yIn - grabY, 0), paper.heightIn - heightIn);
      show();
    });
    // Esc, or a drag the browser takes away, puts the View back where it was
    // (interaction-rules section 7). A cancelled drag used to be written.
    const putBack = (): void => {
      moving = false;
      resize = null;
      xIn = view.xIn;
      yIn = view.yIn;
      widthIn = Math.max(view.widthIn, MIN_VIEW_IN);
      heightIn = Math.max(view.heightIn, MIN_VIEW_IN);
      show();
      window.removeEventListener("keydown", onKey, true);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || !moving) return;
      event.preventDefault();
      event.stopPropagation();
      putBack();
    };
    const finish = (event: PointerEvent): void => {
      if (frame.hasPointerCapture(event.pointerId)) {
        frame.releasePointerCapture(event.pointerId);
      }
      if (!moving) {
        return;
      }
      moving = false;
      window.removeEventListener("keydown", onKey, true);
      if (!moved) {
        resize = null;
        return;
      }
      if (event.type === "pointercancel") {
        putBack();
        return;
      }
      const resized = resize !== null;
      resize = null;
      showKitSize(frame, null);
      input.onMove(viewId, xIn, yIn, resized ? { widthIn, heightIn } : undefined);
    };
    frame.addEventListener("pointerup", finish);
    frame.addEventListener("pointercancel", finish);
  }
}
