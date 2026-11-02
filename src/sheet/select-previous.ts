import type { PickItem, PlotDocument, PlotSelection } from "../document/model.ts";
import { findSheet } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { selection } from "../shell/contracts.ts";
import { editDesk, repaint, say, setPicks } from "./edit-command.ts";

/**
 * AutoCAD's Previous selection set (SELECT, "Previous: Selects the most recent
 * selection set", Autodesk Help): the pick he had before the one he has now,
 * per Sheet. "The Previous selection set is cleared by operations that delete
 * objects": what was deleted since is left out. It is taken when a pick is
 * let go or swapped for another; a pick that only grows (one more click while
 * a command waits) is still the same set.
 */

const previous = new Map<string, PickItem[]>();
let last: { sheetId: string; items: readonly PickItem[] } | null = null;

const key = (item: PickItem): string => `${item.kind}:${item.id}`;

function noteSelection(next: PlotSelection | null): void {
  const now = next?.kind === "pick" ? { sheetId: next.sheetId, items: next.items } : null;
  if (last && last.items.length > 0) {
    const kept = new Set((now && now.sheetId === last.sheetId ? now.items : []).map(key));
    const grew = last.items.every((item) => kept.has(key(item)));
    if (!grew) previous.set(last.sheetId, [...last.items]);
  }
  last = now;
}

/** The previous set on this Sheet, less anything no longer on it. */
export function previousPick(document: PlotDocument, sheetId: string): PickItem[] {
  const sheet = findSheet(document, sheetId);
  if (!sheet) return [];
  const shapes = new Set(sheet.shapes.map((s) => s.id));
  const devices = new Set(document.devices.filter((d) => d.placement.kind === "placed" && d.placement.sheetId === sheetId).map((d) => d.id));
  const pathways = new Set((sheet.pathways ?? []).map((p) => p.id));
  return (previous.get(sheetId) ?? []).filter((item) =>
    item.kind === "shape" ? shapes.has(item.id) : item.kind === "device" ? devices.has(item.id) : item.kind === "pathway" ? pathways.has(item.id) : false);
}

/** Pick the previous set again: while a command waits for a pick (AutoCAD's P), or on its own. True when there was one. */
export function selectPrevious(): boolean {
  const d = editDesk();
  if (!d) return false;
  const items = previousPick(d.document, d.sheet.id);
  if (items.length === 0) {
    say("No previous selection on this Sheet");
    return false;
  }
  setPicks(items);
  say(`Picked the previous selection (${items.length})`);
  // The command bar's count ("1 picked") follows the pick at once.
  repaint();
  return true;
}

let installed = false;

export function installSelectPrevious(): void {
  if (installed) return;
  installed = true;
  noteSelection(selection.get());
  selection.onChange(noteSelection);
  registerCommand({ id: "select-previous", label: "Select previous", icon: "select", words: "select previous p last selection set again pick", run: () => void selectPrevious() });
}
