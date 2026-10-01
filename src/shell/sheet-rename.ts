/**
 * Rename a Sheet in place, the way Rayon and Excel rename a page tab: a
 * double-click on the tab (or Rename in its menu) turns it into a field over
 * the tab, holding the Sheet's name. Enter or a click away keeps the new
 * name; Esc leaves it as it was. The name is the title block's Drawing Title,
 * so the tab tooltip, the right panel and the printed title block all follow.
 * One rename is one undo step.
 */

let open: { input: HTMLInputElement; tab: HTMLElement } | null = null;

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
  current.input.remove();
  current.tab.hidden = false;
  if (keep && name && name !== was) {
    commit(name);
  }
}

export function startSheetRename(tab: HTMLElement, name: string, commit: (name: string) => void): void {
  if (open) finish(true, commit, name);
  const input = document.createElement("input");
  input.type = "text";
  input.className = "sheet-tab-rename";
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
  tab.after(input);
  tab.hidden = true;
  open = { input, tab };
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
