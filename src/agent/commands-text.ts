import { findReplaceHits, hitsToReplace, replaceCount, type ReplaceHit, type ReplaceQuery } from "../document/text-replace.ts";
import { arg, ArgsError, bool, flag, flags, type Args } from "./args.ts";
import { write, type Command } from "./command-types.ts";
import { openJob } from "./session.ts";

/**
 * `text replace`: find and replace words across the job (AutoCAD's FIND with Replace,
 * text-replace.ts) for an agent. --dry-run lists what would change and saves nothing.
 */

const USAGE = 'plot text replace <job> --find X --with Y [--case] [--word] [--hits <id,id>] [--dry-run]';

function queryOf(args: Args): ReplaceQuery {
  const find = flag(args, "find");
  if (find === undefined || find === "true" || find === "") throw new ArgsError("Give --find: the words to look for");
  const replaceWith = flag(args, "with");
  if (replaceWith === undefined || replaceWith === "true") throw new ArgsError('Give --with: the new words, or --with "" to take the words out');
  return { find, with: replaceWith, matchCase: bool(args, "case"), wholeWord: bool(args, "word") };
}

/** One hit as the list shows it. */
function shown(hit: ReplaceHit): Record<string, unknown> {
  return {
    id: hit.id, in: hit.in, page: hit.sheetId, label: hit.label, before: hit.before, after: hit.after, count: hit.count,
    ...(hit.empties ? { deletes: true } : {}), ...(hit.locked ? { locked: true } : {}),
  };
}

export const TEXT_COMMANDS: Command[] = [
  {
    name: "text replace",
    usage: USAGE,
    summary: "Find and replace words across the job in one undo step: Text boxes, Callouts, a Dimension's words, Keynotes, and a Device's Description, Location, Model, Door and Hardware. Never a Tag (use device tag or renumber) and never the floor plan. --case matches capitals, --word only whole words. --hits takes ids from a --dry-run to replace only those. A Text box or Callout left with no words is deleted, as on the desk. Items on a locked Layer are listed and left alone.",
    run: (ctx, args) => {
      const query = queryOf(args);
      const ids = flags(args, "hits");
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const hits = findReplaceHits(job.document, query);
      const chosen = hitsToReplace(hits, ids.length ? ids : undefined);
      const unknown = ids.filter((id) => !hits.some((hit) => hit.id === id));
      if (unknown.length) throw new ArgsError(`No hit has the id ${unknown.join(", ")}. Run with --dry-run to list them.`);
      const listed = { hits: hits.map(shown), replaces: replaceCount(chosen), items: chosen.length };
      if (bool(args, "dry-run") || chosen.length === 0) return { job: job.relative, changed: false, ...(bool(args, "dry-run") ? { dryRun: true } : {}), ...listed };
      const action = { type: "replaceText" as const, ...query, ...(ids.length ? { hitIds: ids } : {}) };
      return { ...write(ctx, args, [action]), ...listed };
    },
  },
];
