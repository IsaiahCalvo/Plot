import type { PlotDocument } from "../document/model.ts";
import { nextIssueNumber, type IssueRecord } from "../document/front-actions.ts";
import { frontOf } from "../document/front-matter.ts";
import { revisionDate } from "../document/revisions.ts";
import { pastCloudsFixWords, pastCloudsText, type PastClouds } from "../document/cloud-delta.ts";
import { editedTypicalsText, type EditedTypical } from "../document/typical-marks.ts";
import { newDeviceCloudsText, replacedPlansText, type NewDeviceClouds } from "../document/new-device-clouds.ts";

/**
 * The Issue dialog's revision fields (front-of-set decision 5): issuing the
 * set records it, so the Drawing List gets its X column and every title block
 * its revision row. He can switch it off for a check print.
 */

export type RecordFields = {
  readonly record: boolean;
  readonly revNumber: string;
  readonly revDate: string;
  readonly revDescription: string;
  readonly revBasis: string;
  readonly revBy: string;
};

export function recordDefaults(document: PlotDocument, now: Date = new Date()): RecordFields {
  const issues = document.issues ?? [];
  // A revision added by hand and not issued yet is the one this Issue sends out (A#15).
  const waiting = issues.at(-1)?.pending ? issues.at(-1) : undefined;
  if (waiting) {
    return {
      record: true,
      revNumber: waiting.number,
      revDate: revisionDate(now),
      revDescription: waiting.description,
      revBasis: waiting.basis || frontOf(document).basisLine,
      revBy: waiting.by || issues.at(-2)?.by || "",
    };
  }
  const number = nextIssueNumber(document);
  return {
    record: true,
    revNumber: number,
    revDate: revisionDate(now),
    revDescription: issues.length === 0 ? "Submittal" : `Revision ${number}`,
    revBasis: frontOf(document).basisLine,
    revBy: issues.at(-1)?.by ?? "",
  };
}

export function issueRecordOf(fields: RecordFields): IssueRecord {
  return { number: fields.revNumber, date: fields.revDate, description: fields.revDescription, basis: fields.revBasis, by: fields.revBy };
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const FIELDS: readonly { key: keyof Omit<RecordFields, "record">; attr: string; label: string; placeholder: string }[] = [
  { key: "revNumber", attr: "data-print-rev-number", label: "Revision", placeholder: "0" },
  { key: "revDate", attr: "data-print-rev-date", label: "Date", placeholder: "MM/DD/YY" },
  { key: "revDescription", attr: "data-print-rev-description", label: "Description", placeholder: "Submittal" },
  { key: "revBasis", attr: "data-print-rev-basis", label: "Reflects", placeholder: "Up to Bulletin 8" },
  { key: "revBy", attr: "data-print-rev-by", label: "By", placeholder: "Initials" },
];

/** Clouds that already went out, inside the record fields: they matter only when this issue is recorded. */
function pastCloudsHtml(list: readonly PastClouds[] | undefined, next: string): string {
  if (!list?.length) return "";
  // Laid out as the Sheets group above it: the words, then Show me (the first Sheet named).
  return `<div class="print-warn" role="alert" data-print-past-clouds="${esc(JSON.stringify(list))}"><p class="p-group">Revision clouds</p><ul><li><span data-print-past-clouds-words>${esc(pastCloudsText(list, next))}</span> <button type="button" class="p-link" data-print-sheet="${esc(list[0]!.sheetId)}">Show me</button> <button type="button" class="p-link" data-print-clouds-set ${next.trim() ? "" : "hidden"}>${esc(pastCloudsFixWords(list, next))}</button> <button type="button" class="p-link" data-print-clouds-off>Take ${list.reduce((sum, item) => sum + item.count, 0) === 1 ? "it" : "them"} off</button></li></ul></div>`;
}

/** New Devices with no cloud: the count, the way to them, and one button that clouds them all as this revision. */
export type NewClouds = { readonly last: string; readonly list: readonly NewDeviceClouds[]; readonly plans?: readonly { readonly sheetId: string; readonly number: string }[]; readonly typicals?: readonly EditedTypical[] };

function newCloudsHtml(fresh: NewClouds | undefined, next: string): string {
  const plans = fresh?.plans ?? [];
  const typicals = fresh?.typicals ?? [];
  if (!fresh || (fresh.list.length === 0 && plans.length === 0 && typicals.length === 0)) return "";
  const total = fresh.list.reduce((sum, item) => sum + item.count, 0);
  const devices = fresh.list.length === 0 ? "" : `<li><span>${esc(newDeviceCloudsText(fresh.list, fresh.last))}</span> <button type="button" class="p-link" data-print-sheet="${esc(fresh.list[0]!.sheetId)}">Show me</button> <button type="button" class="p-link" data-print-clouds-new data-print-clouds-new-one="${total === 1 ? "1" : ""}" ${next.trim() ? "" : "hidden"}>${esc(newCloudsFixWords(total === 1, next))}</button></li>`;
  // A replaced plan is named, not clouded: the whole background changed, and the Description is where a set says so.
  const replaced = plans.length === 0 ? "" : `<li data-print-new-plans><span>${esc(replacedPlansText(plans, fresh.last))}</span> <button type="button" class="p-link" data-print-sheet="${esc(plans[0]!.sheetId)}">Show me</button></li>`;
  // An edited Typical is named the same way: its whole column is the change.
  const edited = typicals.length === 0 ? "" : `<li data-print-new-typicals><span>${esc(editedTypicalsText(typicals, fresh.last))}</span> <button type="button" class="p-link" data-print-sheet="${esc(typicals[0]!.sheetId)}">Show me</button></li>`;
  return `<div class="print-warn" role="alert" data-print-new-clouds><p class="p-group">${fresh.list.some((item) => item.kinds) || plans.length > 0 || typicals.length > 0 ? "Changed" : "New"} since revision ${esc(fresh.last)}</p><ul>${devices}${replaced}${edited}</ul></div>`;
}

function newCloudsFixWords(one: boolean, next: string): string {
  return `Cloud ${one ? "it" : "them"} as revision ${next.trim()}`;
}

/** The Description Plot fills in for a later revision; it follows the number he types until he types his own. */
function autoDescription(number: string): string {
  return `Revision ${number}`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * "12/06/26" spelled out as "Dec 6, 2026" beside the Date field: the title block prints MM/DD/YY, as EDC's sheets do,
 * and the words say which day that is (#721). Anything else reads as nothing.
 */
export function dateWords(typed: string): string {
  const match = /^\s*(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\s*$/.exec(typed);
  if (!match) return "";
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = match[3]!.length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return "";
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export function recordHtml(fields: RecordFields, disabled: string, pastClouds?: readonly PastClouds[], fileStem = "Job", newClouds?: NewClouds): string {
  const auto = fields.revNumber.trim() !== "" && fields.revDescription === autoDescription(fields.revNumber.trim());
  const rows = FIELDS.map(
    (field) => `
      <label class="p-row"><span class="p-label">${field.label}</span>
        <span class="p-field${field.key === "revDate" ? " has-unit" : ""}"><input class="p-input" data-kind="${field.key === "revDate" ? "date" : field.key === "revNumber" ? "code" : "name"}" ${field.attr}${field.key === "revDescription" && auto ? " data-print-rev-auto" : ""} type="text" spellcheck="false" autocomplete="off" value="${esc(fields[field.key])}" placeholder="${esc(field.placeholder)}" aria-label="${esc(field.label)}" ${disabled} />${field.key === "revDate" ? `<span class="pp-unit" data-print-rev-date-words>${esc(dateWords(fields.revDate))}</span>` : ""}</span>
      </label>`,
  ).join("");
  return `
    <div class="print-record">
      <label class="p-row p-check"><input type="checkbox" data-print-record ${fields.record ? "checked" : ""} ${disabled} /><span>Record this issue in the Drawing List and title blocks</span></label>
      <div class="print-record-fields" ${fields.record ? "" : "hidden"}>${rows}
        <p class="p-note">The PDF takes the revision in its name, like "${esc(fileStem)} Rev <span data-print-rev-hint>${esc(fields.revNumber.trim() || "0")}</span>.pdf", so it never takes the place of an older one.</p>
        ${pastCloudsHtml(pastClouds, fields.revNumber)}
        ${newCloudsHtml(newClouds, fields.revNumber)}
      </div>
    </div>`;
}

export function readRecordFields(root: ParentNode): Partial<RecordFields> {
  const out: Record<string, string | boolean> = {};
  const box = root.querySelector<HTMLInputElement>("[data-print-record]");
  if (box) out.record = box.checked;
  for (const field of FIELDS) {
    const input = root.querySelector<HTMLInputElement>(`[${field.attr}]`);
    if (input) out[field.key] = input.value;
  }
  return out as Partial<RecordFields>;
}

/** The fields show only while the box is ticked; no repaint, so typing keeps focus. */
export function bindRecordToggle(root: ParentNode): void {
  const box = root.querySelector<HTMLInputElement>("[data-print-record]");
  const fields = root.querySelector<HTMLElement>(".print-record-fields");
  box?.addEventListener("change", () => {
    if (fields) fields.hidden = !box.checked;
  });
  // The clouds' words name the revision he types.
  const clouds = root.querySelector<HTMLElement>("[data-print-past-clouds]");
  const words = clouds?.querySelector<HTMLElement>("[data-print-past-clouds-words]");
  const hint = root.querySelector<HTMLElement>("[data-print-rev-hint]");
  const description = root.querySelector<HTMLInputElement>("[data-print-rev-description]");
  // Once he types a Description of his own, it stays as he typed it.
  description?.addEventListener("input", () => description.removeAttribute("data-print-rev-auto"));
  const dateField = root.querySelector<HTMLInputElement>("[data-print-rev-date]");
  const dateShown = root.querySelector<HTMLElement>("[data-print-rev-date-words]");
  dateField?.addEventListener("input", () => {
    if (dateShown) dateShown.textContent = dateWords(dateField.value);
  });
  root.querySelector<HTMLInputElement>("[data-print-rev-number]")?.addEventListener("input", (event) => {
    const typed = (event.target as HTMLInputElement).value.trim();
    if (hint) hint.textContent = typed || "0";
    if (description?.hasAttribute("data-print-rev-auto") && typed) description.value = autoDescription(typed);
    const cloudNew = root.querySelector<HTMLElement>("[data-print-clouds-new]");
    if (cloudNew) {
      cloudNew.hidden = !typed;
      cloudNew.textContent = newCloudsFixWords(cloudNew.dataset.printCloudsNewOne === "1", typed);
    }
    if (!clouds || !words) return;
    try {
      const list = JSON.parse(clouds.dataset.printPastClouds ?? "[]") as PastClouds[];
      words.textContent = pastCloudsText(list, (event.target as HTMLInputElement).value);
      const fix = clouds.querySelector<HTMLElement>("[data-print-clouds-set]");
      if (fix) {
        fix.hidden = !typed;
        fix.textContent = pastCloudsFixWords(list, typed);
      }
    } catch {
      // Plot wrote the list; a list it can't read keeps the words it has.
    }
  });
}
