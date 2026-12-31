import { isReadOnlyTab, readOnlyWhy } from "../shell/read-only.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { tipAttrs } from "../shell/tooltip.ts";

export type ItemRow = { kind: "item"; id: string; label: string; key?: string; icon?: IconName; off?: boolean; why?: string; run: () => void };

export type SubRow = { kind: "sub"; id: string; label: string; rows: Row[]; off?: boolean; why?: string };

/** One row of the canvas menu (context-menu.ts): an item, a submenu, a rule, the page's name, or Survey's row of icons. */
export type Row =
  | ItemRow
  | SubRow
  | { kind: "icons"; rows: ItemRow[] }
  | { kind: "head"; label: string }
  | { kind: "rule" };

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/** The row with this id, in the menu, its icon row or its submenus. */
export function findRow(list: readonly Row[], id: string): ItemRow | SubRow | undefined {
  for (const row of list) {
    if (row.kind === "rule" || row.kind === "head") continue;
    if (row.kind === "icons") {
      const inner = row.rows.find((one) => one.id === id);
      if (inner) return inner;
      continue;
    }
    if (row.id === id) return row;
    if (row.kind === "sub") {
      const inner = findRow(row.rows, id);
      if (inner) return inner;
    }
  }
  return undefined;
}

/**
 * Each row's glyph, as Survey's right-click menu draws one before its words
 * (KAL-792). No two rows of one menu share a glyph (KAL-1001). A row with none
 * keeps the glyph's room, so the words line up.
 */
const ROW_ICONS: Readonly<Record<string, IconName>> = {
  copy: "copy", cut: "cut", paste: "paste", "paste-in-place": "pasteInPlace", "paste-at": "pasteAt",
  duplicate: "duplicate", "hand-duplicate": "duplicate", delete: "trash", "delete-point": "removePoint", "add-point": "plus", "remove-arrow": "removeArrow", "add-arrow": "arrow",
  "make-arc": "bendArc", "make-straight": "line",
  "copy-format": "copyFormat", "paste-format": "pasteFormat", "save-block": "blockPlus", "apply-pages": "pages", flip: "flipH", "flip-h": "flipH", "flip-v": "flipV",
  "edit-subject": "editSubject", "edit-note": "note", "mark-lock": "lock",
  "select-all": "select", "same-kind": "selectLike", "same-layer": "layerOne", "quick-select": "search", "edit-text": "text", info: "info",
  move: "move", rotate: "rotate", array: "array", polar: "polar", patharray: "pathArray", align: "alignLeft",
  group: "group", ungroup: "ungroup", front: "bringFront", forward: "oneUp", backward: "oneDown", back: "sendBack", "hatches-back": "hatchesBack", "words-front": "wordsFront", straighten: "line",
  // Rows that open a submenu. Arrange wears the two boxes, as in Survey (KAL-1018).
  similar: "selectLike", transform: "move", arrange: "bringFront", layer: "layersPair", layers: "layersPair", "show-hide": "eye", plan: "map", block: "block", "move-layer": "moveLayer", "move-sheet": "sheet", "text-case": "textCase", "riser-send": "route",
  hide: "eyeoff", lock: "lock", isolate: "layerOne", "view-hide": "viewEyeOff", "match-layer": "pipette",
  "show-all": "eye", "unlock-all": "unlock", unisolate: "layerOne",
  "object-only": "showOnly", "object-hide": "eyeoff", "object-show-all": "eye",
  "zoom-selection": "zoomSelection", "copy-picture": "copyPicture", "resize-ratio": "scale", "resize-block": "scale",
  "set-scale": "pageScale", "page-duplicate": "duplicatePage", "page-rename": "renamePage", "unlock-marks": "unlock",
  "move-plan": "movePlan", "plan-lock": "lock", "turn-plan-right": "rotate", "turn-plan-left": "turnLeft", "crop-plan": "crop", "remove-crop": "uncrop",
  "trim-margins": "trimMargins", "text-count": "renumber", overkill: "removeCopies", wipeout: "wipeout",
  "place-another": "placeMore", "change-block": "block", renumber: "renumber", "tag-back": "undo",
  "cover-picture": "image", "cover-picture-off": "trash",
};

const LOCKS = new Set(["lock", "plan-lock", "mark-lock"]);

/** The glyph a row draws; undefined when it has none. */
export function rowIcon(row: Row): IconName | undefined {
  if (row.kind === "rule" || row.kind === "head" || row.kind === "icons") return undefined;
  if (row.kind === "item" && row.icon) return row.icon;
  // The lock rows say Unlock once locked, and draw the open lock.
  if (LOCKS.has(row.id) && row.label.startsWith("Unlock")) return "unlock";
  return ROW_ICONS[row.id];
}

/** Rows that only look, copy or pick: they stay on in a job this tab only reads. */
const LOOKS = new Set([
  "copy", "copy-format", "copy-picture", "info", "select-all", "same-kind", "same-layer", "quick-select", "zoom-selection",
  "object-only", "object-hide", "object-show-all", "box-show", "box-settings", "riser-show", "riser-closet", "detail-open",
  "detail-devices", "hand-copy", "row-open", "row-show", "row-copy", "page-go",
]);

/** The menu as this tab may use it. Read-only: each row that would change the job is off and says why, and a submenu with nothing left in it is off too. */
export function rowsAllowed(rows: readonly Row[], why: string | null = isReadOnlyTab() ? readOnlyWhy() : null): Row[] {
  if (why === null) return [...rows];
  const one = (row: ItemRow): ItemRow => (LOOKS.has(row.id) || row.off ? row : { ...row, off: true, why });
  return rows.map((row): Row => {
    if (row.kind === "item") return one(row);
    if (row.kind === "icons") return { ...row, rows: row.rows.map(one) };
    if (row.kind !== "sub" || row.off) return row;
    const inner = rowsAllowed(row.rows, why);
    return inner.some((each) => (each.kind === "item" || each.kind === "sub") && !each.off) ? { ...row, rows: inner } : { ...row, rows: inner, off: true, why };
  });
}

export function rowsHtml(rows: readonly Row[]): string {
  // A glyph on some rows: the others keep its room, so every label lines up.
  const marked = rows.some((row) => rowIcon(row) !== undefined);
  const space = marked ? `<span class="menu-tick-space" aria-hidden="true"></span>` : "";
  const lead = (row: Row): string => {
    const name = rowIcon(row);
    return name ? icon(name, 14) : space;
  };
  const danger = (row: ItemRow): string => (row.id === "delete" ? " is-danger" : "");
  return rows
    .map((row) => {
      if (row.kind === "rule") return `<div class="menu-rule" role="separator"></div>`;
      if (row.kind === "head") return `<div class="menu-head" role="presentation">${escapeHtml(row.label)}</div>`;
      if (row.kind === "icons") {
        const buttons = row.rows.map((one) => `<button type="button" class="menu-item menu-icon${danger(one)}" role="menuitem" data-canvas-item="${one.id}" ${one.off && one.why ? tipAttrs(`${one.label}. ${one.why}`, null) : tipAttrs(one.label, one.key ?? null)} ${one.off ? "disabled" : ""}>${icon(rowIcon(one) ?? "more", 16)}</button>`).join("");
        return `<div class="menu-icons" role="group" aria-label="Edit">${buttons}</div>`;
      }
      if (row.kind === "sub") return `<button type="button" class="menu-item" role="menuitem" aria-haspopup="menu" aria-expanded="false" data-canvas-sub="${row.id}" ${row.off ? "disabled" : ""}${row.off && row.why ? ` title="${escapeHtml(row.why).replaceAll('"', "&quot;")}"` : ""}>${lead(row)}<span>${escapeHtml(row.label)}</span>${icon("chev", 12)}</button>`;
      return `<button type="button" class="menu-item${danger(row)}" role="menuitem" data-canvas-item="${row.id}" ${row.off ? "disabled" : ""}${row.off && row.why ? ` title="${escapeHtml(row.why).replaceAll('"', "&quot;")}"` : ""}>${lead(row)}<span>${escapeHtml(row.label)}</span>${row.key ? `<kbd>${escapeHtml(row.key)}</kbd>` : ""}</button>`;
    })
    .join("");
}
