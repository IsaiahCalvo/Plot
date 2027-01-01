/**
 * A control pressed with the keys keeps them through the paint that rebuilds it.
 * The paint drops the old button and hands the keys to the desk, so a second
 * Enter or Space went to the plan, not to the toggle he was on (keys-only walk,
 * fault 51). For a second and a half after the press: while the keys sit on the desk or
 * on nothing, they go back to the control. Once he moves them, this lets go.
 */
export function keepKeysOn(selector: string, frames = 90): void {
  if (typeof requestAnimationFrame !== "function") return;
  // A click made by code, not by his key, moves no keys: they stay where he has them.
  if (window.event && !window.event.isTrusted) return;
  watch(selector, frames, untilHeActs());
}

/** A token that turns off at his next key or press: from then on the keys are his to place. */
export function untilHeActs(): { on: boolean } {
  const token = { on: true };
  // The key or press being handled now made this watch; it is not his next one.
  const making = window.event;
  const stop = (event: Event): void => {
    if (event === making) return;
    token.on = false;
    window.removeEventListener("keydown", stop, true);
    window.removeEventListener("pointerdown", stop, true);
  };
  // Listening at once, not from a timer: the browser hands a waiting key to the page ahead of a
  // waiting timer, so Esc pressed straight after the key that opened a panel slipped past the watch.
  window.addEventListener("keydown", stop, true);
  window.addEventListener("pointerdown", stop, true);
  return token;
}

function watch(selector: string, frames: number, token: { on: boolean }): void {
  requestAnimationFrame(() => {
    if (!token.on) return;
    const control = document.querySelector<HTMLElement>(selector);
    const active = document.activeElement;
    // The save answers with a second paint some frames on: keep watching while the keys are on the control.
    if (control && active === control) {
      if (frames > 0) watch(selector, frames - 1, token);
      return;
    }
    const lost = !(active instanceof HTMLElement) || active === document.body || !active.isConnected || active.matches("[data-desk]") || active.getClientRects().length === 0;
    if (!lost) return;
    control?.focus({ preventScroll: true });
    if (frames > 0) watch(selector, frames - 1, token);
  });
}

/** Lists whose rows keep the keys when pressed: the steps of the History panel and the Markups list. */
const KEPT_ROWS = ".hl-row, .dh-row, .ml-row";

/**
 * A paint rebuilds the left panel's lists. The row with the keys comes back
 * with them, as `keepPanelFocus` does for a field of the card. A save answers
 * with a paint a second or more after the key that made it, long after any
 * watch has let go, and that paint dropped the keys from the History list to
 * the plan: the next arrow nudged the pick and wiped the steps he could still
 * redo (keys-only walk, fault 57). `main.ts` calls this around each paint.
 */
export function keepListFocus(): () => void {
  const active = typeof document === "undefined" ? null : document.activeElement;
  // A Layer's eye, lock, print or More button: Ctrl+Z pressed there walked the job back and the paint
  // dropped the keys on the plan (round four, fault 84). The same button on the same Layer takes them back.
  const layerToggle = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-left-panel-host] .layer-row .layer-toggle") : null;
  if (layerToggle) {
    const column = [...layerToggle.attributes].find((attr) => attr.name.startsWith("data-layer-"));
    const layerId = layerToggle.closest<HTMLElement>(".layer-row")?.dataset.layerId;
    if (column && layerId) {
      const selector = `[data-left-panel-host] .layer-row[data-layer-id="${CSS.escape(layerId)}"] [${column.name}]`;
      return () => {
        const now = document.activeElement;
        if (now instanceof HTMLElement && now !== document.body && now.isConnected && !now.matches("[data-desk]")) return;
        const again = document.querySelector<HTMLElement>(selector);
        if (again && again.getClientRects().length > 0) again.focus({ preventScroll: true });
      };
    }
  }
  // A Typical's row: the paint that follows the panel opening builds the list again, up to two seconds later on a
  // slow computer, and the keys fell to the plan, so Enter opened nothing. The same Typical's new row takes them.
  const typicalRow = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-left-panel-host] .ty-row[data-ty-open]") : null;
  if (typicalRow) {
    const selector = `[data-left-panel-host] .ty-row[data-ty-open="${CSS.escape(typicalRow.dataset.tyOpen ?? "")}"]`;
    return () => {
      const now = document.activeElement;
      if (now instanceof HTMLElement && now !== document.body && now.isConnected && !now.matches("[data-desk]")) return;
      const again = document.querySelector<HTMLElement>(selector);
      if (again && again.getClientRects().length > 0) again.focus({ preventScroll: true });
    };
  }
  const pane = active instanceof HTMLElement && active.matches(KEPT_ROWS) ? active.closest<HTMLElement>("[data-left-panel-host] [data-left-pane]") : null;
  // A Sheet's row: the keys stay with that Sheet, not with the row at its old place. Undo of Alt+Down
  // moved B01 back, the paint reused the rows in place, and the keys sat on B02's row, so the next
  // Alt+Down moved the wrong Sheet (round four, fault 91).
  const sheetRow = active instanceof HTMLElement ? active.closest<HTMLElement>("[data-left-panel-host] .sl-row[data-open-sheet]") : null;
  if (sheetRow) {
    const id = sheetRow.dataset.openSheet ?? "";
    return () => {
      const now = document.activeElement;
      const onRow = now instanceof HTMLElement && now.matches(".sl-row[data-open-sheet]");
      if (onRow && (now as HTMLElement).dataset.openSheet === id) return;
      if (!onRow && now instanceof HTMLElement && now !== document.body && now.isConnected && !now.matches("[data-desk]")) return;
      if (!onRow && lastInput !== "key") return;
      const again = document.querySelector<HTMLElement>(`[data-left-panel-host] .sl-row[data-open-sheet="${CSS.escape(id)}"]`);
      if (again && again.getClientRects().length > 0) again.focus({ preventScroll: true });
    };
  }
  if (active instanceof HTMLElement && !pane) return keepPaneButton(active);
  if (!(active instanceof HTMLElement) || !pane) return () => {};
  const name = pane.dataset.leftPane ?? "";
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`[data-left-panel-host] [data-left-pane="${CSS.escape(name)}"] :is(${KEPT_ROWS})`)];
  const index = rows().indexOf(active);
  const markup = active.dataset.markup;
  return () => {
    const now = document.activeElement;
    // Only when the paint dropped the keys: a step that moved them on purpose keeps its say.
    if (now instanceof HTMLElement && now !== document.body && now.isConnected && !now.matches("[data-desk]")) return;
    const list = rows();
    const again = (markup ? list.find((row) => row.dataset.markup === markup) : undefined) ?? list[Math.min(index, list.length - 1)];
    if (again && again.getClientRects().length > 0) again.focus({ preventScroll: true });
  };
}

/**
 * Any other button of a left panel with the keys on it: Add note, Add, Remove, Make page numbers live in
 * Notes, Show on plan in Closets. A press by Enter, or Ctrl+Z pressed there, painted the panel anew and the
 * keys fell on the plan (round four, fault 88). The button with the same words, at the same place among
 * its like, takes them back; a button the paint took away leaves them where they fell.
 */
function keepPaneButton(active: HTMLElement): () => void {
  // A field too: Enter in a Closet's name, or an arrow that chose another kind of closet in its list,
  // saved, painted the panel and dropped the keys on the plan, where the next arrow nudged the pick
  // (round four, fault 89). The card's fields keep them (keepPanelFocus); the left panel's now do too.
  const kind = active.matches("button") ? "button" : active.matches("input, select, textarea") ? active.localName : null;
  const pane = kind ? active.closest<HTMLElement>("[data-left-panel-host] [data-left-pane]") : null;
  // A button of the right-hand card too (its fields have keepPanelFocus): Ctrl+Z on 90° left, in the
  // Floor plan section of More, turned the plan back and dropped the keys on it (round four, fault 92).
  const card = !pane && kind === "button" ? active.closest<HTMLElement>(".props-panel") : null;
  // A button clicked with the mouse holds the keys only by the browser's habit: the desk may take them (the
  // tab-start rule). A press that opened another Sheet hands them to that page, as a dialog does (fault 79).
  // Next explicitly focuses Blocks search, even with a pointer. Placing a plan
  // can finish saving just afterwards and replace the focused input. Search text too: the plan's words
  // read late painted under him, and the select below threw away the letters he had typed.
  const search = active instanceof HTMLInputElement && active.matches("[data-stencil-search], [data-library-search], [data-find] input") ? active : null;
  // A field he clicked is his to type in, as search is: the panel's own late paint, up to two seconds after it
  // opened on a slow computer, dropped the caret, and the next Tab went to the plan.
  const clicked = lastInput !== "key" && kind === "input" && !(active as HTMLInputElement).matches("[type=checkbox], [type=radio]") ? (active as HTMLInputElement) : null;
  const caret = search ?? clicked;
  if ((!pane && !card) || (lastInput !== "key" && !caret)) return () => {};
  const start = caret?.selectionStart;
  const end = caret?.selectionEnd;
  const deskAt = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
  const sheetAt = deskAt?.dataset.sheetId;
  // A press that armed a tool hands the keys to the plan for it (Trace outline, Place marker).
  const toolAt = deskAt?.dataset.tool;
  const scope = pane ? `[data-left-panel-host] [data-left-pane="${CSS.escape(pane.dataset.leftPane ?? "")}"]` : ".props-panel";
  const words = (el: HTMLElement): string => el.getAttribute("aria-label") ?? el.getAttribute("name") ?? (kind === "button" ? el.textContent?.trim() : "") ?? "";
  const said = words(active);
  // Only what shows: the panels keep hidden copies in the page.
  const like = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`${scope} ${kind}`)].filter((el) => words(el) === said && el.getClientRects().length > 0);
  const index = like().indexOf(active);
  // The controls after it, for when a Ctrl+Z takes the control itself away: Undo of Add part removed
  // the new part's field, and the keys fell on the plan (round four, fault 99). The next control that
  // still shows takes them, as Add part does there.
  const named = (el: HTMLElement): string => el.getAttribute("aria-label") ?? el.getAttribute("name") ?? (el.localName === "button" ? el.textContent?.trim() : "") ?? "";
  const shown = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(`${scope} button, ${scope} input, ${scope} select, ${scope} textarea`)].filter((el) => el.getClientRects().length > 0 && !(el as HTMLButtonElement).disabled);
  const before = shown();
  const after = before.slice(before.indexOf(active) + 1, before.indexOf(active) + 25).map((el) => ({ said: named(el), kind: el.localName, nth: before.filter((one) => one.localName === el.localName && named(one) === named(el)).indexOf(el) })).filter((next) => next.said !== "");
  return () => {
    const now = document.activeElement;
    // A paint that reuses nodes in place can turn the focused button into another one (Redo of Add
    // part made the Add part node the new part's Delete): that is lost too.
    const morphed = now === active && named(active) !== said;
    if (now instanceof HTMLElement && now !== document.body && now.isConnected && !now.matches("[data-desk]") && !morphed) return;
    const deskNow = document.querySelector<HTMLElement>("[data-desk]:not(.sp-desk)");
    if (deskNow?.dataset.sheetId !== sheetAt || deskNow?.dataset.tool !== toolAt) return;
    let again: HTMLElement | undefined = like()[index];
    if (!again && (!active.isConnected || morphed)) {
      const now = shown();
      for (const next of after) {
        again = now.filter((el) => el.localName === next.kind && named(el) === next.said)[next.nth];
        if (again) break;
      }
    }
    if (!again || again.getClientRects().length === 0 || (again as HTMLButtonElement).disabled) return;
    again.focus({ preventScroll: true });
    if (caret && again instanceof HTMLInputElement && start != null && end != null) {
      again.setSelectionRange(start, end);
    } else if ((again instanceof HTMLInputElement || again instanceof HTMLTextAreaElement) && typeof again.selectionStart === "number") again.select();
  };
}

/** Whether his last act was a key or a press: only keys hold a panel button through a paint. */
let lastInput: "key" | "pointer" = "pointer";
if (typeof window !== "undefined") {
  window.addEventListener("keydown", () => (lastInput = "key"), true);
  window.addEventListener("pointerdown", () => (lastInput = "pointer"), true);
}
