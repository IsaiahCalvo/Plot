import type { PlotDocument } from "./model.ts";
import { isPatchingSheet } from "./patching.ts";
import { isRiserSheet } from "./riser/riser-sheets.ts";
import { isSystemDiagramSheet } from "./system-page/diagram-sheets.ts";
import { isPhotoSheet } from "./photo-page/photo-sheets.ts";
import { isSetScheduleSheet } from "./set-schedules/sheets.ts";
import { drawingNumber, type Sheet } from "./sheet.ts";
import { handWorkOf, plainPage, type HandWork } from "./recipes/generated.ts";
import { wallRidesElsewhere } from "./wall-fields/sheets.ts";

/**
 * Never drop his notes with a page (BUILD-PLAN slice 1). A Sheet Plot draws
 * (a riser, a wall or panel layout, a detail or schedule Sheet) goes when the
 * job no longer needs it: IDF 3 deleted takes its wall layout. When that Sheet
 * holds his own work (Shapes, Text boxes, a Notes frame, Markers, or a title he
 * typed), the step keeps it as a plain Sheet with his work on it, and the
 * reply and a toast say so. Undo takes the whole step back, kept Sheet too.
 */

/** A Sheet Plot draws from the job and drops when the job no longer needs it. */
export function isGeneratedSheet(sheet: Sheet): boolean {
  return sheet.kind === "detail" || isRiserSheet(sheet) || isSystemDiagramSheet(sheet) || isPhotoSheet(sheet) || isSetScheduleSheet(sheet) || isPatchingSheet(sheet);
}

// What he put on a Sheet: a typed title is one that differs from the title Plot wrote (recipes/generated.ts).
export { handWorkOf, type HandWork } from "./recipes/generated.ts";

/** "G|wall:<closet id>": a page's mark, so a page that moved to a new number is not taken for a dropped one. */
function markOf(letter: string, sheet: Sheet): string | null {
  return sheet.generated ? `${letter}|${sheet.generated.recipe}|${sheet.generated.key}` : null;
}

function numberOf(id: string): number {
  return Number(/\d+$/.exec(id)?.[0] ?? 0);
}

/**
 * `after` with every generated Sheet the step dropped that held his work put
 * back as a plain Sheet, in its Section at its number. `spare` lists Sheets
 * he deleted himself (Delete Sheet), which go as asked. The same document
 * comes back when nothing was dropped.
 */
export function keepHandWork(before: PlotDocument, after: PlotDocument, spare: ReadonlySet<string> = new Set()): PlotDocument {
  if (before === after || before.sections === after.sections) return after;
  const left = new Set(after.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id)));
  const marks = new Set(after.sections.flatMap((section) => section.sheets.map((sheet) => markOf(section.letter, sheet)).filter(Boolean)));
  // A riser page whose key moved with what it shows (riser-sheets.ts byWhatTheyShowed) carries his title to its new key.
  const moved = new Set(after.sections.flatMap((section) => section.sheets.map((sheet) => (sheet.generated ? `${section.letter}|${sheet.generated.recipe}|${sheet.generated.title}|${sheet.titleBlock.drawingTitle}` : "")).filter(Boolean)));
  let sections = after.sections;
  for (const section of before.sections) {
    for (const sheet of section.sheets) {
      if (left.has(sheet.id) || spare.has(sheet.id) || !isGeneratedSheet(sheet) || !handWorkOf(sheet)) continue;
      // A page that only moved to a new number (its key still drawn) is not dropped.
      if (marks.has(markOf(section.letter, sheet))) continue;
      if (sheet.generated && moved.has(`${section.letter}|${sheet.generated.recipe}|${sheet.generated.title}|${sheet.titleBlock.drawingTitle}`)) continue;
      // A closet's wall set beside its neighbour's still prints: a title typed on its old page keeps no blank draft.
      if (handWorkOf(sheet) === "title" && wallRidesElsewhere(after as never, sheet)) continue;
      // Its id is free: a Sheet is dropped only when no Sheet in `after` has its id.
      const id = sheet.id;
      // Only a typed title on it: nothing else to print, so it waits off the issued set.
      const kept = handWorkOf(sheet) === "title" ? { ...plainPage(sheet, id), inSet: false as const } : plainPage(sheet, id);
      left.add(id);
      const has = sections.some((one) => one.letter === section.letter);
      sections = has
        ? sections.map((one) => {
            if (one.letter !== section.letter) return one;
            const at = one.sheets.findIndex((other) => other.id.startsWith(section.letter) && numberOf(other.id) > numberOf(id));
            const sheets = at < 0 ? [...one.sheets, kept] : [...one.sheets.slice(0, at), kept, ...one.sheets.slice(at)];
            return { ...one, sheets };
          })
        : [...sections, { ...section, sheets: [kept] }];
    }
  }
  return sections === after.sections ? after : { ...after, sections };
}

/** A Sheet the step kept as plain: Plot drew it before the step, and now it is his. */
export type KeptSheet = { readonly id: string; readonly was: string; readonly work: HandWork };

/**
 * The Sheets a step kept, read from the two documents alone, so the command
 * line's reply and the desk's toast say the same thing: a generated Sheet
 * with his work before the step that is a plain Sheet at the same number after.
 */
export function keptSheets(before: PlotDocument, after: PlotDocument): KeptSheet[] {
  if (before === after || before.sections === after.sections) return [];
  const now = new Map(after.sections.flatMap((section) => section.sheets.map((sheet) => [sheet.id, sheet] as const)));
  const out: KeptSheet[] = [];
  for (const sheet of before.sections.flatMap((section) => section.sheets)) {
    const work = isGeneratedSheet(sheet) ? handWorkOf(sheet) : null;
    const same = now.get(sheet.id);
    if (work && same && !isGeneratedSheet(same)) out.push({ id: same.id, was: sheet.id, work });
  }
  return out;
}

function list(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? "";
  return `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

/** What the step took away that the kept pages showed: "IDF 3", "ACP-1-02". Empty when nothing plain to name. */
function goneWords(before: PlotDocument, after: PlotDocument): string[] {
  const closets = new Set((after.closets ?? []).map((closet) => closet.id));
  const goneClosets = (before.closets ?? []).filter((closet) => !closets.has(closet.id)).map((closet) => closet.name);
  if (goneClosets.length > 0) return goneClosets;
  const devices = new Set(after.devices.map((device) => device.id));
  const goneDevices = before.devices.filter((device) => !devices.has(device.id)).map((device) => device.name);
  return goneDevices.length > 0 && goneDevices.length <= 3 ? goneDevices : [];
}

/**
 * The step's words for what it kept, or null: "IDF 3 is gone. G06 had your
 * notes, so Plot kept it as a plain Sheet." (generated-pages.md, rule 4).
 */
export function keptWords(before: PlotDocument, after: PlotDocument): string | null {
  const kept = keptSheets(before, after);
  if (kept.length === 0) return null;
  const gone = goneWords(before, after);
  const one = kept.length === 1;
  const lead = gone.length === 0 ? "" : `${list(gone)} ${gone.length === 1 ? "is" : "are"} gone. `;
  const pages = list(kept.map((item) => drawingNumber(item.was)));
  const what = kept.some((item) => item.work === "notes") ? "your notes" : one ? "your title" : "your titles";
  const why = gone.length === 0 ? `Plot no longer draws ${pages}. ${one ? "It" : "They"} had ${what}` : `${pages} had ${what}`;
  const draft = kept.every((item) => item.work === "title") ? `, off the issued set, as ${one ? "it has" : "they have"} nothing else to print` : "";
  return `${lead}${why}, so Plot kept ${one ? "it as a plain Sheet" : "them as plain Sheets"}${draft}.`;
}
