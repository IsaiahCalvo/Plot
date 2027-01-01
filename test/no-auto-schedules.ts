import type { PlotDocument } from "../src/document/index.ts";
import { PRINTED_SCHEDULES } from "../src/document/schedule-actions.ts";

/**
 * Since slice 12 every schedule the job needs prints by itself once it has a
 * row. A test about something else (a plan, the front Sheets, a Patching
 * page) starts from a job with every schedule off the set, as Plot was
 * before, and puts in only the schedule it is about.
 */
export function noAutoSchedules<D extends PlotDocument>(document: D): D {
  return { ...document, schedulesOff: [...PRINTED_SCHEDULES] };
}
