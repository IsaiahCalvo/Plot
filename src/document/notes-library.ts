import { RISER_NOTE } from "./general-notes.ts";
import { NOTE_TEXT_MAX } from "./notes.ts";

/**
 * The EDC notes library (BUILD-PLAN slice 15, legend-notes.md): standard
 * notes he drops onto any Sheet by name instead of retyping them. Kept the
 * way the Typicals library is: notes Plot ships, plus what he saved, in a file
 * beside the job folders (`plot-notes-library.json` in the jobs root). A saved
 * note with a shipped note's name replaces it. A note may hold live references
 * ({sheet:riser}, note-refs.ts); they read the job it lands in.
 */

export const NOTES_LIBRARY_KIND = "plot.notes-library" as const;
export const NOTES_LIBRARY_FILE = "plot-notes-library.json";
export const LIBRARY_NAME_MAX = 60;

export type LibraryNote = { readonly name: string; readonly text: string };

export type NotesLibrary = {
  readonly kind: typeof NOTES_LIBRARY_KIND;
  readonly version: 1;
  readonly notes: readonly LibraryNote[];
  readonly updatedAt: string;
};

export class NotesLibraryError extends Error {
  readonly name = "NotesLibraryError";
}

/** EDC's standard notes: Plot's general notes and the ones Schneider's sets repeat (general-notes.md). */
export const BUILTIN_NOTES: readonly LibraryNote[] = [
  { name: "Home runs", text: "Home run each cable to the closet the Cable Schedule names for it. Label both ends with the cable tag." },
  { name: "Mounting heights", text: "Mount each device at the height its typical detail shows, unless noted otherwise." },
  { name: "Riser", text: RISER_NOTE },
  { name: "Field verify", text: "Field verify all existing conditions before you start work." },
  { name: "Door hardware by others", text: "Hold-open devices, door operators and ADA push buttons are furnished and installed by others." },
  { name: "ACP power by others", text: "Each access control panel (ACP) needs 120VAC, by others." },
  { name: "Fire alarm relay by others", text: "Each access control panel (ACP) needs a fire alarm relay, by others." },
  { name: "Cable sleeve", text: "Provide a cable sleeve to protect cables that cross the panel door hinge." },
  { name: "Door details", text: "See {sheets:L} for typical door wiring and installation details." },
];

export function emptyNotesLibrary(): NotesLibrary {
  return { kind: NOTES_LIBRARY_KIND, version: 1, notes: [], updatedAt: "" };
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

function cleanName(name: string): string {
  const one = name.replace(/\s+/g, " ").trim();
  if (!one) throw new NotesLibraryError("Give the note a name, like Field verify");
  if (one.length > LIBRARY_NAME_MAX) throw new NotesLibraryError(`Keep a note's name to ${LIBRARY_NAME_MAX} characters`);
  return one;
}

function cleanText(text: string): string {
  const words = text.replace(/\r\n?/g, "\n").trim();
  if (!words) throw new NotesLibraryError("The note is empty. Type its words first");
  if (words.length > NOTE_TEXT_MAX) throw new NotesLibraryError(`That note is too long. Keep it to ${NOTE_TEXT_MAX} characters.`);
  return words;
}

/** The library with one note saved under its name, replacing a saved note of that name. */
export function saveLibraryNote(library: NotesLibrary, name: string, text: string, now: Date = new Date()): NotesLibrary {
  const note = { name: cleanName(name), text: cleanText(text) };
  const rest = library.notes.filter((item) => !same(item.name, note.name));
  return { ...library, notes: [...rest, note], updatedAt: now.toISOString() };
}

/** The library without the saved note of that name. A shipped note cannot be removed; a saved one over it can. */
export function removeLibraryNote(library: NotesLibrary, name: string, now: Date = new Date()): NotesLibrary {
  const rest = library.notes.filter((item) => !same(item.name, name));
  if (rest.length === library.notes.length) {
    if (BUILTIN_NOTES.some((item) => same(item.name, name))) throw new NotesLibraryError(`${name.trim()} comes with Plot, so it stays. Save a note of that name to change its words.`);
    throw new NotesLibraryError(`There is no note named ${name.trim()} in the library`);
  }
  return { ...library, notes: rest, updatedAt: now.toISOString() };
}

/** What the library shows: the shipped notes, each replaced by a saved one of its name, then the rest he saved. */
export function shownNotes(saved: NotesLibrary): (LibraryNote & { readonly mine: boolean })[] {
  const builtin = BUILTIN_NOTES.map((note) => {
    const over = saved.notes.find((item) => same(item.name, note.name));
    return over ? { ...over, mine: true } : { ...note, mine: false };
  });
  const own = saved.notes.filter((item) => !BUILTIN_NOTES.some((note) => same(note.name, item.name))).map((note) => ({ ...note, mine: true }));
  return [...builtin, ...own];
}

/** A library note by name, ignoring case. */
export function findLibraryNote(saved: NotesLibrary, name: string): LibraryNote | undefined {
  return shownNotes(saved).find((note) => same(note.name, name));
}

/** Reads a saved library file; a damaged note is dropped, a file that is not a library is refused. */
export function parseNotesLibrary(text: string): NotesLibrary {
  const raw = JSON.parse(text) as Record<string, unknown>;
  if (!raw || raw.kind !== NOTES_LIBRARY_KIND) throw new NotesLibraryError("That file is not a Plot notes library");
  const notes = Array.isArray(raw.notes)
    ? raw.notes.flatMap((item): LibraryNote[] => {
        const note = item as Record<string, unknown>;
        if (typeof note?.name !== "string" || typeof note.text !== "string" || !note.name.trim() || !note.text.trim()) return [];
        return [{ name: note.name.slice(0, LIBRARY_NAME_MAX).trim(), text: note.text.slice(0, NOTE_TEXT_MAX) }];
      })
    : [];
  return { kind: NOTES_LIBRARY_KIND, version: 1, notes, updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : "" };
}
