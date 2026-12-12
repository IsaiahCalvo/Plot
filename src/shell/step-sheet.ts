import type { PlotDocument } from "../document/model.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";

/**
 * Where an Undo or Redo step shows (broken-feel audit, 2026-11-10).
 *
 * Undo is one stack for the whole job. Pressed on a Sheet that shows none of
 * the step, it changed the job and the screen stayed as it was: a nudge on B01
 * undone from B02 looked like a dead key. Excel, Visio and Figma open the page
 * the step is on, and so does Plot now.
 *
 * A step is drawn on a Sheet when it changes what only that Sheet draws: its
 * own Shapes, Notes, Markers, views and Layers, or where a Device sits on it.
 * Such a step opens its Sheet from anywhere. A step that only changes what a
 * Device says (a field, a row added or deleted) shows on the schedules too, so
 * a page Plot draws stays open; a plan that holds none of it still gives way.
 */

/** A Sheet's fields that only its own page draws. */
const OWN: readonly (keyof Sheet)[] = ["notes", "markers", "shapes", "views", "north", "layerStates", "layerIsolation", "enlargedPlans", "viewport", "handLayout", "customPage", "customTable", "pathways", "sheetTable"];

/** What a Device's plan alone draws: where it sits, its turn, its size, its tag's spot, its cone and ring. */
// Not `tagKept`: Plot writes that itself when a Sheet opens, with no step (main.ts keepTagSpotsNow).
const ON_PLAN = ["placement", "sizeOverride", "view", "range", "tagAt", "rotationDeg", "pin"] as const;
const onPlanPart = (device: PlotDocument["devices"][number]): unknown[] => ON_PLAN.map((key) => device[key] ?? null);

const same = (a: unknown, b: unknown): boolean => a === b || JSON.stringify(a) === JSON.stringify(b);

/**
 * One of a Sheet's own fields, less what Plot writes by itself. The Notes frame
 * finds its corner when a Sheet opens, with no step (main.ts settleNotesTo), so
 * where it sits is left out: every older step would differ from the open Sheet.
 */
function ownPart(sheet: Sheet, key: keyof Sheet): unknown {
  if (key === "notes" && sheet.notes) return { ...sheet.notes, xIn: 0, yIn: 0 };
  return sheet[key];
}

/** The Sheet to open so the step shows, or null to stay on the open one. */
export function sheetToShowStep(before: PlotDocument, after: PlotDocument, openId: string | null): string | null {
  if (!openId) return null;
  /** Sheets the step is drawn on, and Sheets whose Devices it only says something new about. */
  const drawn: string[] = [];
  const said: string[] = [];
  const add = (list: string[], id: string | undefined): void => {
    if (id && !list.includes(id)) list.push(id);
  };

  const was = new Map(allSheets(before).map((sheet) => [sheet.id, sheet]));
  const now = allSheets(after);
  for (const sheet of now) {
    const old = was.get(sheet.id);
    // A Sheet the step brings back (Undo after Delete Sheet, Redo after Add Sheet) is the whole of what it
    // draws: third-path walk, 2026-11-10, a deleted floor came back behind the riser Plot had opened instead.
    // A page Plot draws comes and goes with the job, so it opens nothing.
    if (!old) {
      if (!sheet.generated) add(drawn, sheet.id);
      continue;
    }
    if (old === sheet) continue;
    // A page Plot draws that the step swapped for another under the same number is a new page too: a closet
    // added turns G01 from the Cable Schedule into the Enclosure Schedule, and Undo of it, pressed on the
    // plan, opened G01 (second round walk, 2026-11-10).
    if (old.generated && sheet.generated && old.generated.key !== sheet.generated.key) continue;
    if (OWN.some((key) => !same(ownPart(old, key), ownPart(sheet, key)))) add(drawn, sheet.id);
  }

  const oldDevices = new Map(before.devices.map((device) => [device.id, device]));
  const placed = (device: PlotDocument["devices"][number] | undefined): string | undefined => (device?.placement.kind === "placed" ? device.placement.sheetId : undefined);
  for (const device of after.devices) {
    const old = oldDevices.get(device.id);
    oldDevices.delete(device.id);
    if (old === device) continue;
    if (!old) {
      add(said, placed(device));
      continue;
    }
    if (same({ ...old, tagKept: null }, { ...device, tagKept: null })) continue;
    const list = same(onPlanPart(old), onPlanPart(device)) ? said : drawn;
    add(list, placed(old));
    add(list, placed(device));
  }
  for (const gone of oldDevices.values()) add(said, placed(gone));

  const live = (list: string[]): string[] => list.filter((id) => now.some((sheet) => sheet.id === id));
  const onPlan = live(drawn);
  const inWords = live(said);
  if (onPlan.includes(openId) || inWords.includes(openId)) return null;
  if (onPlan.length > 0) return onPlan[0]!;
  const open = now.find((sheet) => sheet.id === openId);
  return open?.kind === "plan" ? inWords[0] ?? null : null;
}
