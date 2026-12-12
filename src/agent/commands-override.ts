import type { PlotDocument } from "../document/model.ts";
import { drawingNumber } from "../document/sheet.ts";
import { overrideRows, overridesOnSheet, unusedOverrides, type OverrideRow } from "../document/overrides-list.ts";
import { overridesOf } from "../document/overrides.ts";
import { ArgsError, arg, bool, flag, type Args } from "./args.ts";
import { findSheetRef } from "./refs.ts";
import { AgentError } from "./session.ts";
import { read, write, type Command } from "./command-types.ts";

/**
 * His hand changes to the pages Plot draws (BUILD-PLAN slice 8): one store,
 * keyed `<recipe>/<item>/<prop>`. `list` shows them with the page each is on;
 * `clear` puts Plot's value back, one key at a time, every one on a page, the
 * unused ones, or all, in one undo step.
 */

const view = (row: OverrideRow, value: unknown) => ({ key: row.key, recipe: row.recipe, words: row.words, pages: row.sheetIds.map(drawingNumber), used: row.used, value, by: row.by, at: row.at });

function listView(document: PlotDocument, args: Args) {
  const page = flag(args, "page");
  const rows = page ? overridesOnSheet(document, findSheetRef(document, page)) : bool(args, "unused") ? unusedOverrides(document) : overrideRows(document);
  const values = overridesOf(document);
  return { count: rows.length, overrides: rows.map((row) => view(row, values[row.key]?.value)) };
}

/** The keys `clear` resets: the named ones, or a page's, the unused, or all. */
function keysToClear(document: PlotDocument, args: Args): string[] {
  const named = args.positional.slice(1);
  const page = flag(args, "page");
  const picks = [named.length > 0, page !== undefined, bool(args, "unused"), bool(args, "all")].filter(Boolean).length;
  if (picks !== 1) throw new ArgsError("Name the change to clear (its key from plot override list), or give one of --page C01, --unused or --all");
  if (named.length > 0) {
    const have = overridesOf(document);
    const gone = named.find((key) => !(key in have));
    if (gone) throw new AgentError(`There is no hand change ${gone}. Run plot override list to see them.`);
    return named;
  }
  const rows = page ? overridesOnSheet(document, findSheetRef(document, page)) : bool(args, "unused") ? unusedOverrides(document) : overrideRows(document);
  if (rows.length === 0) throw new AgentError(page ? `${drawingNumber(findSheetRef(document, page).id)} has no hand changes.` : "This job has no hand changes like that.");
  return rows.map((row) => row.key);
}

export const OVERRIDE_COMMANDS: Command[] = [
  {
    name: "override list",
    usage: "plot override list <job> [--page C01] [--unused]",
    summary: "Every hand change to a page Plot draws (a dragged riser label, a Legend row hidden or added): its key, words, pages, and whether its item is still there.",
    run: (ctx, args) => read(ctx, args, (document) => listView(document, args)),
  },
  {
    name: "override clear",
    usage: "plot override clear <job> <key>... | --page C01 | --unused | --all",
    summary: "Put Plot's value back for the named hand changes, a page's, the unused ones, or all, in one undo step.",
    run: (ctx, args) => {
      arg(args, 0, "the job: a job folder or Folder/File.plt");
      return write(ctx, args, (document) => {
        const keys = keysToClear(document, args);
        return [keys.length === 1 ? { type: "resetOverride", key: keys[0]! } : { type: "resetOverrides", keys }];
      }, "Use Plot's value");
    },
  },
];
