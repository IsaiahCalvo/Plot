import type { OpenScheduleKind, PlotDocument } from "../document/model.ts";
import { ipDevicesOf } from "../document/patching.ts";
import { isCustomTableKind } from "../document/schedule.ts";
import { setSchedulesOnSheets } from "../document/set-schedules/sheets.ts";
import { syncIssues, syncLine, type SyncKind } from "../document/set-schedules/sync.ts";
import type { SetScheduleKind } from "../document/set-schedules/index.ts";
import type { SyncView } from "./schedule-ui.ts";

/**
 * The sync check for each card in the Schedules panel. The Door Schedule and
 * the access point schedule share their doors, so they share their check;
 * the Camera card checks what the printed Camera Schedule shows.
 */

/** Null for the Enclosure and Board schedules (G01 and H01 draw them from the same gear) and Cable Types (the Legend reads them): they cannot drift. */
export function syncKindOf(kind: OpenScheduleKind): SyncKind | null {
  // His own tables (slice 17) read nothing off the plan, so they cannot drift either.
  if (kind === "enclosure" || kind === "board" || kind === "termination" || kind === "cableTypes" || kind === "labor" || isCustomTableKind(kind)) return null;
  return kind === "door" ? "access" : kind;
}

/** The printed schedule a card puts on Sheets: the Door card prints the access point schedule. */
export function printedKindOf(kind: OpenScheduleKind): SetScheduleKind | null {
  if (kind === "patching" || kind === "enclosure" || kind === "board" || kind === "termination" || kind === "cableTypes" || kind === "labor" || isCustomTableKind(kind)) return null;
  return kind === "door" ? "access" : kind;
}

const IN_STEP: SyncView = { line: "Matches the plan.", ok: true, deviceId: null, all: [] };

const cache = new Map<SyncKind, { key: readonly unknown[]; view: SyncView }>();

function keyOf(document: PlotDocument): readonly unknown[] {
  return [document.devices, document.typicals, document.cableTypes, document.stencil, document.sections, document.scheduleCopies];
}

export function syncViewOf(document: PlotDocument, kind: OpenScheduleKind): SyncView {
  const sync = syncKindOf(kind);
  if (!sync) return IN_STEP;
  const key = keyOf(document);
  const hit = cache.get(sync);
  if (hit && hit.key.every((part, index) => part === key[index])) return hit.view;
  const issues = syncIssues(document, sync, sync === "patching" ? ipDevicesOf(document) : undefined);
  const view: SyncView = {
    line: syncLine(issues),
    ok: issues.length === 0,
    deviceId: issues.find((issue) => issue.deviceId)?.deviceId ?? null,
    all: issues.map((issue) => issue.text),
  };
  cache.set(sync, { key, view });
  return view;
}

/** True once he has put this card's printed schedule on Sheets. */
export function printedOnSheets(document: PlotDocument, kind: OpenScheduleKind): boolean {
  const printed = printedKindOf(kind);
  return printed !== null && setSchedulesOnSheets(document.sections).has(printed);
}
