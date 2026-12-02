import { headlessNotesSpot } from "./notes-settle-cli.ts";
import type { PlotAction, PlotDocument } from "../document/model.ts";
import { drawingNumber, holdsDevices, type Sheet } from "../document/sheet.ts";
import { arg, ArgsError, bool, flag, num, parsePairArg, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { read, write, type Command } from "./command-types.ts";
import { badRefWords, hasNoteRefs, printsOtherwise, resolveNoteText } from "../document/note-refs.ts";
import { libraryNoteText } from "./commands-notes-library.ts";
import { liveAskWords, liveMadeWords, makeLivePlan, type LiveFind } from "../document/note-refs-live.ts";

/**
 * A plan Sheet's numbered Notes and their markers (CLI-E2E). Before this an
 * agent could add the general notes but not read, add, change or delete one
 * without note ids it had no way to see.
 */

const r = (n: number): number => Math.round(n * 1000) / 1000;
const USAGE = 'plot sheet notes <job> --make-live [--dry-run] | plot sheet notes <job> all|B01,B02 --add "words" | --from-library "Field verify" | plot sheet notes <job> <sheet> [--list | --add "words" | --from-library "Field verify" | --edit 3 [--text "words"] [--number 2] | --delete 3 | --marker 3 --at x,y | --move x,y]';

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
    notes: (sheet.notes?.notes ?? []).map((note) => {
      // A live reference ({sheet:riser}) is kept as typed; `prints` is what the PDF says now.
      const refs = printsOtherwise(note.text) ? resolveNoteText(document, note.text, sheet) : null;
      return {
        number: note.number,
        text: note.text,
        ...(refs ? { prints: refs.text } : {}),
        ...(refs && refs.bad.length > 0 ? { findsNoSheet: refs.bad } : {}),
        ...(refs && refs.drafts.length > 0 ? { pointsAtDraft: refs.drafts } : {}),
        markers: markers.filter((m) => m.noteId === note.id).map((m) => [m.xIn, m.yIn]),
      };
    }),
  };
}

/** A find as the CLI says it: where, what he typed, and the token or the choices. */
function liveRow(find: LiveFind) {
  return {
    sheet: drawingNumber(find.sheetId),
    note: find.number,
    typed: find.typed,
    ...(find.certain ? { token: find.certain.token, words: liveMadeWords(find) } : { words: liveAskWords(find), choices: find.choices.map((item) => ({ token: item.token, page: item.label })) }),
  };
}

/**
 * --make-live: every hand-typed page number in the job's notes that surely
 * names a page becomes its live reference, in one step; the unsure ones are
 * listed with their choices, for --edit with the token he picks.
 */
function makeLive(ctx: Parameters<Command["run"]>[0], args: Args) {
  if (bool(args, "dry-run")) {
    return read(ctx, args, (doc) => {
      const plan = makeLivePlan(doc);
      return { dryRun: true, made: plan.made.map(liveRow), ask: plan.ask.map(liveRow) };
    });
  }
  let plan: ReturnType<typeof makeLivePlan> = { edits: [], made: [], ask: [] };
  const result = write(ctx, args, (doc) => {
    plan = makeLivePlan(doc);
    return [{ type: "makeNotesLive", edits: plan.edits }];
  }, "Make page numbers live");
  return { ...result, made: plan.made.map(liveRow), ask: plan.ask.map(liveRow) };
}

export const NOTES_COMMANDS: Command[] = [
  {
    name: "sheet notes",
    usage: USAGE,
    summary:
      "A plan Sheet's numbered Notes. With no flag, puts the general notes on a Sheet that has none (a new plan Sheet already has them). --list reads them (with what a live reference like {sheet:riser} prints now); --add, --edit and --delete change one by its number; --from-library adds a note from the EDC notes library by name; --marker drops that note's numbered marker on the plan; --move 20.5,1.2 puts the Notes block's top left there, in the Sheet's inches (--list gives the frame's x, y, w and h). all (every floor plan Sheet) or a list like B01,B02,B04 in place of the Sheet adds one note to each in one step, with --add or --from-library; a Sheet whose Notes already hold those words is left as it is. Words may hold {sheet:riser}, {sheet:legend}, {sheet:typical:A1}, {sheet:wall:MDF}, {sheet:schedule:cable} (a schedule's first page) or {sheets:L}: they print the page's number as it is when the set prints. --make-live (no Sheet) turns typed page numbers in every note into those references when Plot is sure which page they mean (\"See C01\" where C01 is the riser), and lists the unsure ones with their choices; --dry-run shows it without saving.",
    run: async (ctx, args) => {
      if (bool(args, "make-live")) return makeLive(ctx, args);
      if (bool(args, "list")) {
        const listed = read(ctx, args, (doc) => listNotes(doc, args));
        // A block nobody placed prints where Plot finds room when the Sheet is printed, not at the spot the file
        // holds (hub, Rahway Franklin B03: the list said x 26.7 for a block that prints top left).
        const spot = await read(ctx, args, (doc) => {
          const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
          return sheet.notes && sheet.notes.placed !== true ? headlessNotesSpot(doc, sheet).catch(() => undefined) : undefined;
        });
        if (!spot || !listed.frame) return listed;
        return { ...listed, frame: { x: r(spot.xIn), y: r(spot.yIn), w: r(spot.widthIn ?? listed.frame.w), h: r(spot.heightIn ?? listed.frame.h) }, placedBy: "Plot, where it finds room when the Sheet prints; --move sets it yourself" };
      }
      if (isManySheets(args)) return addToMany(ctx, args);
      // Words he adds or edits that hold a reference to nothing print plain words: say so, with what it prints.
      let said: { prints: string; warnings: string[] } | null = null;
      // The numbers are the printed list's, general notes first: the reply gives the words it took the place of, so
      // a note edited by mistake is seen at once (and Undo puts it back).
      let replaced = "";
      const check = (doc: PlotDocument, text: string | undefined): void => {
        if (text === undefined || !hasNoteRefs(text)) return;
        const refs = resolveNoteText(doc, text);
        said = { prints: refs.text, warnings: refs.bad.map((token) => badRefWords(doc, token)) };
      };
      const result = write(ctx, args, (doc) => {
        const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
        const fromLibrary = flag(args, "from-library");
        // `--add --text "words"` saved a note that read "true" (hub, Manchester): the words after a bare --add, or --text, are the note.
        const bare = flag(args, "add") === "true" ? (flag(args, "text") ?? args.positional[2]) : flag(args, "add");
        if (flag(args, "add") === "true" && bare === undefined) throw new ArgsError('Give the note\'s words: --add "words"');
        const add = fromLibrary !== undefined ? libraryNoteText(ctx, fromLibrary) : bare;
        const edit = flag(args, "edit");
        const del = flag(args, "delete");
        const marker = flag(args, "marker");
        check(doc, add ?? flag(args, "text") ?? (edit !== undefined ? args.positional[2] : undefined));
        if (add !== undefined) return addNoteActions(sheet, add);
        if (edit !== undefined) {
          const note = noteByNumber(sheet, num(args, "edit"), "--edit");
          // The words after the number are the note's new words too: `--edit 2 "words"` (hub, Hoboken).
          const text = flag(args, "text") ?? args.positional[2];
          const number = num(args, "number");
          if (text === undefined && number === undefined) throw new ArgsError("Say what to change: --text \"words\" or --number 2");
          if (text !== undefined) replaced = `Note ${note.number} read: "${note.text}"`;
          return [{ type: "editNote", sheetId: sheet.id, noteId: note.id, ...(text !== undefined ? { text } : {}), ...(number !== undefined ? { number } : {}) }];
        }
        if (del !== undefined) return [{ type: "deleteNote", sheetId: sheet.id, noteId: noteByNumber(sheet, num(args, "delete"), "--delete").id }];
        if (marker !== undefined) {
          const at = parsePairArg(args, "at", "the marker's spot, like 12,8");
          return [{ type: "addMarker", sheetId: sheet.id, noteId: noteByNumber(sheet, num(args, "marker"), "--marker").id, xIn: at.x, yIn: at.y }];
        }
        // The Notes block's own spot: the desk drags it, and no command could (South Amboy B02's block sat
        // over the picture's corner, look pass 10). The spot is the block's top left, in the Sheet's
        // inches, as --list gives it under frame.
        if (flag(args, "move") !== undefined) {
          if (!sheet.notes) throw new ArgsError(`${arg(args, 1, "")} has no Notes to move. Run plot sheet notes with no flag to add them.`);
          const to = parsePairArg(args, "move", "the block's top left in the Sheet's inches, like 20.5,1.2 (--list gives the frame)");
          return [{ type: "moveNotes", sheetId: sheet.id, xIn: to.x, yIn: to.y }];
        }
        if (sheet.notes) throw new ArgsError(`${arg(args, 1, "")} already has Notes. Read them with --list, or use --add, --edit, --delete, --marker or --move.`);
        return [{ type: "addGeneralNotes", sheetId: sheet.id }];
      });
      const told = said as { prints: string; warnings: string[] } | null;
      if (flag(args, "move") !== undefined && !flag(args, "dry-run")) {
        // The block must stay on the paper: say so when the spot asked for was pulled in (hub, St Leos B03).
        const asked = parsePairArg(args, "move", "the block's top left");
        const now = read(ctx, args, (doc) => findSheetRef(doc, arg(args, 1, "")).notes);
        if (now && (Math.abs(now.xIn - asked.x) > 0.005 || Math.abs(now.yIn - asked.y) > 0.005)) {
          return { ...result, frame: { x: r(now.xIn), y: r(now.yIn), w: r(now.widthIn), h: r(now.heightIn) }, note: `The block must stay on the Sheet, so it stands at ${r(now.xIn)},${r(now.yIn)}, not ${asked.x},${asked.y}.` };
        }
      }
      const out = replaced && typeof result === "object" && result !== null ? { ...result, replaced } : result;
      return told ? { ...out, prints: told.prints, ...(told.warnings.length ? { warnings: told.warnings } : {}) } : out;
    },
  },
];

/** The actions that add one note to a Sheet's Notes, making the Notes first when it has none. */
function addNoteActions(sheet: Sheet, add: string): PlotAction[] {
  if (!sheet.notes) return [{ type: "addNotes", sheetId: sheet.id }, { type: "addNoteItem", sheetId: sheet.id, text: add }];
  // A frame with one empty note takes the words in that note, not a second one.
  const lone = sheet.notes.notes.length === 1 && !sheet.notes.notes[0]!.text.trim() ? sheet.notes.notes[0]! : null;
  return [lone ? { type: "editNote", sheetId: sheet.id, noteId: lone.id, text: add } : { type: "addNoteItem", sheetId: sheet.id, text: add }];
}

/** True when the Sheet named is `all` or a list (B01,B02): one note for many Sheets. */
function isManySheets(args: Args): boolean {
  const ref = (args.positional[1] ?? "").trim();
  return /^all$/i.test(ref) || ref.includes(",");
}

/**
 * One note on many plan Sheets in one step, as `gear set all` changes a box in every closet: Anchorage typed the same
 * two notes on four Sheets, eight commands (blind test set 9 job 04 round 4 gap 4). `all` is every floor plan Sheet; a
 * list names the ones you want. A Sheet whose Notes already hold the words is skipped, so a second run adds nothing.
 */
function addToMany(ctx: Parameters<Command["run"]>[0], args: Args) {
  for (const key of ["edit", "delete", "marker", "move", "list", "text"]) {
    if (flag(args, key) !== undefined) throw new ArgsError(`all or a list of Sheets takes only --add or --from-library. Use one Sheet for --${key}.`);
  }
  const fromLibrary = flag(args, "from-library");
  const add = fromLibrary !== undefined ? libraryNoteText(ctx, fromLibrary) : flag(args, "add");
  if (add === undefined || add === "true") throw new ArgsError('Give the note\'s words: --add "words"');
  const ref = args.positional[1]!.trim();
  const pick = (doc: PlotDocument): Sheet[] => /^all$/i.test(ref)
    ? doc.sections.flatMap((section) => section.sheets).filter(holdsDevices)
    : ref.split(",").map((one) => one.trim()).filter(Boolean).map((one) => findSheetRef(doc, one));
  const holds = (sheet: Sheet): boolean => !!sheet.notes?.notes.some((note) => note.text.trim() === add.trim());
  const named = read(ctx, args, (doc) => pick(doc));
  if (named.length > 0 && named.every(holds)) return { changed: false, already: named.map((sheet) => drawingNumber(sheet.id)), note: "Every Sheet named already has that note. Nothing changed." };
  const added: string[] = [];
  const had: string[] = [];
  let warnings: string[] = [];
  const result = write(ctx, args, (doc) => {
    const sheets = pick(doc);
    if (sheets.length === 0) throw new ArgsError("This job has no floor plan Sheet to add a note to.");
    if (hasNoteRefs(add)) warnings = resolveNoteText(doc, add).bad.map((token) => badRefWords(doc, token));
    added.length = 0;
    had.length = 0;
    return sheets.flatMap((sheet) => {
      if (holds(sheet)) {
        had.push(drawingNumber(sheet.id));
        return [];
      }
      added.push(drawingNumber(sheet.id));
      return addNoteActions(sheet, add);
    });
  }, "Add note");
  return { ...result, added, ...(had.length ? { already: had } : {}), ...(warnings.length ? { warnings } : {}) };
}
