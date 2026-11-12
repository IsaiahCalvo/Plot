import { hasNoteRefs, resolveNoteText, resolveRef, type NoteRefHost } from "./note-refs.ts";
import type { Typical } from "./typicals.ts";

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

function pagesOf(host: NoteRefHost, letter: string): string {
  // The camera note means the Camera Schedule's pages, not the Storage and Bandwidth page beside them.
  const narrowed = letter === "N" ? { ...host, sections: host.sections.map((section) => (section.letter === "N" ? { ...section, sheets: section.sheets.filter((sheet) => sheet.sheetTable?.kind !== "storage") } : section)) } : host;
  const hit = resolveRef(narrowed, "sheets", letter);
  // "Sheet N01", not a bare "N01": beside a detail headed "Camera Type N16" it read as a Typical the job lacks (hub, Clifton, 2026-11-12).
  return hit.ok ? `${/[ ,]/.test(hit.text) ? "Sheets" : "Sheet"} ${hit.text}` : PLAIN[letter] ?? `the ${letter} Sheets`;
}

export function liveNoteText(host: NoteRefHost, text: string): string {
  const named = text.replace(SCHNEIDER_PAGES, (_all, letter: string) => pagesOf(host, letter));
  return hasNoteRefs(named) ? resolveNoteText(host, named).text : named;
}

const seen = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical with its notes as they print; the same object when nothing in them points at a page. */
export function withLiveNotes(host: NoteRefHost, typical: Typical): Typical {
  const notes = typical.notes.map((note) => liveNoteText(host, note));
  if (notes.every((note, at) => note === typical.notes[at])) return typical;
  // The same words give the same object, so the drawing's cache (typical-drawing.ts) still holds.
  const key = notes.join("\n");
  const was = seen.get(typical);
  if (was?.key === key) return was.out;
  const out = { ...typical, notes };
  seen.set(typical, { key, out });
  return out;
}
