import type { PlotAction, PlotDocument } from "../document/model.ts";
import { frontOf, rfisOf } from "../document/front-matter.ts";
import { icon } from "./icons.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * The Pending RFI Log's rows on the Drawing List panel (UI audit 5): each RFI
 * as its GC number, its SE number and what it asks, typed in place, and one
 * empty row that adds the next. The printed log keeps blank rows under them.
 */

type Edit = { action: PlotAction; done: string };

function rfiFields(index: number, rfi: { gc: string; se: string; description: string }, isNew: boolean): string {
  const data = `data-rfi-index="${index}"${isNew ? " data-rfi-new" : ""}`;
  const gc = ppKit.input({ edit: "front-rfi-gc", value: rfi.gc, label: isNew ? "New RFI: the GC's number" : `RFI ${index + 1}: the GC's number`, placeholder: "GC no.", data });
  const se = ppKit.input({ edit: "front-rfi-se", value: rfi.se, label: isNew ? "New RFI: your number" : `RFI ${index + 1}: your number`, placeholder: "Your no.", data });
  // The words grow a line at a time as you type (UI audit 6): a one-line field showed only a long RFI's tail.
  const words = ppKit.area({ edit: "front-rfi-description", value: rfi.description, label: isNew ? "New RFI: what it asks. Enter adds it" : `RFI ${index + 1}: what it asks`, placeholder: isNew ? "What it asks" : "", data });
  const off = ppKit.canEdit() ? "" : "disabled";
  const remove = isNew ? "" : `<button type="button" class="icon-btn fp-move" data-front-rfi-remove="${index}" aria-label="Remove RFI ${index + 1}" title="Remove this RFI" ${off}>${icon("x", 14)}</button>`;
  const label = isNew ? "New RFI" : `RFI ${index + 1}`;
  return `<div class="fp-rfi" data-front-rfi="${index}">${ppKit.row(label, `<div class="pp-pair">${gc}${se}</div>`)}<div class="pp-row fp-rfi-wide" data-tall><div class="pp-val"><div class="fp-rfi-words">${words}${remove}</div></div></div></div>`;
}

/** The section's rows. */
export function rfiPanelHtml(document: PlotDocument): string {
  const list = rfisOf(frontOf(document));
  const note = list.length === 0
    ? `<p class="pp-note">No RFIs yet. Type one below and it prints on the Pending RFI Log.</p>`
    : `<p class="pp-note">${list.length} ${list.length === 1 ? "RFI prints" : "RFIs print"} on the Pending RFI Log.</p>`;
  return `${note}${list.map((rfi, index) => rfiFields(index, rfi, false)).join("")}${fieldsNew(list.length)}`;
}

const fieldsNew = (index: number): string => rfiFields(index, { gc: "", se: "", description: "" }, true);

/** A click on an RFI's remove button. */
export function rfiClickAction(target: Element): Edit | null {
  const el = target.closest<HTMLElement>("[data-front-rfi-remove]");
  if (!el) return null;
  const index = Number(el.dataset.frontRfiRemove);
  return { action: { type: "editFront", edit: { field: "rfi", index, rfi: null } }, done: `RFI ${index + 1} removed` };
}

/** A typed RFI field: the row's three fields as one edit. A new row waits for its words. */
export function rfiFieldAction(field: HTMLInputElement | HTMLTextAreaElement): Edit | null | undefined {
  const name = field.dataset.ppEdit ?? "";
  if (!name.startsWith("front-rfi-")) return undefined;
  const index = Number(field.dataset.rfiIndex);
  const box = field.closest("[data-front-rfi]");
  // The printed log keeps an RFI on one line, so a typed line break reads as a space.
  const value = (part: string): string => box?.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-pp-edit="front-rfi-${part}"]`)?.value.replace(/\s+/g, " ").trim() ?? "";
  const rfi = { gc: value("gc"), se: value("se"), description: value("description") };
  const isNew = field.hasAttribute("data-rfi-new");
  // A new row adds once its words are typed, so tabbing from GC to SE does not add half an RFI.
  if (isNew && (!rfi.description || name !== "front-rfi-description")) return null;
  const blank = !rfi.gc && !rfi.se && !rfi.description;
  return { action: { type: "editFront", edit: { field: "rfi", index, rfi: blank ? null : rfi } }, done: isNew ? "RFI added to the log" : blank ? `RFI ${index + 1} removed` : "RFI changed" };
}
