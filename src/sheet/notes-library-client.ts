import { emptyNotesLibrary, parseNotesLibrary, shownNotes, type LibraryNote, type NotesLibrary } from "../document/notes-library.ts";

/**
 * The EDC notes library as the Notes pane sees it: Plot's notes with his
 * saved ones on top, from the local server's file in the jobs root
 * (`/api/notes-library`). Loaded once per session and after each save.
 */

let saved: NotesLibrary = emptyNotesLibrary();
let loaded: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function onNotesLibraryChange(listener: () => void): void {
  listeners.add(listener);
}

function take(library: unknown): void {
  saved = parseNotesLibrary(JSON.stringify(library));
  for (const listener of listeners) listener();
}

/** The notes the pane offers now: Plot's, then his. */
export function libraryNotes(): (LibraryNote & { readonly mine: boolean })[] {
  return shownNotes(saved);
}

export function loadNotesLibrary(): Promise<void> {
  loaded ??= (async () => {
    try {
      const response = await fetch("/api/notes-library");
      if (!response.ok) return;
      const body = (await response.json()) as { library?: unknown };
      if (body.library) take(body.library);
    } catch {
      // No server (a test page): Plot's own notes still show.
    }
  })();
  return loaded;
}

async function post(url: string, payload: Record<string, string>): Promise<void> {
  const response = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  const body = (await response.json()) as { library?: unknown; error?: string };
  if (!response.ok || !body.library) throw new Error(body.error ?? "Plot can't save the keynotes library");
  take(body.library);
}

/** Save a note's words under a name, for every job after. */
export function saveNoteToLibrary(name: string, text: string): Promise<void> {
  return post("/api/notes-library/save", { name, text });
}

export function removeNoteFromLibrary(name: string): Promise<void> {
  return post("/api/notes-library/remove", { name });
}
