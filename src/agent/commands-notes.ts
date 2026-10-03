import type { PlotAction, PlotDocument } from "../document/model.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, num, parsePairArg, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * A plan Sheet's numbered Notes and their markers (CLI-E2E). Before this an
 * agent could add the general notes but not read, add, change or delete one
 * without note ids it had no way to see.
 */

const r = (n: number): number => Math.round(n * 1000) / 1000;
const USAGE = 'plot sheet notes <job> <sheet> [--list | --add "words" | --edit 3 [--text "words"] [--number 2] | --delete 3 | --marker 3 --at x,y]';

function noteByNumber(sheet: Sheet, n: number | undefined, what: string) {
  if (n === undefined) throw new ArgsError(`Give ${what} the note's number, like 3`);
  const note = sheet.notes?.notes.find((item) => item.number === n);
  if (!note) throw new ArgsError(`${drawingNumber(sheet.id)} has no note ${n}. It has: ${(sheet.notes?.notes ?? []).map((item) => item.number).join(", ") || "none"}.`);
  return note;
}

function listNotes(document: PlotDocument, args: Args) {
  const sheet = findSheetRef(document, arg(args, 1, "the Sheet, like B01"));
  const markers = sheet.markers ?? [];
  return {
    sheet: arg(args, 1, ""),
    frame: sheet.notes ? { x: r(sheet.notes.xIn), y: r(sheet.notes.yIn), w: r(sheet.notes.widthIn), h: r(sheet.notes.heightIn) } : null,
    notes: (sheet.notes?.notes ?? []).map((note) => ({ number: note.number, text: note.text, markers: markers.filter((m) => m.noteId === note.id).map((m) => [m.xIn, m.yIn]) })),
  };
}

export const NOTES_COMMANDS: Command[] = [
  {
    name: "sheet notes",
    usage: USAGE,
    summary:
      "A plan Sheet's numbered Notes. With no flag, puts the general notes on a Sheet that has none (a new plan Sheet already has them). --list reads them; --add, --edit and --delete change one by its number; --marker drops that note's numbered marker on the plan.",
    run: (ctx, args) => {
      if (bool(args, "list")) return read(ctx, args, (doc) => listNotes(doc, args));
      return write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const add = flag(args, "add");
        const edit = flag(args, "edit");
        const del = flag(args, "delete");
        const marker = flag(args, "marker");
        if (add !== undefined) {
          const steps: PlotAction[] = sheet.notes ? [] : [{ type: "addNotes", sheetId: sheet.id }];
          return [...steps, { type: "addNoteItem", sheetId: sheet.id, text: add }];
        }
        if (edit !== undefined) {
          const note = noteByNumber(sheet, num(args, "edit"), "--edit");
          const text = flag(args, "text");
          const number = num(args, "number");
          if (text === undefined && number === undefined) throw new ArgsError("Say what to change: --text \"words\" or --number 2");
          return [{ type: "editNote", sheetId: sheet.id, noteId: note.id, ...(text !== undefined ? { text } : {}), ...(number !== undefined ? { number } : {}) }];
        }
        if (del !== undefined) return [{ type: "deleteNote", sheetId: sheet.id, noteId: noteByNumber(sheet, num(args, "delete"), "--delete").id }];
        if (marker !== undefined) {
          const at = parsePairArg(args, "at", "the marker's spot, like 12,8");
          return [{ type: "addMarker", sheetId: sheet.id, noteId: noteByNumber(sheet, num(args, "marker"), "--marker").id, xIn: at.x, yIn: at.y }];
        }
        if (sheet.notes) throw new ArgsError(`${arg(args, 1, "")} already has Notes. Read them with --list, or use --add, --edit, --delete or --marker.`);
        return [{ type: "addGeneralNotes", sheetId: sheet.id }];
      });
    },
  },
];
