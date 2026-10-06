import type { PlotAction, PlotDocument } from "../document/model.ts";
import { ATTACHMENT_TITLE_MAX, attachmentsOf, frontOf, type Attachment } from "../document/front-matter.ts";
import { readAttachmentFile } from "../document/print-attachments.ts";
import { icon } from "./icons.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * The Drawing List's Attached rows on its right panel (slice 19): an outside
 * document he lists by name (a maker's cut sheets, a fire alarm narrative),
 * printed as "Attached", off the Sheet count, with no title block. A PDF he
 * attaches to a row goes at the end of a whole-set Issue.
 */

type Edit = { action: PlotAction; done: string };

const edit = (index: number, attachment: Attachment | null, done: string): Edit => ({ action: { type: "editFront", edit: { field: "attachment", index, attachment } }, done });

/** The picker is the button itself, as Import picture is: a click or a key on it opens the chooser. */
function fileButton(index: number, isNew: boolean, has: boolean): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  const words = has ? "Replace PDF" : "Attach PDF";
  const label = isNew ? "Attach a PDF as a new row" : `${words} for attachment ${index + 1}`;
  return `<label class="pp-btn fp-attach-file">${icon("file", 14)}${words}<input type="file" accept=".pdf,application/pdf" data-front-attach-file="${index}"${isNew ? " data-attach-new" : ""} aria-label="${label}" ${off} /></label>`;
}

function rowHtml(item: Attachment, index: number): string {
  const off = ppKit.canEdit() ? "" : "disabled";
  const name = ppKit.input({ edit: "front-attach-title", value: item.title, label: `Attachment ${index + 1}: its name on the Drawing List`, data: `data-attach-index="${index}" maxlength="${ATTACHMENT_TITLE_MAX}"` });
  const remove = `<button type="button" class="icon-btn fp-move" data-front-attach-remove="${index}" aria-label="Take ${ppKit.esc(item.title)} off the Drawing List" title="Take it off the Drawing List" ${off}>${icon("x", 14)}</button>`;
  const file = item.file;
  const pages = file ? `${file.pages} page${file.pages === 1 ? "" : "s"}` : "";
  // The PDF is its own file beside the job file (attachment-store.ts); the job only names it.
  const kept = file?.fileName ? ` It is ${ppKit.esc(file.fileName)} in the job folder.` : "";
  const what = !file
    ? `<p class="pp-note fp-attach-pdf">No PDF. The Drawing List lists it, and nothing prints for it.</p>`
    : !file.bytesBase64
      ? `<p class="pp-note is-warn fp-attach-pdf" data-attach-missing title="${ppKit.esc(file.fileName ?? file.name)}">${ppKit.esc(file.fileName ?? file.name)} is not in the job folder, so nothing prints for it. Put it back beside the job file, or attach the PDF again.</p>`
      : `<p class="pp-note fp-attach-pdf" title="${ppKit.esc(file.name)}">${ppKit.esc(file.name)} · ${pages}. It prints at the end of the Issue.${kept}</p>`;
  const drop = file ? `<button type="button" class="pp-btn" data-front-attach-drop="${index}" ${off}>Remove PDF</button>` : "";
  return `<div class="fp-attach" data-front-attach="${index}"><div class="pp-row fp-rfi-wide"><div class="pp-val"><div class="fp-rfi-words">${name}${remove}</div></div></div>${what}<div class="pp-actions">${fileButton(index, false, Boolean(file))}${drop}</div><p class="pp-note is-warn fp-attach-why" data-attach-why hidden></p></div>`;
}

/** The section's rows: each attachment, then an empty row that adds the next. */
export function attachPanelHtml(document: PlotDocument): string {
  installAttachFiles();
  shownDocument = document;
  const list = attachmentsOf(frontOf(document));
  const note = list.length === 0
    ? `<p class="pp-note">List an outside document, like the maker's cut sheets. It prints as Attached on the Drawing List, off the Sheet count.</p>`
    : `<p class="pp-note">${list.length} ${list.length === 1 ? "document prints" : "documents print"} as Attached on the Drawing List, off the Sheet count.</p>`;
  const name = ppKit.input({ edit: "front-attach-title", value: "", label: "New attachment: its name. Enter adds it", placeholder: "Manufacturer cut sheets", data: `data-attach-index="${list.length}" data-attach-new maxlength="${ATTACHMENT_TITLE_MAX}"` });
  const add = `<div class="fp-attach" data-front-attach="${list.length}">${ppKit.row("New", name)}<div class="pp-actions">${fileButton(list.length, true, false)}</div><p class="pp-note is-warn fp-attach-why" data-attach-why hidden></p></div>`;
  return `${note}${list.map(rowHtml).join("")}${add}`;
}

/** Remove a row, or take its PDF off. */
export function attachClickAction(target: Element): Edit | null {
  const el = target.closest<HTMLElement>("[data-front-attach-remove], [data-front-attach-drop]");
  if (!el) return null;
  const list = listNow();
  if (el.dataset.frontAttachRemove !== undefined) {
    const index = Number(el.dataset.frontAttachRemove);
    return edit(index, null, `${list[index]?.title ?? "The attachment"} is off the Drawing List`);
  }
  const index = Number(el.dataset.frontAttachDrop);
  const item = list[index];
  return item ? edit(index, { title: item.title }, `The PDF is off ${item.title}. Its row stays.`) : null;
}

/** A typed name: renames a row, or adds one from the empty row. `undefined` when the field is not one of these. */
export function attachFieldAction(field: HTMLInputElement): Edit | string | null | undefined {
  if (field.dataset.ppEdit !== "front-attach-title") return undefined;
  const index = Number(field.dataset.attachIndex);
  const title = field.value.replace(/\s+/g, " ").trim();
  if (field.hasAttribute("data-attach-new")) return title ? edit(index, { title }, `${title} is on the Drawing List as Attached`) : null;
  const was = listNow()[index];
  if (!was) return null;
  if (!title) return "Type a name. To take the row off, press the x beside it";
  return edit(index, { ...was, title }, "Attachment renamed");
}

/** The job the panel last drew, for the clicks and the file picker. */
let shownDocument: PlotDocument | null = null;
const listNow = (): readonly Attachment[] => (shownDocument ? attachmentsOf(frontOf(shownDocument)) : []);

/** Once: a picked PDF is read, counted and attached, or the row says why not. */
function installAttachFiles(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotAttachFiles) return;
  marks.__plotAttachFiles = true;
  window.document.addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || field.dataset.frontAttachFile === undefined) return;
    const picked = field.files?.[0];
    if (!picked) return;
    const index = Number(field.dataset.frontAttachFile);
    const box = field.closest("[data-front-attach]");
    const isNew = field.hasAttribute("data-attach-new");
    const typed = box?.querySelector<HTMLInputElement>('[data-pp-edit="front-attach-title"]')?.value.replace(/\s+/g, " ").trim() ?? "";
    void picked.arrayBuffer().then(async (buffer) => {
      const file = await readAttachmentFile(picked.name, new Uint8Array(buffer));
      field.value = "";
      const why = box?.querySelector<HTMLElement>("[data-attach-why]");
      if (typeof file === "string") {
        if (why) {
          why.textContent = file;
          why.hidden = false;
        }
        return;
      }
      const was = listNow()[index];
      const title = (isNew ? typed : was?.title) || picked.name.replace(/\.pdf$/i, "").trim() || "Attachment";
      const pages = `${file.pages} page${file.pages === 1 ? "" : "s"}`;
      const done = isNew ? `${title} is on the Drawing List. Its ${pages} print at the end of the Issue.` : `${title} has a new PDF: ${pages} at the end of the Issue.`;
      panelAction.peek()?.(edit(index, { title, file }, done).action, done);
    });
  });
}
