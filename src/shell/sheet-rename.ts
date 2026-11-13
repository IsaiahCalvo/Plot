/**
 * Rename a Sheet in place, the way Rayon and Excel rename a page tab: a
 * double-click on the tab (or Rename in its menu) turns it into a field over
 * the tab, holding the Sheet's name. Enter or a click away keeps the new
 * name; Esc leaves it as it was. The name is the title block's Drawing Title,
 * so the tab tooltip, the right panel and the printed title block all follow.
 * One rename is one undo step.
 */

let open: { input: HTMLInputElement; tab: HTMLElement; back: HTMLElement | null; fromTab: boolean } | null = null;

export function isRenamingSheet(): boolean {
  return open !== null && open.input.isConnected;
}

/**
 * Esc's first job while a rename is open: leave the name as it was. The
 * Sheet keys call this in the capture phase, ahead of the chrome, so on a
 * phone Esc cancels the rename and does not close the drawer under it.
 */
export function cancelSheetRename(): boolean {
  if (!isRenamingSheet()) return false;
  finish(false, () => undefined, "");
  return true;
}

function finish(keep: boolean, commit: (name: string) => void, was: string): void {
  const current = open;
  if (!current) return;
  open = null;
  const name = current.input.value.trim();
  const hadFocus = document.activeElement === current.input;
  current.input.remove();
  current.tab.hidden = false;
  // Esc, or Enter on an unchanged name, used to drop the keyboard on the page body,
  // so the desk keys stopped until a click. Hand it back to where it was, as Excel does.
  if (hadFocus) {
    const shown = (el: HTMLElement | null | undefined): el is HTMLElement => !!el?.isConnected && el.getClientRects().length > 0 && !el.closest("[hidden], .popover");
    // A row in the Sheets pane keeps the keyboard on itself; a tab hands it to the desk, unless the keys were
    // on the tab when the rename began (F2 on a tab): they go back to it. On the desk, a second F2 renamed
    // the open Sheet, not the tab he had renamed a moment before (broken-feel round four, fault 80).
    const row = current.tab.closest<HTMLElement>(".sl-row");
    const tab = current.fromTab ? document.querySelector<HTMLElement>(`[data-sheet-tab="${CSS.escape(current.tab.dataset.sheetTab ?? "")}"]`) : null;
    const back = shown(current.back) ? current.back : shown(row) ? row : shown(tab) ? tab : document.querySelector<HTMLElement>(".desk[data-desk]");
    back?.focus({ preventScroll: true });
  }
  if (keep && name && name !== was) {
    commit(name);
  }
}

export function startSheetRename(tab: HTMLElement, name: string, commit: (name: string) => void): void {
  if (open) finish(true, commit, name);
  const input = document.createElement("input");
  input.type = "text";
  input.className = "sheet-tab-rename";
  input.dataset.kind = "name";
  input.value = name;
  input.maxLength = 120;
  input.spellcheck = false;
  input.setAttribute("aria-label", "Sheet name");
  input.dataset.sheetRename = tab.dataset.sheetTab ?? "";
  // Wide enough for the name as it is typed, never past the strip on a phone.
  const size = (): void => {
    input.style.width = `${Math.min(Math.max(input.value.length + 2, 10), 40)}ch`;
  };
  size();
  input.addEventListener("input", size);
  const was = document.activeElement;
  const back = was instanceof HTMLElement && was !== document.body && was !== tab ? was : null;
  tab.after(input);
  tab.hidden = true;
  open = { input, tab, back, fromTab: was === tab };
  input.addEventListener("keydown", (event) => {
    // Every key belongs to the name: no tool letter or desk shortcut.
    event.stopPropagation();
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true, commit, name);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false, commit, name);
    }
  });
  input.addEventListener("blur", () => finish(true, commit, name));
  input.focus({ preventScroll: true });
  input.select();
}
