import { closetSpotSize, closetSpotText } from "../document/closet-spot.ts";
import type { Closet } from "../document/links/types.ts";
import type { Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { icon } from "../shell/icons.ts";
import { viewportInchesFromClient } from "./desk.ts";

/**
 * Place on plan sets the closet's tag down the way AutoCAD's INSERT sets down a
 * block: the tag rides the cursor over the plan, and the next click places it
 * there, centered on the click (Autodesk, INSERT: "Specify insertion point").
 * It used to land in the middle of the plan with a toast saying to drag it into
 * the room (full job walk, 2026-10-21). Esc, or a press off the plan, leaves
 * without placing, as Esc cancels a command in AutoCAD.
 *
 * While armed, the dock shows the step in words, as AutoCAD's command line shows
 * "Specify insertion point" before the cursor reaches the drawing: the tag only
 * rides the cursor over the plan, so with the pointer on the Closets pane a
 * first-time user saw nothing say what to do next (first-use walk, 2026-11-03).
 */

type Insert = {
  readonly closet: Pick<Closet, "name" | "room">;
  readonly sheet: Sheet;
  readonly sizePt: number;
  /** Place the tag with its top left at `at`, in Viewport inches. */
  readonly place: (at: { xIn: number; yIn: number }) => void;
};

let disarm: (() => void) | null = null;

/** The open plan's Viewport, and the desk zoom it is drawn at. */
function liveViewport(sheetId: string): { el: HTMLElement; zoom: number } | null {
  const desk = document.querySelector<HTMLElement>(`[data-desk][data-sheet-id="${CSS.escape(sheetId)}"]`);
  const el = desk?.querySelector<HTMLElement>("[data-viewport]") ?? null;
  if (!el || !(el.offsetWidth > 0)) return null;
  return { el, zoom: el.getBoundingClientRect().width / el.offsetWidth };
}

export function closetInsertArmed(): boolean {
  return disarm !== null;
}

/** False when the open Sheet has no plan to place on; the caller then drops it in the middle. */
export function armClosetInsert(insert: Insert): boolean {
  disarm?.();
  if (!liveViewport(insert.sheet.id)) return false;
  const size = closetSpotSize(insert.closet, insert.sizePt);
  const box = viewportBoxInches(insert.sheet);
  const ghost = document.createElement("div");
  ghost.className = "closet-insert-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = closetSpotText(insert.closet);
  ghost.hidden = true;
  document.body.append(ghost);
  const esc = (v: string): string => v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const bar = document.createElement("div");
  bar.className = "command-stack closet-insert-stack";
  bar.innerHTML = `<div class="command-bar" role="status" aria-live="polite">
      <span class="command-mark" aria-hidden="true">${icon("crosshair")}</span>
      <span class="command-prompt">Click in the room to set <b>${esc(closetSpotText(insert.closet))}</b> down · Esc cancels</span>
      <button type="button" class="p-btn is-ghost" data-closet-insert-cancel>Cancel</button>
    </div>`;
  let frame = 0;
  // A repaint of the frame rebuilds the dock slot, so the bar goes back in (as layer-match.ts does).
  const keep = (): void => {
    const slot = document.querySelector<HTMLElement>("[data-dock-slot]");
    if (slot && bar.parentElement !== slot) slot.append(bar);
    frame = requestAnimationFrame(keep);
  };

  const inPlan = (event: PointerEvent): { el: HTMLElement; zoom: number } | null => {
    const live = liveViewport(insert.sheet.id);
    if (!live || !(event.target instanceof Element) || !live.el.contains(event.target)) return null;
    return live;
  };
  const move = (event: PointerEvent): void => {
    const live = inPlan(event);
    ghost.hidden = !live;
    if (!live) return;
    // The tag's size on screen: how many px one Viewport inch spans here.
    const a = viewportInchesFromClient(live.el, live.zoom, event.clientX, event.clientY);
    const b = viewportInchesFromClient(live.el, live.zoom, event.clientX + 100, event.clientY);
    const px = 100 / Math.max(Math.abs(b.xIn - a.xIn), 1e-6);
    const w = size.widthIn * px;
    const h = size.heightIn * px;
    ghost.style.cssText = `left:${event.clientX - w / 2}px;top:${event.clientY - h / 2}px;width:${w}px;height:${h}px;font-size:${h * 0.62}px`;
  };
  const swallow = (event: Event): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  const down = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const live = inPlan(event);
    end();
    if (!live) return;
    swallow(event);
    // The press is the insertion point: its release and click must not pick what lies under it.
    window.addEventListener("pointerup", swallow, { capture: true, once: true });
    window.addEventListener("click", swallow, { capture: true, once: true });
    const center = viewportInchesFromClient(live.el, live.zoom, event.clientX, event.clientY, box);
    insert.place({ xIn: center.xIn - size.widthIn / 2, yIn: center.yIn - size.heightIn / 2 });
  };
  const key = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    swallow(event);
    end();
  };
  const end = (): void => {
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerdown", down, true);
    window.removeEventListener("keydown", key, true);
    document.documentElement.classList.remove("is-closet-inserting");
    ghost.remove();
    cancelAnimationFrame(frame);
    bar.remove();
    disarm = null;
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("keydown", key, true);
  document.documentElement.classList.add("is-closet-inserting");
  keep();
  disarm = end;
  return true;
}
