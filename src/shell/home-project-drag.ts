import { GLIDE, GLIDE_MS, clearGlide, landingStart, openGap, readyGlide, translate, type Slot } from "./drag-glide.ts";
import { addRowDragKind } from "./legend-row-drag.ts";

/**
 * The Projects list's grips, moving as Survey's (reorder/SortableRearrangeList.jsx,
 * KAL-988). With a mouse the row lifts, follows up and down only, and the
 * others slide apart to open its gap (legend-row-drag.ts, the drag every Plot
 * list uses). From the keyboard Space or Enter lifts the row, the arrows carry
 * it, Space or Enter drops it, and Escape or leaving the grip puts it back.
 */
const GRIP = "[data-home-project-grip]";
const ROW = "[data-home-project-row]";

type Held = { grip: HTMLElement; row: HTMLElement; rows: HTMLElement[]; slots: Slot[]; from: number; to: number; room: number };
let held: Held | null = null;
let bound = false;

const idOf = (row: HTMLElement): string => row.dataset.homeProjectRow ?? "";

/** The ids in their new order once the row at `from` stands at `to`. */
export function movedIds(ids: readonly string[], from: number, to: number): string[] {
  const next = [...ids];
  const [id] = next.splice(from, 1);
  if (id !== undefined) next.splice(to, 0, id);
  return next;
}

export function bindHomeProjectDrag(reorder: (ids: string[], moved: string, fromKeys: boolean) => void): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  const step = (rows: readonly HTMLElement[], from: number, to: number, fromKeys = false): void => {
    const ids = rows.map(idOf);
    reorder(movedIds(ids, from, to), ids[from] ?? "", fromKeys);
  };
  addRowDragKind({ grip: GRIP, row: ROW, key: idOf, canEdit: () => true, move: (rows, from, to) => step(rows, from, to) });

  const settle = (drop: boolean): void => {
    const now = held;
    if (!now) return;
    held = null;
    now.grip.removeAttribute("aria-pressed");
    const keep = drop && now.to !== now.from;
    if (!keep) openGap(now.rows, now.from, now.from, now.room, "y");
    now.row.style.transform = keep ? now.row.style.transform : "";
    window.setTimeout(() => {
      clearGlide(now.rows);
      now.row.classList.remove("is-lifted");
      if (keep) step(now.rows, now.from, now.to, true);
    }, GLIDE_MS);
  };

  document.addEventListener("keydown", (event) => {
    const grip = event.target instanceof Element ? event.target.closest<HTMLElement>(GRIP) : null;
    if (!grip) return;
    const presses = event.key === " " || event.key === "Enter";
    if (!held) {
      if (!presses) return;
      event.preventDefault();
      const row = grip.closest<HTMLElement>(ROW);
      const rows = row?.parentElement ? [...row.parentElement.querySelectorAll<HTMLElement>(`:scope > ${ROW}`)] : [];
      if (!row || rows.length < 2) return;
      const slots = rows.map((each) => { const box = each.getBoundingClientRect(); return { start: box.top, size: box.height }; });
      const from = rows.indexOf(row);
      held = { grip, row, rows, slots, from, to: from, room: slots[from]!.size };
      readyGlide(rows, null);
      row.style.transition = GLIDE;
      row.classList.add("is-lifted");
      grip.setAttribute("aria-pressed", "true");
      return;
    }
    if (presses || event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      settle(presses);
    } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
      event.preventDefault();
      const to = held.to + (event.key === "ArrowUp" ? -1 : 1);
      if (to < 0 || to >= held.rows.length) return;
      held.to = to;
      openGap(held.rows, held.from, to, held.room, "y");
      held.row.style.transform = translate("y", landingStart(held.slots, held.from, to) - held.slots[held.from]!.start);
      held.row.scrollIntoView({ block: "nearest" });
    }
  });
  document.addEventListener("focusout", (event) => { if (held && event.target === held.grip) settle(false); });
}
