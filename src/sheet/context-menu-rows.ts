import { icon, type IconName } from "../shell/icons.ts";

/** One row of the canvas menu (context-menu.ts): an item, a submenu or a rule. */
export type Row =
  | { kind: "item"; id: string; label: string; key?: string; icon?: IconName; off?: boolean; run: () => void }
  | { kind: "sub"; id: string; label: string; rows: Row[]; off?: boolean }
  | { kind: "rule" };

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

/**
 * Each row's glyph, as Survey's right-click menu draws one before its words
 * (KAL-792). A row with none keeps the glyph's room, so the words line up.
 */
const ROW_ICONS: Readonly<Record<string, IconName>> = {
  copy: "copy", cut: "cut", paste: "paste", "paste-in-place": "paste", "paste-at": "paste",
  duplicate: "duplicate", "hand-duplicate": "duplicate", delete: "trash", "delete-point": "trash", "add-point": "plus", "remove-arrow": "trash", "add-arrow": "arrow",
  "select-all": "select", "quick-select": "search", "edit-text": "text", info: "info",
  move: "move", rotate: "rotate", array: "array", polar: "polar", patharray: "pathArray", align: "alignLeft",
  group: "group", ungroup: "ungroup", front: "front", forward: "front", backward: "back", back: "back", "hatches-back": "back", "words-front": "front", straighten: "line",
  // Rows that open a submenu.
  similar: "select", transform: "move", arrange: "front", layer: "layers", layers: "layers", "show-hide": "eye", plan: "map", block: "block", "move-layer": "layers", "move-sheet": "sheet", "text-case": "text", "riser-send": "route",
  hide: "eyeoff", lock: "lock", isolate: "layers", "view-hide": "viewEyeOff", "match-layer": "pipette",
  "show-all": "eye", "unlock-all": "unlock", unisolate: "layers",
  "object-only": "eye", "object-hide": "eyeoff", "object-show-all": "eye",
  "zoom-selection": "zoomSelection", "copy-picture": "image", "resize-ratio": "scale", "resize-block": "scale",
  "move-plan": "move", "plan-lock": "lock", "turn-plan-right": "rotate", "turn-plan-left": "rotate", "crop-plan": "crop", "remove-crop": "crop",
  "trim-margins": "crop", "text-count": "renumber", overkill: "trash", wipeout: "square",
  "place-another": "plus", "change-block": "block", renumber: "renumber", "tag-back": "undo",
  "cover-picture": "image", "cover-picture-off": "trash",
};

function rowIcon(row: Row): IconName | undefined {
  if (row.kind === "rule") return undefined;
  if (row.kind === "item" && row.icon) return row.icon;
  // The lock rows say Unlock once locked, and draw the open lock.
  if ((row.id === "lock" || row.id === "plan-lock") && row.label.startsWith("Unlock")) return "unlock";
  return ROW_ICONS[row.id];
}

export function rowsHtml(rows: readonly Row[]): string {
  // A glyph on some rows: the others keep its room, so every label lines up.
  const marked = rows.some((row) => rowIcon(row) !== undefined);
  const space = marked ? `<span class="menu-tick-space" aria-hidden="true"></span>` : "";
  const lead = (row: Row): string => {
    const name = rowIcon(row);
    return name ? icon(name, 14) : space;
  };
  return rows
    .map((row) => {
      if (row.kind === "rule") return `<div class="menu-rule" role="separator"></div>`;
      if (row.kind === "sub") return `<button type="button" class="menu-item" role="menuitem" aria-haspopup="menu" aria-expanded="false" data-canvas-sub="${row.id}" ${row.off ? "disabled" : ""}>${lead(row)}<span>${escapeHtml(row.label)}</span>${icon("chev", 12)}</button>`;
      return `<button type="button" class="menu-item${row.id === "delete" ? " is-danger" : ""}" role="menuitem" data-canvas-item="${row.id}" ${row.off ? "disabled" : ""}>${lead(row)}<span>${escapeHtml(row.label)}</span>${row.key ? `<kbd>${escapeHtml(row.key)}</kbd>` : ""}</button>`;
    })
    .join("");
}

