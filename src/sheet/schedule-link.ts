import type { GridColumnKey, GridView } from "./schedule-grid-map.ts";
import type { GridKeyTarget } from "./schedule-grid-keys.ts";
import { bindingText, keyText } from "../shell/keymap.ts";

/**
 * A Schedule row and its Device, linked both ways (workflow audit 3), the way
 * Bluebeam's Markups List and the plan follow each other: a picked row shows
 * its Device on the plan, a picked Device washes its row. This file holds the
 * parts that are not the grid engine: which cells repeat, the row menu, and
 * bringing a Device into the part of the desk nothing covers.
 */

export { networkCellProblem } from "../document/issue-network.ts";
import { networkCellProblem } from "../document/issue-network.ts";

/**
 * Network cells that cannot be right: an IP with an octet over 255, a mask
 * or MAC with the wrong shape (round 7 review: 10.20.1.300 printed on the
 * installer's sheet unmarked). Marked the way a repeated IP is.
 */
export function invalidCells(keys: readonly GridColumnKey[], cells: readonly (readonly string[])[]): [number, number, string][] {
  const out: [number, number, string][] = [];
  cells.forEach((row, y) => {
    keys.forEach((key, x) => {
      const problem = networkCellProblem(key, row[x] ?? "");
      if (problem) out.push([y, x, problem]);
    });
  });
  return out;
}

/** Cells whose IP, or switch and port together, another row already uses. */
export function duplicateCells(keys: readonly GridColumnKey[], cells: readonly (readonly string[])[]): [number, number][] {
  const out: [number, number][] = [];
  const ip = keys.indexOf("ip");
  const sw = keys.indexOf("switch");
  const port = keys.indexOf("switchPort");
  const mark = (value: (row: readonly string[]) => string, x: number): void => {
    const seen = new Map<string, number[]>();
    cells.forEach((row, y) => {
      const key = value(row);
      if (key) seen.set(key, [...(seen.get(key) ?? []), y]);
    });
    for (const rows of seen.values()) {
      if (rows.length > 1) rows.forEach((y) => out.push([y, x]));
    }
  };
  if (ip >= 0) mark((row) => (row[ip] ?? "").trim(), ip);
  if (sw >= 0 && port >= 0) mark((row) => ((row[sw] ?? "").trim() && (row[port] ?? "").trim() ? `${row[sw]!.trim()}\u0000${row[port]!.trim()}` : ""), port);
  return out;
}

type MenuItem = { title: string; onclick?: () => void; shortcut?: string; type?: "line" | "divisor" | "default"; disabled?: boolean };

/** The row menu: Show on plan first, then the clipboard verbs. Replaces the engine's stock menu. */
export function scheduleContextItems(input: {
  deviceId: string | null;
  target: GridKeyTarget;
  onShow: (deviceId: string) => void;
  onDelete?: (deviceId: string) => void;
}): MenuItem[] {
  const { target } = input;
  const items: MenuItem[] = [];
  if (input.deviceId) {
    const id = input.deviceId;
    items.push({ title: "Show on plan", shortcut: keyText("zoom-selection"), onclick: () => input.onShow(id) });
    // A row is a Device: deleting the row deletes the Device, on the plan too.
    if (input.onDelete) items.push({ title: "Delete Device…", onclick: () => input.onDelete?.(id) });
    items.push({ type: "line", title: "" });
  }
  items.push(
    {
      // Excel's cell menu starts with Cut: the words go to the clipboard and the cells empty, one undo step.
      title: "Cut",
      shortcut: keyText("cut"),
      onclick: () => {
        const text = target.copyText();
        if (text === null) return;
        void navigator.clipboard?.writeText(text).catch(() => undefined);
        target.clear();
      },
    },
    {
      title: "Copy",
      shortcut: keyText("copy"),
      onclick: () => {
        const text = target.copyText();
        if (text !== null) void navigator.clipboard?.writeText(text).catch(() => undefined);
      },
    },
    {
      title: "Paste",
      shortcut: keyText("paste"),
      onclick: () => {
        void navigator.clipboard?.readText().then((text) => target.paste(text)).catch(() => undefined);
      },
    },
    { title: "Clear", shortcut: keyText("delete"), onclick: () => target.clear() },
  );
  // Excel's "Pick From Drop-down List": the column's own entries, or its list (Alt+Down).
  if (target.openList) {
    const pick = target.openList;
    items.push({ type: "line", title: "" }, { title: "Pick from list", shortcut: keyText("pick-list"), onclick: () => void pick() });
  }
  return items;
}

let jumpInstalled = false;

/**
 * The Selection panel's "Edit in Patching Schedule". Delegated on the page,
 * because the panel is repainted on its own without a full bind.
 */
export function installPatchingJump(open: () => void): void {
  if (jumpInstalled) return;
  jumpInstalled = true;
  document.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-jump-patching]")) {
      open();
    }
  });
}

/** What of the desk is not under a floating card, the dock or a phone sheet. */
function freeBox(desk: HTMLElement): { left: number; top: number; right: number; bottom: number } {
  const box = desk.getBoundingClientRect();
  let top = box.top;
  let bottom = box.bottom - (document.querySelector(".desk-stack.is-phone") ? 0 : 84);
  const card = document.querySelector(".schedule-card")?.getBoundingClientRect();
  if (card && card.height > 0 && card.bottom < box.bottom - 120) {
    top = Math.max(top, card.bottom + 8);
  }
  const sheet = document.querySelector("[data-device-card]")?.getBoundingClientRect();
  if (sheet && sheet.height > 0) {
    bottom = Math.min(bottom, sheet.top - 8);
  }
  return { left: box.left, top, right: box.right, bottom: Math.max(top + 40, bottom) };
}

/**
 * Bring a Device into view by scrolling the desk, never zooming: it lands in
 * the middle of what he can see, below the Schedule card, and pulses once so
 * the eye finds it. A Device already in the clear stays put and still pulses.
 * Takes the Device's id or its Ref (`device:<id>`, slice 3).
 */
export function revealDevice(deviceOrRef: string): boolean {
  const deviceId = deviceOrRef.startsWith("device:") ? deviceOrRef.slice("device:".length) : deviceOrRef;
  return revealShown(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
}

/**
 * The same for anything a page draws: the first element on the desk that
 * matches (a riser group, a wall box, a panel row Show on outlined), brought
 * into the clear and pulsed once.
 */
export function revealShown(selector: string, behavior: ScrollBehavior = "auto"): boolean {
  const desk = document.querySelector<HTMLElement>("[data-desk]");
  const mark = selector ? desk?.querySelector<SVGGraphicsElement | HTMLElement>(selector) : null;
  if (!desk || !mark) {
    return false;
  }
  const at = mark.getBoundingClientRect();
  const free = freeBox(desk);
  const cx = (at.left + at.right) / 2;
  const cy = (at.top + at.bottom) / 2;
  const pad = 32;
  const inside = cx > free.left + pad && cx < free.right - pad && cy > free.top + pad && cy < free.bottom - pad;
  if (!inside) {
    desk.scrollBy({ left: cx - (free.left + free.right) / 2, top: cy - (free.top + free.bottom) / 2, behavior });
  }
  mark.classList.remove("is-found");
  void (mark as HTMLElement).getBoundingClientRect();
  mark.classList.add("is-found");
  window.setTimeout(() => mark.classList.remove("is-found"), 1400);
  return true;
}

/** The rows in the order a header sort asks for; the Device ids follow their cells. */
/**
 * The rows in the order the grid already shows them. Excel sorts once, on the
 * command: typing a new value into a sorted column leaves its row where it is
 * until the next sort, so a row never jumps away from the cell just typed in.
 * `fresh` is the order a sort (or the plain list) gives now: a row the grid
 * has not shown yet (a Device just placed) goes in after the row it follows
 * there, and a row that is gone drops out.
 */
export function keptRows(fresh: { readonly ids: readonly string[]; readonly cells: readonly (readonly string[])[] }, shown: readonly string[]): { ids: string[]; cells: string[][] } {
  const cellsOf = new Map<string, string[]>(fresh.ids.map((id, index) => [id, [...(fresh.cells[index] ?? [])]]));
  const ids = shown.filter((id) => cellsOf.has(id));
  const placed = new Set(ids);
  fresh.ids.forEach((id, index) => {
    if (placed.has(id)) return;
    const before = index > 0 ? fresh.ids[index - 1]! : null;
    const at = before === null ? 0 : ids.indexOf(before) + 1;
    ids.splice(at, 0, id);
    placed.add(id);
  });
  return { ids, cells: ids.map((id) => cellsOf.get(id)!) };
}

export function orderedRows(
  view: Pick<GridView, "ids" | "cells">,
  sort: { readonly col: number; readonly dir: 0 | 1 } | readonly { readonly col: number; readonly dir: 0 | 1 }[] | null,
): { ids: string[]; cells: string[][] } {
  const rows = view.ids.map((id, index) => ({ id, cells: [...(view.cells[index] ?? [])] }));
  // Excel's Sort box sorts by its first level, then by the next where the first ties ("Then by").
  const levels = sort === null ? [] : "col" in sort ? [sort] : sort;
  if (levels.length > 0) {
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
    rows.sort((a, b) => {
      for (const level of levels) {
        const left = (a.cells[level.col] ?? "").trim();
        const right = (b.cells[level.col] ?? "").trim();
        // Blanks go last either way, as Excel's sort puts them (round 7 review).
        const order = !left || !right ? (left ? -1 : right ? 1 : 0) : level.dir === 0 ? collator.compare(left, right) : -collator.compare(left, right);
        if (order !== 0) return order;
      }
      return 0;
    });
  }
  return { ids: rows.map((row) => row.id), cells: rows.map((row) => row.cells) };
}
