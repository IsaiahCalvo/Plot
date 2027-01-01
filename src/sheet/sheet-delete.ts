import { keyText } from "../shell/keymap.ts";
import { isPatchingSheet } from "../document/patching.ts";
import { drawingNumber, findSheet } from "../document/sheet.ts";
import { sheetDeleteFacts, sheetDeleteRefusal, type SheetDeviceFate } from "../document/sheet-actions.ts";
import { esc, sectionOfSheet, sheetHost, sheetTitle } from "./sheet-manage.ts";

/**
 * Delete a Sheet, asking first and saying exactly what goes with it: the
 * Shapes, notes, Markers and Views on it always do; its Devices become
 * Unplaced or are deleted, his choice, the way deleting a Layer asks about
 * its things. A Patching Schedule Sheet takes the whole Patching Schedule off
 * the Sheets. Enter deletes, Esc keeps it, and Ctrl Z brings all of it back.
 */

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export function sheetHoldsText(facts: ReturnType<typeof sheetDeleteFacts>): string {
  const parts = [
    facts.shapes ? plural(facts.shapes, "Annotation") : "",
    facts.notes ? plural(facts.notes, "keynote") : "",
    facts.markers ? plural(facts.markers, "placed Keynote") : "",
    facts.views ? plural(facts.views, "View") : "",
  ].filter(Boolean);
  if (parts.length === 0) return "You drew nothing on it, so nothing else goes.";
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  // "Its 1 Shape goes", "Its 2 Shapes go" (BUGHUNT-3: it said "1 Shape go").
  const single = parts.length === 1 && facts.shapes + facts.notes + facts.markers + facts.views === 1;
  return `Its ${list} ${single ? "goes" : "go"} with it.`;
}

let closeOpen: (() => void) | null = null;

/** Esc's first job while the question is up; true when it closed it. */
export function closeDeleteSheet(): boolean {
  if (!closeOpen) return false;
  closeOpen();
  return true;
}

export function openDeleteSheet(sheetId: string): void {
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = doc ? findSheet(doc, sheetId) : undefined;
  const where = doc ? sectionOfSheet(doc, sheetId) : null;
  if (!host || !doc || !sheet || !where) return;
  // Say why first, rather than ask "Delete C01?" and then refuse.
  const refused = sheetDeleteRefusal(sheet);
  if (refused) {
    host.say(refused, "error");
    return;
  }
  document.querySelector("[data-sheet-delete]")?.remove();
  const facts = sheetDeleteFacts(doc, sheetId);
  const patching = isPatchingSheet(sheet);
  const number = drawingNumber(sheet.id);
  // Drawing Numbers are permanent: the others keep theirs and this one is left open.
  const others = doc.sections.find((item) => item.letter === where.letter)?.sheets.some((one) => one.id !== sheetId && !isPatchingSheet(one));
  const shiftLine = patching || !others ? "" : `<p class="dialog-sub sd-shift">The other Pages keep their numbers, and ${esc(number)} is not given to a new Page.</p>`;
  const title = patching ? "Take the Patching Schedule off the Pages?" : `Delete ${number}, ${sheetTitle(sheet)}?`;
  const body = patching
    ? `<p class="dialog-sub">Its ${plural(facts.patching, "Page")} leave the issued set. The rows stay in the Patching Schedule, and Put on Pages brings the pages back.</p>`
    : `<p class="dialog-sub">${esc(sheetHoldsText(facts))}</p>`;
  const choice = !patching && facts.devices > 0
    ? `<p class="dialog-sub"><b>${plural(facts.devices, "Block")}</b> ${facts.devices === 1 ? "is" : "are"} on it.</p>
      <div class="p-seg" role="radiogroup" aria-label="Its Blocks">
        <label class="p-seg-item"><input type="radio" name="sheet-fate" value="unplace" checked /><span>Make them Unplaced</span></label>
        <label class="p-seg-item"><input type="radio" name="sheet-fate" value="delete" /><span>Delete them too</span></label>
      </div>
      <p class="dialog-sub sd-why" data-sheet-fate-why>They keep their tags and schedule rows, and wait in the Unplaced well.</p>`
    : "";
  const go = patching ? "Take off Pages" : "Delete Page";
  const wrap = document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.sheetDelete = sheetId;
  wrap.innerHTML = `
    <form class="dialog sheet-delete" role="alertdialog" aria-modal="true" aria-labelledby="sheet-delete-title">
      <div class="dialog-head"><h2 id="sheet-delete-title">${esc(title)}</h2></div>
      ${body}${choice}${shiftLine}
      <p class="dialog-sub sd-undo">${keyText("undo")} brings it all back.</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-sheet-delete-cancel>Cancel</button>
        <button type="submit" class="is-danger" data-sheet-delete-go>${go}</button>
      </div>
    </form>`;
  document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const goButton = wrap.querySelector<HTMLButtonElement>("[data-sheet-delete-go]")!;
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const close = (): void => {
    wrap.remove();
    closeOpen = null;
    if (opener?.isConnected) opener.focus({ preventScroll: true });
  };
  closeOpen = close;
  form.querySelectorAll<HTMLInputElement>("input[name='sheet-fate']").forEach((radio) => {
    radio.addEventListener("change", () => {
      const drop = form.querySelector<HTMLInputElement>("input[value='delete']")!.checked;
      goButton.textContent = drop ? `Delete Page and ${plural(facts.devices, "Block")}` : go;
      const why = form.querySelector<HTMLElement>("[data-sheet-fate-why]");
      if (why) why.textContent = drop ? "They leave the Project and their schedule rows go with them." : "They keep their tags and schedule rows, and wait in the Unplaced well.";
    });
  });
  wrap.querySelector("[data-sheet-delete-cancel]")?.addEventListener("click", close);
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) close();
  });
  form.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      close();
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const fate: SheetDeviceFate = form.querySelector<HTMLInputElement>("input[value='delete']")?.checked ? "delete" : "unplace";
    wrap.remove();
    const said = patching
      ? "Took the Patching Schedule off the Pages"
      : facts.devices === 0 ? `Deleted ${number}` : fate === "delete" ? `Deleted ${number} and ${plural(facts.devices, "Block")}` : `Deleted ${number} · ${plural(facts.devices, "Block")} now Unplaced`;
    host.run([{ type: "deleteSheet", sheetId, devices: fate }], patching ? "Take the Patching Schedule off the Pages" : `Delete Page ${number}`, said);
  });
  // The trap (modal-trap.ts) opens on the first field, else on Delete Sheet.
}
