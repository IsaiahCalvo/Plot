import "../styles/purge.css";
import type { PlotDocument } from "../document/model.ts";
import { purgeList, purgeOn, purgeWords, PURGE_WORDS, type PurgeGroup, type PurgePick } from "../document/purge.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { editDesk, say } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";

/**
 * AutoCAD's PURGE (Autodesk Help, "To Remove Unused Items"): a list of what the job holds that
 * nothing uses, by kind, each with a tick box, and one button that takes the ticked ones out in
 * one step, so one Undo brings them back. The risky ones (a Typical he made or changed, a link to
 * the company library) start unticked. Copied from the Delete Duplicate Objects dialog.
 */

let open: HTMLElement | null = null;

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function close(): void {
  open?.remove();
  open = null;
}

function groupHtml(group: PurgeGroup): string {
  const word = PURGE_WORDS[group.kind];
  const rows = group.items.map((item) => `
        <label class="purge-row">
          <input type="checkbox" data-purge-item data-kind="${group.kind}" data-id="${esc(item.id)}" ${item.risky ? "" : "checked"} />
          <span class="purge-name">${esc(item.name)}</span>
          ${item.risky ? `<span class="purge-why">${esc(item.risky)}</span>` : ""}
        </label>`).join("");
  return `
      <fieldset class="purge-group" data-purge-group="${group.kind}">
        <legend class="purge-head">
          <label class="purge-row"><input type="checkbox" data-purge-all="${group.kind}" />
            <span class="purge-name">${group.items.length === 1 ? word.one : word.many}</span><span class="purge-count">${group.items.length}</span></label>
        </legend>${rows}
      </fieldset>`;
}

function bodyHtml(groups: readonly PurgeGroup[]): string {
  if (groups.length === 0) {
    return `
      <p class="purge-empty"><strong>Nothing to clean up.</strong> The job uses every Block, Category, Typical, Layer and Layer set it has.</p>
      <div class="dialog-actions"><button type="button" data-purge-cancel>Close</button></div>`;
  }
  return `
      <p class="purge-lead">Nothing in this job uses these. Tick what to delete. Undo brings it back.</p>
      <div class="purge-list">${groups.map(groupHtml).join("")}</div>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-purge-cancel>Cancel</button>
        <button type="button" data-purge-go>Purge</button>
      </div>`;
}

function picksIn(dialog: HTMLElement): PurgePick[] {
  return [...dialog.querySelectorAll<HTMLInputElement>("[data-purge-item]:checked")].map((box) => ({ kind: box.dataset.kind as PurgePick["kind"], id: box.dataset.id ?? "" }));
}

/** Each kind's box shows all, some or none ticked; the button counts what goes. */
function sync(dialog: HTMLElement): void {
  for (const all of dialog.querySelectorAll<HTMLInputElement>("[data-purge-all]")) {
    const boxes = [...dialog.querySelectorAll<HTMLInputElement>(`[data-purge-item][data-kind="${all.dataset.purgeAll}"]`)];
    const on = boxes.filter((box) => box.checked).length;
    all.checked = on === boxes.length;
    all.indeterminate = on > 0 && on < boxes.length;
  }
  const go = dialog.querySelector<HTMLButtonElement>("[data-purge-go]");
  if (!go) return;
  const n = picksIn(dialog).length;
  go.disabled = n === 0;
  go.textContent = n === 0 ? "Purge" : `Purge ${n}`;
}

function run(document: PlotDocument, picks: readonly PurgePick[]): void {
  const host = editHost.peek();
  if (!host || picks.length === 0) return;
  let words: string;
  try {
    words = purgeWords(picks, document, { ...document, ...purgeOn(document, picks) });
  } catch (error) {
    say(error instanceof Error ? error.message : "Plot can't clean up the job", "error");
    return;
  }
  host.run({ type: "purgeUnused", items: picks }, `Deleted ${words}. Undo brings ${picks.length === 1 ? "it" : "them"} back.`);
}

export function openPurge(): void {
  const d = editDesk();
  if (!d) return;
  close();
  const groups = purgeList(d.document);
  const dialog = document.createElement("div");
  dialog.className = "dialog-backdrop";
  dialog.dataset.purge = "";
  dialog.innerHTML = `
    <div class="dialog purge-dialog" role="dialog" aria-modal="true" aria-labelledby="purge-title">
      <h2 id="purge-title">Clean up unused items</h2>${bodyHtml(groups)}
    </div>`;
  document.body.append(dialog);
  open = dialog;
  sync(dialog);
  const apply = (): void => {
    const picks = picksIn(dialog);
    if (picks.length === 0) return;
    close();
    run(d.document, picks);
  };
  dialog.addEventListener("change", (event) => {
    const all = (event.target as HTMLElement).closest<HTMLInputElement>("[data-purge-all]");
    if (all) dialog.querySelectorAll<HTMLInputElement>(`[data-purge-item][data-kind="${all.dataset.purgeAll}"]`).forEach((box) => { box.checked = all.checked; });
    sync(dialog);
  });
  dialog.querySelector("[data-purge-cancel]")?.addEventListener("click", close);
  dialog.querySelector("[data-purge-go]")?.addEventListener("click", apply);
  // Only a press that starts and ends on the backdrop closes it: a press on a row let go outside is no click.
  let downOnBackdrop = false;
  dialog.addEventListener("pointerdown", (event) => { downOnBackdrop = event.target === dialog; });
  dialog.addEventListener("click", (event) => { if (event.target === dialog && downOnBackdrop) close(); });
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) { event.preventDefault(); event.stopPropagation(); if (groups.length) apply(); else close(); }
  });
  dialog.querySelector<HTMLButtonElement>("[data-purge-go], [data-purge-cancel]")?.focus();
}

let installed = false;

/** PURGE typed, and the File menu's row (`[data-open-purge]`). */
export function installPurge(): void {
  if (installed) return;
  installed = true;
  registerCommand({ id: "purge", label: "Clean up unused items", icon: "eraser", alias: "PURGE", words: "purge unused clean up delete unused blocks layers typicals categories layer sets", run: openPurge });
  document.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("[data-open-purge]")) return;
    // The File menu closes through the app's own Escape, sent only while it is open.
    if (document.querySelector(".file-popover:not([hidden])")) window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    openPurge();
  });
}
