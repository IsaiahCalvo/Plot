import { closetSpotSize, closetSpotText } from "../document/closet-spot.ts";
import type { Closet } from "../document/links/types.ts";
import type { Sheet } from "../document/model.ts";
import { viewportBoxInches } from "../document/sheet.ts";
import { viewportInchesFromClient } from "./desk.ts";
import { armed } from "../shell/armed.ts";

/**
 * Show on plan sets the closet's tag down the way AutoCAD's INSERT sets down a
 * block: the tag rides the cursor over the plan, and the next click places it
 * there, centered on the click (Autodesk, INSERT: "Specify insertion point").
 * It used to land in the middle of the plan with a toast saying to drag it into
 * the room (full job walk, 2026-10-21). Esc, or a press off the plan, leaves
 * without placing, as Esc cancels a command in AutoCAD.
 */

type Insert = {
  readonly closet: Pick<Closet, "name" | "room">;
  readonly sheet: Sheet;
  readonly sizePt: number;
  /** Place the tag with its top left at `at`, in Viewport inches. */
  readonly place: (at: { xIn: number; yIn: number }) => void;
  /** The tag's words, when not the closet's own: a riser tag (Mt Vernon gap 8). */
  readonly text?: string;
  /** What the next click does, in the hint: "Click in its room" unless said. */
  readonly how?: string;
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
armed.closetTag = closetInsertArmed;

/** False when the open Sheet has no plan to place on; the caller then drops it in the middle. */
export function armClosetInsert(insert: Insert): boolean {
  disarm?.();
  if (!liveViewport(insert.sheet.id)) return false;
  const words = insert.text ?? closetSpotText(insert.closet);
  const size = closetSpotSize(insert.closet, insert.sizePt, words);
  const box = viewportBoxInches(insert.sheet);
  const ghost = document.createElement("div");
  ghost.className = "closet-insert-ghost";
  ghost.setAttribute("aria-hidden", "true");
  ghost.textContent = words;
  ghost.hidden = true;
  document.body.append(ghost);
  // Say what the next click does, before the pointer reaches the plan (week-two walk, 2026-11-09:
  // the button seemed to do nothing). The frame pick's card, on the plan's top edge.
  const hint = document.createElement("div");
  hint.dataset.closetInsertHint = "";
  hint.className = "frame-pick-hint";
  hint.setAttribute("role", "status");
  const lead = document.createElement("span");
  lead.className = "sel-bar-lead";
  lead.textContent = "Placing";
  const how = document.createElement("span");
  how.className = "frame-pick-how";
  how.textContent = `${insert.how ?? "Click in its room"}, or press Enter. Esc or a right-click cancels`;
  hint.append(lead, ` ${words} `, how);
  const planBox = liveViewport(insert.sheet.id)!.el.getBoundingClientRect();
  hint.style.left = `${Math.round(planBox.left + planBox.width / 2)}px`;
  hint.style.top = `${Math.round(Math.max(8, planBox.top + 12))}px`;
  document.body.append(hint);

  const inPlan = (event: PointerEvent): { el: HTMLElement; zoom: number } | null => {
    const live = liveViewport(insert.sheet.id);
    if (!live || !(event.target instanceof Element) || !live.el.contains(event.target)) return null;
    return live;
  };
  // Where the pointer last was over the plan: Enter sets the tag down there.
  let over: { x: number; y: number } | null = null;
  const move = (event: PointerEvent): void => {
    const live = inPlan(event);
    ghost.hidden = !live;
    over = live ? { x: event.clientX, y: event.clientY } : null;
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
    // Enter sets the tag down with no mouse, as it drops an armed Stencil Block: under the pointer when it
    // is over the plan, else in the middle of the plan on screen. Arrows then nudge it into its room.
    // It did nothing, so the keys alone could not show a closet on the plan (keys-only walk, fault 40).
    if (event.key === "Enter" && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target && target.matches("input, textarea, select, button, a, [contenteditable]")) return;
      const live = liveViewport(insert.sheet.id);
      if (!live) return;
      swallow(event);
      const plan = live.el.getBoundingClientRect();
      const desk = (live.el.closest<HTMLElement>("[data-desk]") ?? live.el).getBoundingClientRect();
      const mid = {
        x: (Math.max(plan.left, desk.left) + Math.min(plan.right, desk.right)) / 2,
        y: (Math.max(plan.top, desk.top) + Math.min(plan.bottom, desk.bottom)) / 2,
      };
      const at = over ?? mid;
      end();
      const center = viewportInchesFromClient(live.el, live.zoom, at.x, at.y, box);
      insert.place({ xIn: center.xIn - size.widthIn / 2, yIn: center.yIn - size.heightIn / 2 });
      return;
    }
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
    hint.remove();
    disarm = null;
  };
  window.addEventListener("pointermove", move, true);
  window.addEventListener("pointerdown", down, true);
  window.addEventListener("keydown", key, true);
  document.documentElement.classList.add("is-closet-inserting");
  disarm = end;
  return true;
}
