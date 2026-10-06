import { typicalSheetOf } from "./detail-sheets.ts";
import type { Device } from "./device.ts";
import { frontSheetOf } from "./front-sheets.ts";
import { allSheets, drawingNumber, type Sheet } from "./sheet.ts";
import { typicalCode, type Typical } from "./typicals.ts";

/**
 * Live references in notes (BUILD-PLAN slice 15, legend-notes.md): a note
 * keeps `{sheet:riser}` as typed and prints the riser's current number, so
 * renumbering never leaves "See C01" pointing at a page that moved. Read at
 * draw and print time; the note itself stores the token.
 *
 * - `{sheet:riser}`, `{sheet:legend}`, `{sheet:cover}`, `{sheet:list}`: that page.
 * - `{sheet:typical:A1}`: the detail Sheet that draws Typical A1.
 * - `{sheet:wall:MDF}`: the wall layout of the closet named MDF.
 * - `{sheet:<page key>}`: any page Plot draws, by what it shows (`riser:2`, `schedule:cable:1`).
 * - `{sheets:L}`: every Sheet of Section L, "L01 through L05".
 *
 * A reference to nothing prints plain words ("the riser") and is listed by
 * `noteRefProblems`, so the Notes pane, the CLI and Issue can say so.
 */

export type NoteRefHost = {
  readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[];
  readonly typicals?: readonly Typical[];
  readonly devices?: readonly Device[];
  readonly closets?: readonly { readonly id: string; readonly name: string }[];
};

/** Pages a set may simply not have yet; their plain words ("the riser") stand in without a warning. */
const NAMED_PAGES = new Set(["riser", "legend", "cover", "list", "drawing list"]);

const TOKEN = /\{(sheets?):([^{}\n]{1,80})\}/g;

export function hasNoteRefs(text: string): boolean {
  TOKEN.lastIndex = 0;
  return TOKEN.test(text);
}

const bySetOrder = (host: NoteRefHost, test: (sheet: Sheet) => boolean): Sheet | undefined => allSheets(host).find(test);

/** The Sheet one `{sheet:...}` names, or undefined. */
function sheetFor(host: NoteRefHost, what: string): Sheet | undefined {
  const key = what.trim();
  const lower = key.toLowerCase();
  if (lower === "riser") return bySetOrder(host, (sheet) => sheet.kind === "riser" || sheet.generated?.recipe === "riser");
  if (lower === "legend" || lower === "cover") return frontSheetOf(host.sections, lower);
  if (lower === "list" || lower === "drawing list") return frontSheetOf(host.sections, "drawingList") ?? frontSheetOf(host.sections, "legend");
  const typical = /^typical:(.+)$/i.exec(key);
  if (typical && host.typicals && host.devices) {
    const code = typical[1]!.trim().toUpperCase();
    const found = host.typicals.find((item) => typicalCode(item).toUpperCase() === code);
    const id = found ? typicalSheetOf({ typicals: host.typicals, devices: host.devices, sections: host.sections as never }, found.id) : null;
    return id ? allSheets(host).find((sheet) => sheet.id === id) : undefined;
  }
  const wall = /^wall:(.+)$/i.exec(key);
  if (wall) {
    const name = wall[1]!.trim().toLowerCase();
    const closet = host.closets?.find((item) => item.name.trim().toLowerCase() === name || item.id === wall[1]!.trim());
    if (closet) return bySetOrder(host, (sheet) => sheet.generated?.key === `wall:${closet.id}`);
  }
  return bySetOrder(host, (sheet) => sheet.generated?.key === key);
}

/** The words a reference to nothing prints: "the riser", "the A1 detail". */
function plainWords(what: string): string {
  const key = what.trim();
  const lower = key.toLowerCase();
  if (lower === "riser") return "the riser";
  if (lower === "legend") return "the Legend";
  if (lower === "cover") return "the cover";
  if (lower === "list" || lower === "drawing list") return "the Drawing List";
  const typical = /^typical:(.+)$/i.exec(key);
  if (typical) return `the ${typical[1]!.trim().toUpperCase()} detail`;
  const wall = /^wall:(.+)$/i.exec(key);
  if (wall) return `the ${wall[1]!.trim()} wall layout`;
  return "the drawing";
}

/** One reference as it prints, and whether it found its page. */
export function resolveRef(host: NoteRefHost, kind: "sheet" | "sheets", what: string): { text: string; ok: boolean } {
  if (kind === "sheets") {
    const letter = what.trim().toUpperCase();
    const sheets = host.sections.find((section) => section.letter.toUpperCase() === letter)?.sheets ?? [];
    if (sheets.length === 0) return { text: `the ${letter} Sheets`, ok: false };
    const first = drawingNumber(sheets[0]!.id);
    const last = drawingNumber(sheets[sheets.length - 1]!.id);
    return { text: first === last ? first : `${first} through ${last}`, ok: true };
  }
  const sheet = sheetFor(host, what);
  return sheet ? { text: drawingNumber(sheet.id), ok: true } : { text: plainWords(what), ok: false };
}

/** A note's words as they print, and the references in it that found nothing. */
export function resolveNoteText(host: NoteRefHost, text: string): { text: string; bad: string[] } {
  const bad: string[] = [];
  const out = text.replace(TOKEN, (token, kind: string, what: string) => {
    const hit = resolveRef(host, kind === "sheets" ? "sheets" : "sheet", what);
    // "See the riser" reads right before a job has one (general note 3 on a new plan): only a named item that is missing is a problem.
    if (!hit.ok && !(kind === "sheet" && NAMED_PAGES.has(what.trim().toLowerCase()))) bad.push(token);
    return hit.text;
  });
  return { text: out, bad };
}

/** A note's words as they print. */
export function noteText(host: NoteRefHost, text: string): string {
  return hasNoteRefs(text) ? resolveNoteText(host, text).text : text;
}

export type NoteRefProblem = { readonly sheetId: string; readonly noteId: string; readonly number: number; readonly token: string };

/** Every reference in every note of the set that finds no page. */
export function noteRefProblems(host: NoteRefHost): NoteRefProblem[] {
  return allSheets(host).flatMap((sheet) =>
    (sheet.notes?.notes ?? []).flatMap((note) => (hasNoteRefs(note.text) ? resolveNoteText(host, note.text).bad.map((token) => ({ sheetId: sheet.id, noteId: note.id, number: note.number, token })) : [])),
  );
}

/** What a problem says, by writing-rules.md. */
export function noteRefProblemWords(problem: NoteRefProblem): string {
  return `Note ${problem.number} on ${drawingNumber(problem.sheetId)} points at ${problem.token}, and the set has no such Sheet. It prints plain words instead.`;
}
