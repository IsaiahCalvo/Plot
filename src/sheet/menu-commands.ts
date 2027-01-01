import { registerCommand, type Command } from "../shell/command-registry.ts";
import type { IconName } from "../shell/icons.ts";
import { keyText } from "../shell/keymap.ts";
import type { PickItem } from "../document/model.ts";
import { findRow, type ItemRow, type Row, type SubRow } from "./context-menu-rows.ts";

/** The menu's own builders, handed in by `main.ts` so this file stays light. */
export type MenuSource = {
  readonly picked: () => readonly PickItem[];
  readonly rowsFor: (deviceId: string | null, pick: readonly PickItem[]) => Row[];
  readonly openMenu: (rows: Row[]) => void;
};

let source: MenuSource | null = null;

/**
 * Every row of the canvas right-click menu, findable by typing (UI audit 9,
 * Left 2: "move plan" found nothing). Each command runs the menu's own row,
 * read fresh from the same builder, so search and the menu never drift: a row
 * the menu greys out is greyed out here, and a row the menu hides is off.
 *
 * Rows already in search under their own name stay out: the Transform tools,
 * Group, Ungroup, Delete, Select all, Move to Sheet and Renumber. The point
 * rows (Delete point, Add point, Straighten) need the spot he right-clicked,
 * so they stay in the menu only.
 */

/** The menu row as a right-click would build it now: with the pick, then on bare paper. */
function rowNow(id: string): ItemRow | SubRow | undefined {
  if (!source) return undefined;
  try {
    const pick = source.picked();
    const device = pick.find((p) => p.kind === "device")?.id ?? null;
    const withPick = pick.length > 0 ? findRow(source.rowsFor(device, pick), id) : undefined;
    return withPick ?? findRow(source.rowsFor(null, []), id);
  } catch {
    return undefined;
  }
}

function usable(id: string): boolean {
  const row = rowNow(id);
  if (!row) return false;
  return row.kind === "sub" ? row.rows.length > 0 : !row.off;
}

type Spec = { row: string; label: string | (() => string); icon: IconName; key?: string; words?: string };

function menuCommand(spec: Spec): Command {
  return {
    id: `menu:${spec.row}`,
    get label() {
      return typeof spec.label === "function" ? spec.label() : spec.label;
    },
    icon: spec.icon,
    key: spec.key ?? null,
    words: spec.words,
    run: () => {
      // After the search strip has closed and the desk has painted.
      window.setTimeout(() => {
        const row = rowNow(spec.row);
        if (row?.kind === "item" && !row.off) row.run();
        else if (row?.kind === "sub") openSubAsMenu(row.rows);
      }, 30);
    },
    enabled: () => usable(spec.row),
  };
}

/** A submenu (Move to Layer) opens as its own list under the command bar. */
function openSubAsMenu(rows: Row[]): void {
  source?.openMenu(rows);
}

const label = (id: string, fallback: string) => () => {
  const row = rowNow(id);
  return row ? row.label : fallback;
};

const SPECS: Spec[] = [
  { row: "copy", label: "Copy to clipboard", icon: "copy", get key() { return keyText("copy"); }, words: "clipboard" },
  { row: "cut", label: "Cut", icon: "cut", get key() { return keyText("cut"); }, words: "clipboard" },
  { row: "paste", label: "Paste", icon: "paste", get key() { return keyText("paste"); }, words: "clipboard" },
  { row: "paste-in-place", label: "Paste in place", icon: "pasteInPlace", get key() { return keyText("paste-in-place"); }, words: "clipboard same spot" },
  { row: "copy-format", label: "Copy format", icon: "copyFormat", words: "format painter style look brush match" },
  { row: "paste-format", label: "Paste format", icon: "pasteFormat", words: "format painter style look match" },
  { row: "save-block", label: "Save as Custom Block…", icon: "blockPlus", words: "library symbol make block" },
  { row: "apply-pages", label: "Apply to pages…", icon: "pages", words: "copy every page same spot" },
  { row: "flip-h", label: "Flip horizontal", icon: "flipH", words: "mirror left right" },
  { row: "flip-v", label: "Flip vertical", icon: "flipV", words: "mirror top bottom" },
  { row: "edit-subject", label: "Edit subject", icon: "editSubject", words: "annotation title words" },
  { row: "edit-note", label: "Edit note", icon: "note", words: "annotation comment words" },
  { row: "mark-lock", label: () => (rowNow("mark-lock")?.label === "Unlock" ? "Unlock annotation" : "Lock annotation"), icon: "lock", words: "hold freeze mark" },
  { row: "unlock-marks", label: "Unlock all on this page", icon: "unlock", words: "locked annotations layers" },
  { row: "duplicate", label: "Duplicate", icon: "duplicate", get key() { return keyText("duplicate"); }, words: "copy clone" },
  { row: "edit-text", label: "Edit text", icon: "text", words: "type words note" },
  { row: "same-kind", label: "Select same kind", icon: "selectLike", words: "similar pick all like" },
  { row: "same-layer", label: "Select same Layer", icon: "layerOne", words: "similar pick all" },
  { row: "front", label: "Bring to front", icon: "bringFront", words: "arrange order top" },
  { row: "forward", label: "Bring forward", icon: "oneUp", words: "arrange order up" },
  { row: "backward", label: "Send backward", icon: "oneDown", words: "arrange order down" },
  { row: "back", label: "Send to back", icon: "sendBack", words: "arrange order bottom" },
  { row: "hide", label: label("hide", "Hide its Layer"), icon: "eyeoff", words: "hide layer pick" },
  { row: "lock", label: label("lock", "Lock its Layer"), icon: "lock", words: "lock unlock layer pick freeze" },
  { row: "move-layer", label: "Move to Layer…", icon: "moveLayer", words: "assign layer send" },
  { row: "show-all", label: "Show all Layers", icon: "eye", words: "unhide layers every" },
  { row: "unlock-all", label: "Unlock all Layers", icon: "unlock", words: "layers every thaw" },
  { row: "resize-ratio", label: "Resize everything by ratio…", icon: "scale", words: "scale size blocks tags ratio" },
  { row: "move-plan", label: "Move plan", icon: "movePlan", words: "floor plan underlay shift nudge architect background" },
  { row: "plan-lock", label: label("plan-lock", "Lock plan"), icon: "lock", words: "floor plan underlay lock unlock freeze" },
  { row: "zoom-selection", label: "Zoom to selection", icon: "zoomSelection", get key() { return keyText("zoom-selection"); }, words: "zoom view fit pick" },
  { row: "resize-block", label: "Resize this Block…", icon: "scale", words: "size device block symbol" },
  { row: "tag-back", label: label("tag-back", "Put tag back"), icon: "marker", words: "tag label leader reset" },
];

export function installMenuCommands(from: MenuSource): void {
  source = from;
  for (const spec of SPECS) registerCommand(menuCommand(spec));
}
