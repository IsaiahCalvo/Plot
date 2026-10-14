import type { PlotDocument } from "../document/model.ts";
import { nextIssueNumber, type IssueRecord } from "../document/front-actions.ts";
import { frontOf } from "../document/front-matter.ts";
import { revisionDate } from "../document/revisions.ts";
import { pastCloudsText, type PastClouds } from "../document/cloud-delta.ts";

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
  return `<div class="print-warn" role="alert" data-print-past-clouds="${esc(JSON.stringify(list))}"><p class="p-group">Revision clouds</p><ul><li><span data-print-past-clouds-words>${esc(pastCloudsText(list, next))}</span> <button type="button" class="p-link" data-print-sheet="${esc(list[0]!.sheetId)}">Show me</button></li></ul></div>`;
}

export function recordHtml(fields: RecordFields, disabled: string, pastClouds?: readonly PastClouds[]): string {
  const rows = FIELDS.map(
    (field) => `
      <label class="p-row"><span class="p-label">${field.label}</span>
        <span class="p-field"><input class="p-input" ${field.attr} type="text" spellcheck="false" autocomplete="off" value="${esc(fields[field.key])}" placeholder="${esc(field.placeholder)}" aria-label="${esc(field.label)}" ${disabled} /></span>
      </label>`,
  ).join("");
  return `
    <div class="print-record">
      <label class="p-row p-check"><input type="checkbox" data-print-record ${fields.record ? "checked" : ""} ${disabled} /><span>Record this issue in the Drawing List and title blocks</span></label>
      <div class="print-record-fields" ${fields.record ? "" : "hidden"}>${rows}
        <p class="p-note">The PDF takes the revision in its name, like "Job Rev ${esc(fields.revNumber || "0")}.pdf". Older ones stay in the job folder.</p>
        ${pastCloudsHtml(pastClouds, fields.revNumber)}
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
  root.querySelector<HTMLInputElement>("[data-print-rev-number]")?.addEventListener("input", (event) => {
    if (!clouds || !words) return;
    try {
      words.textContent = pastCloudsText(JSON.parse(clouds.dataset.printPastClouds ?? "[]") as PastClouds[], (event.target as HTMLInputElement).value);
    } catch {
      // Plot wrote the list; a list it can't read keeps the words it has.
    }
  });
}
