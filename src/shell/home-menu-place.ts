/**
 * Where a Home ⋯ menu sits on the window (Survey's menuAtButton,
 * DocumentsLedger.jsx): under its button with the right edges in line and
 * 4px between, or over it when it would run past the window's foot; at a
 * right-click, 2px from the pointer. Never closer than 8px to an edge.
 *
 * When the menu fits neither under nor over its button (a phone 320 or 360
 * wide, the row menu's eleven rows: Plot #967), it takes the side with more
 * room and scrolls inside that room, so every item can still be reached.
 * Survey's menus fit on those phones; this keeps Plot's longer one usable.
 */

export const MENU_MARGIN = 8;
/** Below this much room on the bigger side, the menu takes the whole window height instead. */
export const MENU_MIN_ROOM = 120;

export type MenuAnchor =
  | { readonly kind: "button"; readonly top: number; readonly bottom: number; readonly right: number }
  | { readonly kind: "point"; readonly x: number; readonly y: number };

export type MenuPlace = {
  readonly left: number;
  readonly top: number;
  /** True when it opens over its anchor (it slides in from below). */
  readonly up: boolean;
  /** The menu's height cap when it scrolls, or null when it shows whole. */
  readonly maxHeight: number | null;
};

export function homeMenuPlace(anchor: MenuAnchor, menu: { width: number; height: number }, window: { width: number; height: number }): MenuPlace {
  const gap = anchor.kind === "button" ? 4 : 2;
  const over = anchor.kind === "button" ? anchor.top : anchor.y;
  const under = anchor.kind === "button" ? anchor.bottom : anchor.y;
  const rawLeft = anchor.kind === "button" ? anchor.right - menu.width : anchor.x + gap;
  const left = Math.round(Math.max(MENU_MARGIN, Math.min(rawLeft, window.width - menu.width - MENU_MARGIN)));
  const below = under + gap;
  const roomBelow = window.height - MENU_MARGIN - below;
  const roomAbove = over - gap - MENU_MARGIN;
  if (menu.height <= roomBelow) return { left, top: Math.round(below), up: false, maxHeight: null };
  if (menu.height <= roomAbove) return { left, top: Math.round(over - gap - menu.height), up: true, maxHeight: null };
  const whole = window.height - 2 * MENU_MARGIN;
  // Too little room on either side: the menu covers its anchor, the window's height, and scrolls.
  if (Math.max(roomBelow, roomAbove) < Math.min(menu.height, MENU_MIN_ROOM)) {
    const height = Math.min(menu.height, whole);
    return { left, top: MENU_MARGIN, up: false, maxHeight: height < menu.height ? Math.floor(height) : null };
  }
  if (roomBelow >= roomAbove) return { left, top: Math.round(below), up: false, maxHeight: Math.floor(roomBelow) };
  return { left, top: MENU_MARGIN, up: true, maxHeight: Math.floor(roomAbove) };
}
