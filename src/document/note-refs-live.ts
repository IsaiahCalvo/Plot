import { refChoices, type RefChoice } from "./note-ref-choices.ts";
import type { NoteRefHost } from "./note-refs.ts";
import { allSheets, drawingNumber } from "./sheet.ts";

/**
 * "Make page numbers live" (slice 15 leftover): a note typed before live
 * references says "See C01 for the riser". When C01 is the riser today, the
 * typed number becomes `{sheet:riser}`, so it follows the next renumber.
 *
 * A typed number is certain when exactly one page Plot can name prints it, or
 * when several do and the note's own words name just one of them ("riser",
 * "MDF", "A1"). Anything else is asked: he picks which page it means.
 *
 * Only a number a cue word points at is a page (bughunt 33): "See C01",
 * "Refer to G02", "on L01", "Sheet K02", and the ones listed after it ("See
 * K02 and L01"). "Patch at rack A01" names a rack, not the cover. Schneider
 * writes "See SEC-L01 through SEC-L05": "SEC-" belongs to the number, so a
 * range with it is one Section, and the live number prints Plot's own "L01".
 */

export type LiveFind = {
  readonly sheetId: string;
  readonly noteId: string;
  /** The note's number, as he sees it. */
  readonly number: number;
  /** What he typed: "C01", or "L01 through L03". */
  readonly typed: string;
  /** Where it sits in the note's text. */
  readonly at: number;
  /** Every page that prints this number now. */
  readonly choices: readonly RefChoice[];
  /** The one it surely means, or null to ask. */
  readonly certain: RefChoice | null;
};

/** One note's new words: the action's payload. */
export type LiveEdit = { readonly sheetId: string; readonly noteId: string; readonly text: string };

const TOKEN = /\{sheets?:[^{}\n]{1,80}\}/g;
const SEC = "(?:\\bSEC-)?";
const RANGE = new RegExp(`${SEC}\\b([A-Z])(\\d{2,3})\\s*(?:through|thru|to|-|–)\\s*${SEC}([A-Z])(\\d{2,3})\\b`, "g");
const NUMBER = new RegExp(`${SEC}\\b([A-Z])(\\d{2,3})\\b`, "g");
/** The words just before a page number: "See", "Refer to", "on", "Sheet". */
const CUE = /(?:^|[^A-Za-z])(?:see(?:\s+also)?|refer(?:\s+to)?|reference\s+to|on|sheets?|drawings?|dwgs?\.?|pages?)\s*:?\s*$/i;
/** What may sit between two numbers of one list: "See K02 and L01", "C01, G02 or G04". */
const JOIN = /^\s*(?:,|;|&|and|or|,\s*and|,\s*or)\s*$/i;

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** True when the note's words name this page: "riser", "MDF", "A1" as whole words. */
function named(text: string, item: RefChoice): boolean {
  return item.names.some((name) => name.trim() !== "" && new RegExp(`(^|[^A-Za-z0-9])${escape(name.trim())}([^A-Za-z0-9]|$)`, "i").test(text));
}

/** The text with every live token blanked, so a number inside one is never matched. */
const outsideTokens = (text: string): string => text.replace(TOKEN, (token) => " ".repeat(token.length));

/**
 * Where each number a cue word points at starts: right after "See" or
 * "on", or after a joiner that follows one ("See K02 and L01", "on L01 through
 * L03 or M01"). A range counts by its first number.
 */
function cuedSpots(text: string): Set<number> {
  const spots = new Set<number>();
  let lastEnd = -1;
  for (const match of text.matchAll(NUMBER)) {
    const start = match.index;
    const between = lastEnd >= 0 ? text.slice(lastEnd, start) : null;
    const rangeEnd = between !== null && /^\s*(?:through|thru|to|-|–)\s*$/i.test(between);
    if (CUE.test(text.slice(0, start)) || (between !== null && (JOIN.test(between) || rangeEnd))) {
      spots.add(start);
      lastEnd = start + match[0].length;
    }
  }
  return spots;
}

/** Every typed page number in every note that a page Plot can name prints now. */
export function findTypedNumbers(host: NoteRefHost): LiveFind[] {
  const choices = refChoices(host).filter((item) => !item.draft);
  const single = choices.filter((item) => item.group !== "Sections");
  const ranges = choices.filter((item) => item.group === "Sections");
  const out: LiveFind[] = [];
  for (const sheet of allSheets(host)) {
    for (const note of sheet.notes?.notes ?? []) {
      let text = outsideTokens(note.text);
      const base = { sheetId: sheet.id, noteId: note.id, number: note.number };
      const cued = cuedSpots(text);
      for (const match of text.matchAll(RANGE)) {
        if (match[1] !== match[3] || !cued.has(match.index)) continue;
        const shown = `${match[1]}${match[2]} through ${match[3]}${match[4]}`;
        const hit = ranges.find((item) => item.prints === shown);
        if (!hit) continue;
        out.push({ ...base, typed: match[0], at: match.index, choices: [hit], certain: hit });
        text = text.slice(0, match.index) + " ".repeat(match[0].length) + text.slice(match.index + match[0].length);
      }
      for (const match of text.matchAll(NUMBER)) {
        if (!cued.has(match.index)) continue;
        const hits = single.filter((item) => item.prints === `${match[1]}${match[2]}`);
        if (hits.length === 0) continue;
        const sure = hits.length === 1 ? hits : hits.filter((item) => named(note.text, item));
        out.push({ ...base, typed: match[0], at: match.index, choices: hits, certain: sure.length === 1 ? sure[0]! : null });
      }
    }
  }
  return out.sort((a, b) => a.sheetId.localeCompare(b.sheetId) || a.number - b.number || a.at - b.at);
}

/** The new words of each note, with each find put in as the token picked for it. */
export function liveEdits(host: NoteRefHost, picks: readonly { find: LiveFind; token: string }[]): LiveEdit[] {
  const byNote = new Map<string, { sheetId: string; noteId: string; picks: { find: LiveFind; token: string }[] }>();
  for (const pick of picks) {
    const key = `${pick.find.sheetId}/${pick.find.noteId}`;
    const entry = byNote.get(key) ?? { sheetId: pick.find.sheetId, noteId: pick.find.noteId, picks: [] };
    entry.picks.push(pick);
    byNote.set(key, entry);
  }
  const edits: LiveEdit[] = [];
  for (const entry of byNote.values()) {
    const note = allSheets(host).find((sheet) => sheet.id === entry.sheetId)?.notes?.notes.find((item) => item.id === entry.noteId);
    if (!note) continue;
    let text = note.text;
    // From the end back, so an earlier spot keeps its place.
    for (const pick of [...entry.picks].sort((a, b) => b.find.at - a.find.at)) {
      if (text.slice(pick.find.at, pick.find.at + pick.find.typed.length) !== pick.find.typed) continue;
      text = text.slice(0, pick.find.at) + pick.token + text.slice(pick.find.at + pick.find.typed.length);
    }
    if (text !== note.text) edits.push({ sheetId: entry.sheetId, noteId: entry.noteId, text });
  }
  return edits;
}

/** The certain finds as edits, and the rest to ask about. */
export function makeLivePlan(host: NoteRefHost): { edits: LiveEdit[]; made: LiveFind[]; ask: LiveFind[] } {
  const finds = findTypedNumbers(host);
  const made = finds.filter((find) => find.certain);
  const ask = finds.filter((find) => !find.certain);
  return { edits: liveEdits(host, made.map((find) => ({ find, token: find.certain!.token }))), made, ask };
}

/** A page by name in a sentence: "the riser", "Typical A1", "the MDF wall layout". */
export function choiceName(choice: RefChoice): string {
  if (choice.group === "Typicals") return choice.label;
  if (choice.group === "Riser") return "the riser";
  if (choice.token === "{sheet:cover}") return "the cover";
  return `the ${choice.label}`;
}

/** What one change says, by writing-rules.md: "Keynote 3 on B01: C01 now follows the riser." */
export function liveMadeWords(find: LiveFind, choice: RefChoice | null = find.certain): string {
  return `Keynote ${find.number} on ${drawingNumber(find.sheetId)}: ${find.typed} now follows ${choice ? choiceName(choice) : "its page"}.`;
}

/** What an asked one says: "Keynote 4 on B01 says L01. Which page do you mean?" */
export function liveAskWords(find: LiveFind): string {
  return `Keynote ${find.number} on ${drawingNumber(find.sheetId)} says ${find.typed}. Which page do you mean?`;
}
