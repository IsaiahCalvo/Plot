import { chromeState, type LeftPane } from "./chrome-state.ts";
import { icon, type IconName } from "./icons.ts";
import { keyText, type ShortcutId } from "./keymap.ts";
import { tipAttrs } from "./tooltip.ts";

/**
 * The left rail's buttons (owner 2026-12-30, KAL-1070: "Everything in the left rail, is that all truly
 * necessary?"). Ten panels stood there as ten buttons. Panels that are two sides of one job share a button now,
 * and the open panel's head has a tab for each: Blocks and Typicals are both picked and placed, as Home's Templates page
 * has them together; Links only checks the cables Closets lands; Keynotes and Annotations are both the
 * words and marks on a Page. Nothing is gone: each panel keeps its key and its name in Search.
 *
 * A button opens the panel he last used in it, and reads pressed while any of its panels is open.
 */

type Seat = { readonly pane: LeftPane; readonly label: string; readonly key: ShortcutId };
type RailButton = { readonly label: string; readonly glyph: IconName; readonly seats: readonly Seat[] };

export const RAIL_BUTTONS: readonly RailButton[] = [
  { label: "Pages", glyph: "pages", seats: [{ pane: "sheets", label: "Pages", key: "pane-1" }] },
  { label: "Search text", glyph: "search", seats: [{ pane: "search", label: "Search text", key: "find" }] },
  { label: "Layers", glyph: "layers", seats: [{ pane: "layers", label: "Layers", key: "pane-2" }] },
  { label: "Blocks and Typicals", glyph: "block", seats: [{ pane: "stencil", label: "Blocks", key: "pane-3" }, { pane: "typicals", label: "Typicals", key: "pane-5" }] },
  { label: "Schedules", glyph: "table", seats: [{ pane: "schedules", label: "Schedules", key: "pane-4" }] },
  { label: "Closets and Links", glyph: "network", seats: [{ pane: "closets", label: "Closets", key: "pane-6" }, { pane: "links", label: "Links", key: "pane-7" }] },
  { label: "Keynotes and Annotations", glyph: "notes", seats: [{ pane: "notes", label: "Keynotes", key: "pane-8" }, { pane: "markups", label: "Annotations", key: "pane-9" }] },
];

/** The seat each button opens: the open panel, else the one last open in it. */
const lastSeat = new Map<RailButton, Seat>();

function seatOf(button: RailButton): Seat {
  const open = button.seats.find((seat) => seat.pane === chromeState().leftPanel);
  if (open) lastSeat.set(button, open);
  return open ?? lastSeat.get(button) ?? button.seats[0]!;
}

/** For tests: every button opens its first panel again. */
export function resetRailSeats(): void {
  lastSeat.clear();
}

export function railButtonsHtml(): string {
  return RAIL_BUTTONS.map((button, at) => {
    const seat = seatOf(button);
    return `<button type="button" class="rail-btn" data-rail-seat="${at}" data-left-panel="${seat.pane}" aria-pressed="${chromeState().leftPanel === seat.pane}" ${tipAttrs(button.label, keyText(seat.key), "right")}>${icon(button.glyph, 18)}</button>`;
  }).join("");
}

/** The panel changed in place: each shared button now stands for the panel it shows, with that one's key. */
export function syncRailSeats(frame: ParentNode): void {
  frame.querySelectorAll<HTMLElement>("[data-rail-seat]").forEach((el) => {
    const button = RAIL_BUTTONS[Number(el.dataset.railSeat)];
    if (!button) return;
    const seat = seatOf(button);
    el.dataset.leftPanel = seat.pane;
    el.dataset.tipKey = keyText(seat.key);
  });
}

/** The tabs in a shared panel's head, "" for a panel alone. `own` is the Blocks panel's Blocks and Libraries (library-panel.ts). */
export function paneTabsHtml(pane: LeftPane, own = ""): string {
  const seats = RAIL_BUTTONS.find((button) => button.seats.some((seat) => seat.pane === pane))?.seats ?? [];
  if (seats.length < 2) return "";
  const tab = (seat: Seat): string =>
    `<button type="button" class="stencil-tab" data-pane-tab data-left-panel="${seat.pane}" aria-pressed="${seat.pane === pane}">${seat.label}</button>`;
  // Typicals names Libraries too, so the three stand in one place whichever is open.
  const libraries = `<button type="button" class="stencil-tab" data-pane-tab="libraries" data-left-panel="stencil" aria-pressed="false">Libraries</button>`;
  return `<div class="stencil-tabs">${seats.map((seat) => (seat.pane === "stencil" ? own || `${tab(seat)}${libraries}` : tab(seat))).join("")}</div>`;
}
