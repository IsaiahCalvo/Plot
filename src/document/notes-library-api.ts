import { NotesLibraryError, removeLibraryNote, saveLibraryNote, type NotesLibrary } from "./notes-library.ts";

/**
 * The notes library's three calls, for the local server (the file in the
 * jobs root) and the demo (this browser): GET /api/notes-library, POST
 * /api/notes-library/save { name, text }, POST /api/notes-library/remove
 * { name }. Each answers with the saved library. Null: not a notes call.
 */

export type NotesLibraryStore = {
  read(): NotesLibrary;
  write(library: NotesLibrary): void;
};

export type NotesLibraryReply = { readonly status: number; readonly body: { library?: NotesLibrary; error?: string } };

export async function notesLibraryRoute(method: string, url: string, body: () => Promise<unknown>, store: NotesLibraryStore): Promise<NotesLibraryReply | null> {
  if (!url.startsWith("/api/notes-library")) return null;
  if (method === "GET" && url === "/api/notes-library") return { status: 200, body: { library: store.read() } };
  const save = method === "POST" && url === "/api/notes-library/save";
  const remove = method === "POST" && url === "/api/notes-library/remove";
  if (!save && !remove) return null;
  const raw = (await body()) as Record<string, unknown> | null;
  const name = typeof raw?.name === "string" ? raw.name : "";
  try {
    const library = save ? saveLibraryNote(store.read(), name, typeof raw?.text === "string" ? raw.text : "") : removeLibraryNote(store.read(), name);
    store.write(library);
    return { status: 200, body: { library } };
  } catch (error) {
    const known = error instanceof NotesLibraryError;
    return { status: known ? 400 : 500, body: { error: error instanceof Error ? error.message : "Plot can't save the notes library" } };
  }
}
