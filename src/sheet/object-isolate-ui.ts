import { hideThese, pageObjects, showOnly, shownCount } from "../document/object-isolate.ts";
import type { PickItem, PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { repaintApp, selectItems } from "../shell/contracts.ts";
import { currentItems, editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import { objectView, objectViewOn, setObjectView } from "./object-view.ts";

/**
 * Show only these, Hide these, Show all again on the desk: the right-click
 * rows, the typed commands and the chip. object-isolate.ts has the rules,
 * object-view.ts holds the one view the desk reads.
 */

function repaint(): void {
  repaintApp.peek()?.();
}

function shownWord(sheet: Sheet, document: PlotDocument): string {
  const { shown, total } = shownCount(objectView(), sheet.id, pageObjects(sheet, document.devices));
  return `Showing ${shown} of ${total}`;
}

/** ISOLATEOBJECTS: everything on the Page but the pick hides from the desk. */
export function showOnlyPick(pick: readonly PickItem[] = currentItems()): boolean {
  const desk = editDesk();
  if (!desk) return false;
  const was = objectView();
  const next = showOnly(was, desk.sheet.id, pageObjects(desk.sheet, desk.document.devices), pick);
  if (!next || next === was) {
    editHost.peek()?.say("Pick the Blocks or Shapes to keep first", "error");
    return false;
  }
  setObjectView(next);
  editHost.peek()?.say(`${shownWord(desk.sheet, desk.document)}. The rest is only hidden on your screen; it still prints.`);
  repaint();
  return true;
}

/** HIDEOBJECTS: the pick hides from the desk, and leaves the pick. */
export function hidePick(pick: readonly PickItem[] = currentItems()): boolean {
  const desk = editDesk();
  if (!desk) return false;
  const was = objectView();
  const next = hideThese(was, desk.sheet.id, pick);
  if (!next || next === was || pick.length === 0) {
    editHost.peek()?.say("Pick the Blocks or Shapes to hide first", "error");
    return false;
  }
  setObjectView(next);
  selectItems.peek()?.([]);
  editHost.peek()?.say(`${shownWord(desk.sheet, desk.document)}. Hidden only on your screen; it still prints.`);
  repaint();
  return true;
}

/** UNISOLATEOBJECTS: everything shows again. */
export function showAllAgain(): boolean {
  if (!objectView()) {
    editHost.peek()?.say("Nothing is hidden on this Page", "error");
    return false;
  }
  setObjectView(null);
  editHost.peek()?.say("Everything on this Page shows again");
  repaint();
  return true;
}

/** The chip on the desk while some things are hidden: how many show, and the way back. */
export function objectIsolateChipHtml(sheet: Sheet, document: PlotDocument): string {
  if (!objectViewOn(sheet.id)) return "";
  return `<div class="object-iso-chip" role="status" aria-label="Some things are hidden on your screen">
    <span class="object-iso-count num" data-tip="Hidden on your screen only. Everything still prints.">${shownWord(sheet, document)}</span>
    <button type="button" data-object-show-all>Show all</button>
  </div>`;
}

if (typeof window !== "undefined") {
  window.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("[data-object-show-all]")) {
      event.preventDefault();
      event.stopPropagation();
      showAllAgain();
    }
  }, true);
}

const picked = (): boolean => editDesk() !== null && currentItems().length > 0;

registerCommand({ id: "object-isolate", label: "Show only these", icon: "eye", alias: "ISOLATEOBJECTS", words: "isolate objects show only these hide others isolateobjects", run: () => void showOnlyPick(), enabled: picked });
registerCommand({ id: "object-hide", label: "Hide these", icon: "eyeoff", alias: "HIDEOBJECTS", words: "hide objects these selection hideobjects", run: () => void hidePick(), enabled: picked });
registerCommand({ id: "object-unisolate", label: "Show all again", icon: "eye", alias: "UNISOLATEOBJECTS", words: "unisolate objects show all again unhide unisolateobjects", run: () => void showAllAgain(), enabled: () => objectViewOn(editDesk()?.sheet.id) !== null });
