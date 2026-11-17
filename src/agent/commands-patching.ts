import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { importSummary } from "../document/excel-import.ts";
import { acknowledgePatchingExcel, patchingExcelCopies, patchingExcelIds, revisionOf, writePatchingSidecar } from "../document/plot-store.ts";
import { applyPatchingExcelOn, isPatchingField, parsePatchingXlsx, PatchingClashError, patchingXlsxPathFor, PATCHING_FIELD_LABEL, withWroteFor, type PatchingClash, type PatchingClashResolution } from "../document/patching.ts";
import { autoRoomsFor } from "../document/auto-location.ts";
import { planRoomsCli } from "./plan-rooms-cli.ts";
import { arg, ArgsError, bool, flag, flags, type Args } from "./args.ts";
import { findBlockRef } from "./refs.ts";
import { AgentError, applySteps, openJob } from "./session.ts";
import type { Command, Ctx } from "./command-types.ts";

/**
 * `plot patching apply <job>`: the desk's "Apply the job's Excel", from the command line (decisions audit 6,
 * left item 2). It reads the job's Excel beside the PLT, applies it by Tag with Survey's rules, and says what
 * the desk says, in the desk's word: "Imported from Excel. Updated 2 Blocks." A cell changed in Plot and in Excel stops it, as the
 * desk's "Plot and Excel disagree" does, until --keep says which to keep. Like the desk, the workbook it applied
 * goes to the job's backups as "applied-<time> ...xlsx" and the save writes the job's Excel from the job.
 */

const label = (field: string) => (isPatchingField(field) ? PATCHING_FIELD_LABEL[field] : field === "location" ? "Location" : field);
const shown = (value: string) => value || "(blank)";

function clashText(clashes: readonly PatchingClash[]): string {
  const count = clashes.length;
  const lines = clashes.map((c) => `- ${c.tag} ${label(c.field)}: Plot ${shown(c.mine)}, Excel ${shown(c.excel)}`);
  return [
    `Plot and Excel disagree on ${count} cell${count === 1 ? "" : "s"}. ${count === 1 ? "This cell was" : `These ${count} cells were`} changed in Plot and in Excel since the last copy. Pick which one to keep: run it again with --keep plot or --keep excel.`,
    ...lines,
  ].join("\n");
}

/** --block C-1-09=CD53: the Block for a new tag Plot can't tell from its prefix, as the desk's review list picks one. */
function blockChoices(document: Parameters<typeof findBlockRef>[0], args: Args): Record<string, string> {
  const out: Record<string, string> = {};
  for (const pair of flags(args, "block")) {
    const at = pair.indexOf("=");
    if (at <= 0) throw new ArgsError(`Write --block as TAG=Block, like --block C-1-09=CD53 (got "${pair}")`);
    out[pair.slice(0, at).trim()] = findBlockRef(document, pair.slice(at + 1).trim()).id;
  }
  return out;
}

export async function patchingApply(ctx: Ctx, args: Args) {
  const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
  const xlsx = patchingXlsxPathFor(job.path);
  if (!existsSync(xlsx)) throw new AgentError(`${path.basename(xlsx)} is not in the job folder. Plot writes it when the job saves; open the Patching Schedule or save once, then edit it in Excel.`);
  const keep = flag(args, "keep");
  if (keep !== undefined && keep !== "plot" && keep !== "mine" && keep !== "excel") throw new ArgsError(`--keep takes plot or excel (got "${keep}")`);
  const bytes = readFileSync(xlsx);
  const stamp = revisionOf(bytes);
  // Each row follows the Device Plot wrote it for, through a renumber since (bughunt 30).
  const rows = withWroteFor(await parsePatchingXlsx(bytes), patchingExcelIds(job.path));
  const blocks = blockChoices(job.document, args);
  // A Location cell that still says the room Plot wrote (a Zone, or the room the PDF plan names) is not a typed one.
  const planRooms = await planRoomsCli(job.document);
  const rooms = autoRoomsFor(job.document, planRooms);
  // The cells as Plot last wrote them: a cell only he changed is his, not a clash (bughunt nov17).
  const baseline = patchingExcelCopies(job.path) ?? undefined;
  // A trial first, as the desk does: a clash stops here, before the backups or the job change.
  let resolutions: PatchingClashResolution[] | undefined;
  let report;
  try {
    report = applyPatchingExcelOn({ document: job.document, rows, blocks, rooms, baseline }).report;
  } catch (error) {
    if (!(error instanceof PatchingClashError)) throw error;
    if (!keep) throw new AgentError(clashText(error.clashes));
    resolutions = error.clashes.map((c) => ({ tag: c.tag, field: c.field, choice: keep !== "excel" ? ("keep-mine" as const) : ("take-excel" as const) }));
    report = applyPatchingExcelOn({ document: job.document, rows, blocks, resolutions, rooms, baseline }).report;
  }
  const dryRun = bool(args, "dry-run");
  const result = applySteps(job, [{ type: "applyPatchingExcel", rows, rooms: planRooms, ...(resolutions ? { resolutions } : {}), ...(Object.keys(blocks).length ? { blocks } : {}), ...(baseline ? { baseline } : {}) }], { label: flag(args, "label") ?? "Apply the job's Excel", dryRun });
  const { document: _document, excel: _kept, ...step } = result as typeof result & { excel?: string };
  let backup: string | undefined;
  if (!dryRun) {
    // The applied workbook counts as seen (bughunt 9): it goes to the backups, and the job's Excel is written from the job.
    if (acknowledgePatchingExcel(job.path, stamp)) backup = "Plot put the workbook you applied in the job's backups folder.";
    writePatchingSidecar(job.path, job.document);
  }
  return {
    ...step,
    message: `Imported from Excel. ${importSummary(report)}.`,
    updated: report.updated,
    added: report.added,
    ...(report.skipped.length ? { review: report.skipped.map((s) => ({ tag: s.tag, why: s.why })) } : {}),
    ...(report.skipped.some((s) => s.reason === "unknown-block") ? { next: "To add a row Plot held back, run it again with --block TAG=Block, like --block C-1-09=CD53." } : {}),
    ...(backup ? { backup } : {}),
  };
}

export const PATCHING_COMMANDS: Command[] = [
  {
    name: "patching apply",
    usage: "plot patching apply <job> [--keep plot|excel] [--block TAG=Block ...]",
    summary: "Apply the job's Excel (the Patching Schedule workbook beside the PLT), as the desk's Apply does: matching rows by Tag, a new tag as an Unplaced Device. A cell changed in Plot and in Excel stops it until --keep plot or --keep excel. --block picks the Block for a new tag Plot can't tell. The workbook you applied goes to the job's backups.",
    run: (ctx, args) => patchingApply(ctx, args),
  },
];
