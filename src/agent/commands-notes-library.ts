import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { emptyNotesLibrary, findLibraryNote, NOTES_LIBRARY_FILE, parseNotesLibrary, removeLibraryNote, saveLibraryNote, shownNotes, type NotesLibrary } from "../document/notes-library.ts";
import { arg, ArgsError, need } from "./args.ts";
import type { Command, Ctx } from "./command-types.ts";

/**
 * The EDC notes library from the command line (BUILD-PLAN slice 15): the same
 * file in the jobs root the desk's Notes pane reads (`plot-notes-library.json`).
 * `sheet notes --from-library "Field verify"` drops one on a Sheet.
 */

export function readNotesLibraryFile(root: string): NotesLibrary {
  const file = path.join(root, NOTES_LIBRARY_FILE);
  return existsSync(file) ? parseNotesLibrary(readFileSync(file, "utf8")) : emptyNotesLibrary();
}

function writeNotesLibraryFile(root: string, library: NotesLibrary): void {
  const file = path.join(root, NOTES_LIBRARY_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(library, null, 2)}\n`);
  renameSync(temp, file);
}

/** A library note's words by name, or an error that lists the names. */
export function libraryNoteText(ctx: Ctx, name: string): string {
  const saved = readNotesLibraryFile(ctx.root);
  const note = findLibraryNote(saved, name);
  if (!note) throw new ArgsError(`There is no note named "${name}" in the EDC notes library. It has: ${shownNotes(saved).map((item) => item.name).join(", ")}. See plot notes library list.`);
  return note.text;
}

const list = (ctx: Ctx) => ({ file: path.join(ctx.root, NOTES_LIBRARY_FILE), notes: shownNotes(readNotesLibraryFile(ctx.root)).map((note) => ({ name: note.name, text: note.text, yours: note.mine })) });

export const NOTES_LIBRARY_COMMANDS: Command[] = [
  {
    name: "notes library list",
    usage: "plot notes library list",
    summary: "The EDC notes library: Plot's standard notes and the ones you saved, by name. Saved notes live in plot-notes-library.json in the jobs root.",
    run: (ctx) => list(ctx),
  },
  {
    name: "notes library add",
    usage: 'plot notes library add "<name>" --text "words"',
    summary: "Save a note to the EDC notes library under a name, for every job. A note of the same name is replaced; one of Plot's names gets your words. Words may hold live references like {sheet:riser}.",
    run: (ctx, args) => {
      const library = saveLibraryNote(readNotesLibraryFile(ctx.root), arg(args, 0, "the note's name, like Field verify"), need(args, "text", "the note's words"));
      writeNotesLibraryFile(ctx.root, library);
      return list(ctx);
    },
  },
  {
    name: "notes library remove",
    usage: 'plot notes library remove "<name>"',
    summary: "Remove a note you saved from the EDC notes library. Plot's own notes stay.",
    run: (ctx, args) => {
      const library = removeLibraryNote(readNotesLibraryFile(ctx.root), arg(args, 0, "the note's name"));
      writeNotesLibraryFile(ctx.root, library);
      return list(ctx);
    },
  },
];
