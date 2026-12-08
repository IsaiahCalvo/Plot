import { hasNoteRefs, resolveNoteText, resolveRef, type NoteRefHost } from "./note-refs.ts";
import type { Typical } from "./typicals.ts";
import { PLAIN_SEC_N } from "./camera-note.ts";

/**
 * A Typical's notes as its detail page prints them (UI audit 13, Left 6, made by Claude,
 * Isaiah may overrule). Schneider's camera note says "Reference to SEC-N series drawings for
 * mounting type": SEC-N is Schneider's camera schedule pages, and this set names its own. So
 * "SEC-N series drawings" prints this set's N pages ("Sheet N01", "Sheets N01 through N03"), and follows
 * them when they renumber; with no N page it prints plain words. The rest of the sentence keeps
 * Schneider's wording. A `{sheet:...}` reference typed in a Typical's note resolves the same way.
 */

const SCHNEIDER_PAGES = /\bSEC-([A-Z]) series drawings\b/g;

/** What a set with no page in that Section says instead. */
const PLAIN: Record<string, string> = { N: "the Camera Schedule", K: "the Intercom Schedule" };

/** The schedule a Section's pages stand for, found wherever it prints: a short Camera Schedule rides a G page (G07 on the sample school). */
const SCHEDULE_OF: Record<string, string> = { N: "schedule:camera" };

function pagesOf(host: NoteRefHost, letter: string): string {
  // The camera note means the Camera Schedule's pages, not the Storage and Bandwidth page beside them.
  const narrowed = letter === "N" ? { ...host, sections: host.sections.map((section) => (section.letter === "N" ? { ...section, sheets: section.sheets.filter((sheet) => sheet.sheetTable?.kind !== "storage") } : section)) } : host;
  const own = resolveRef(narrowed, "sheets", letter);
  // No page in the Section: the schedule may ride a page of another Section (issue 843: N1's note lost G07).
  const schedule = SCHEDULE_OF[letter];
  const hit = own.ok || !schedule ? own : resolveRef(host, "sheet", schedule);
  // "Sheet N01", not a bare "N01": beside a detail headed "Camera Type N16" it read as a Typical the job lacks (hub, Clifton, 2026-11-12).
  return hit.ok ? `${/[ ,]/.test(hit.text) ? "Pages" : "Page"} ${hit.text}` : PLAIN[letter] ?? `the ${letter} Pages`;
}

export function liveNoteText(host: NoteRefHost, text: string): string {
  const named = text.replace(SCHNEIDER_PAGES, (_all, letter: string) => pagesOf(host, letter));
  return hasNoteRefs(named) ? resolveNoteText(host, named).text : named;
}

/** Schneider's camera note (SE-011 Rev2, SEC-O01, page 95), as liveNoteText prints it with this set's pages. */
const SCHNEIDER_SEC_N = "Reference to SEC-N series drawings for mounting type.";

/**
 * The plain camera note as it prints (blind test 03 round 5, gap 7: "The N details show each way to mount the camera."
 * said nothing on N1 and N2, which draw one mount each). Schneider's note sends you to the Camera Schedule for which of a
 * detail's mounts a camera takes: on a detail that draws two or more, it prints in his words with this set's pages;
 * on a detail that draws one there is nothing to pick, and it prints nothing, as EDC's sets carry no such note.
 */
function plainCameraNote(typical: Typical): string | null {
  const views = typical.wiring?.context?.kind === "ceiling" ? (typical.wiring.context.views?.length ?? 0) : 0;
  return views > 1 ? SCHNEIDER_SEC_N : null;
}

const seen = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical with its notes as they print; the same object when nothing in them points at a page. */
export function withLiveNotes(host: NoteRefHost, typical: Typical): Typical {
  const notes = typical.notes.flatMap((note) => {
    const said = note === PLAIN_SEC_N ? plainCameraNote(typical) : note;
    return said === null ? [] : [liveNoteText(host, said)];
  });
  if (notes.length === typical.notes.length && notes.every((note, at) => note === typical.notes[at])) return typical;
  // The same words give the same object, so the drawing's cache (typical-drawing.ts) still holds.
  const key = notes.join("\n");
  const was = seen.get(typical);
  if (was?.key === key) return was.out;
  const out = { ...typical, notes };
  seen.set(typical, { key, out });
  return out;
}
