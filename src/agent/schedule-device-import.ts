import { importSummary, skippedColumnsLine, type ImportReport } from "../document/excel-import.ts";
import { autoRoomsFor, type AutoRooms } from "../document/auto-location.ts";
import type { PlotAction } from "../document/model.ts";
import { applyPatchingExcelOn, parsePatchingTable, PatchingClashError, PATCHING_FIELD_LABEL, isPatchingField } from "../document/patching.ts";
import { applyScheduleExcelOn, parseScheduleTable, ScheduleClashError, skippedScheduleColumns } from "../document/schedule.ts";
import type { TableId } from "../document/tables/index.ts";
import { bool, flag, type Args } from "./args.ts";
import { clashText } from "./commands-schedule-excel.ts";
import { AgentError, applySteps, type OpenJob } from "./session.ts";

/**
 * `plot schedule import` on the Camera, Door and Patching Schedules: the
 * desk's Import as it always was, by Tag with Survey's rules; a new tag
 * becomes an Unplaced Device of the job's Block, a row Plot can't place is
 * listed for review, never thrown. A clash stops it until --keep.
 */

const label = (field: string) => (isPatchingField(field) ? PATCHING_FIELD_LABEL[field] : field === "description" ? "Description" : field === "type" ? "Type" : field.charAt(0).toUpperCase() + field.slice(1));

type Attempt = { report: ImportReport; action: PlotAction; ignored?: readonly string[] };

function attempt(job: OpenJob, id: TableId, rows: readonly (readonly string[])[], keep: "mine" | "excel" | undefined, planRooms: AutoRooms): Attempt {
  const rooms = autoRoomsFor(job.document, planRooms);
  const choice = keep === "mine" ? ("keep-mine" as const) : ("take-excel" as const);
  if (id === "patching") {
    const parsed = parsePatchingTable(rows);
    try {
      return { report: applyPatchingExcelOn({ document: job.document, rows: parsed, rooms }).report, action: { type: "applyPatchingExcel", rows: parsed, rooms: planRooms } };
    } catch (error) {
      if (!(error instanceof PatchingClashError)) throw error;
      if (!keep) throw new AgentError(clashText(error.clashes.map((c) => ({ ...c, field: label(c.field) }))));
      const resolutions = error.clashes.map((c) => ({ tag: c.tag, field: c.field, choice }));
      return { report: applyPatchingExcelOn({ document: job.document, rows: parsed, resolutions, rooms }).report, action: { type: "applyPatchingExcel", rows: parsed, resolutions, rooms: planRooms } };
    }
  }
  const kind = id === "door" ? "door" : "camera";
  const parsed = parseScheduleTable(rows);
  const ignored = skippedScheduleColumns(job.document, kind, parsed);
  try {
    return { report: applyScheduleExcelOn({ document: job.document, kind, rows: parsed, rooms }).report, action: { type: "applyScheduleExcel", kind, rows: parsed, rooms: planRooms }, ignored };
  } catch (error) {
    if (!(error instanceof ScheduleClashError)) throw error;
    if (!keep) throw new AgentError(clashText(error.clashes.map((c) => ({ ...c, field: label(c.field) }))));
    const resolutions = error.clashes.map((c) => ({ tag: c.tag, field: c.field, choice }));
    return { report: applyScheduleExcelOn({ document: job.document, kind, rows: parsed, resolutions, rooms }).report, action: { type: "applyScheduleExcel", kind, rows: parsed, resolutions, rooms: planRooms }, ignored };
  }
}

export function importDeviceTable(job: OpenJob, id: TableId, rows: readonly (readonly string[])[], keep: "mine" | "excel" | undefined, args: Args, planRooms: AutoRooms = {}) {
  let tried: Attempt;
  try {
    tried = attempt(job, id, rows, keep, planRooms);
  } catch (error) {
    if (error instanceof AgentError) throw error;
    throw new AgentError(error instanceof Error ? error.message : String(error));
  }
  const { document: _document, ...step } = applySteps(job, [tried.action], { label: flag(args, "label") ?? "Import schedule rows", dryRun: bool(args, "dry-run") });
  const { report } = tried;
  return {
    ...step,
    message: `Imported from Excel. ${importSummary(report)}.${tried.ignored?.length ? ` ${skippedColumnsLine(tried.ignored)}` : ""}`,
    updated: report.updated,
    added: report.added,
    ...(report.skipped.length ? { review: report.skipped.map((s) => ({ tag: s.tag, why: s.why })) } : {}),
  };
}
