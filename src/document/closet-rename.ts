import { sameBuilding } from "./closets.ts";
import { closetsOf, type Closet } from "./links/types.ts";
import type { Sheet } from "./sheet.ts";
import type { HomeHost } from "./closet-homes.ts";
import { homeRunCloset } from "./home-run-closet.ts";
import { DEFAULT_CLOSET } from "./pathways.ts";

/**
 * A closet's new name carries its words on the plans with it (UI audit 20,
 * made by Claude, Isaiah may overrule): every home run whose "TO" words named
 * the old name ("MDF", "MDF (120)") and every boxed tag that read exactly
 * "MDF (120)" take the new name in the same step, so one undo puts all of it
 * back. Before, the closet's Devices on a plan that showed it only by those
 * words re-homed to the other closet on the floor (closet-homes.ts reads them
 * by name). Only Sheets in the closet's own building change.
 */

type Host = { readonly closets?: readonly Closet[]; readonly sections: readonly { readonly sheets: readonly Sheet[] }[] };

const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");

/** The run's new words, or null when they do not name the old closet. */
export function renamedRunLabel(label: string, was: Pick<Closet, "name" | "room">, now: Pick<Closet, "name" | "room">): string | null {
  const words = squash(label);
  const old = squash(was.name);
  if (!words || !old) return null;
  if (words === old) return now.name;
  if (words.replace(/\(.*\)$/, "") !== old) return null;
  // "MDF (120)": keep the room part as he wrote it.
  const room = /\(([^)]*)\)\s*$/.exec(label)?.[1] ?? now.room;
  return `${now.name} (${room})`;
}

function renameOnSheet(sheet: Sheet, was: Closet, now: Closet): Sheet {
  let changed = false;
  const pathways = (sheet.pathways ?? []).map((run) => {
    if (run.kind !== "homeRun" || !run.toLabel) return run;
    const next = renamedRunLabel(run.toLabel, was, now);
    if (next === null || next === run.toLabel) return run;
    changed = true;
    return { ...run, toLabel: next };
  });
  const oldTag = `${was.name} (${was.room.trim()})`;
  const shapes = sheet.shapes.map((shape) => {
    if (shape.geom.kind !== "text" || !was.room.trim() || shape.geom.text.trim() !== oldTag) return shape;
    changed = true;
    return { ...shape, geom: { ...shape.geom, text: `${now.name} (${now.room.trim() || was.room.trim()})` } };
  });
  return changed ? { ...sheet, ...(sheet.pathways ? { pathways } : {}), shapes } : sheet;
}

/** The host with the renamed closet's home-run words and plain tags following its new name. */
export function renameClosetWords<H extends Host>(before: Host, after: H, closetId: string): H {
  const was = closetsOf(before).find((closet) => closet.id === closetId);
  const now = closetsOf(after).find((closet) => closet.id === closetId);
  if (!was || !now || squash(was.name) === squash(now.name)) return after;
  // Another closet still called the old name in this building keeps its words.
  if (closetsOf(after).some((closet) => closet.id !== closetId && squash(closet.name) === squash(was.name) && sameBuilding(closet.building ?? "", was.building ?? ""))) return after;
  let touched = false;
  const sections = after.sections.map((section) => {
    let hit = false;
    const sheets = section.sheets.map((sheet) => {
      const a = sheet.building?.trim() ?? "";
      const b = was.building?.trim() ?? "";
      if (a && b && !sameBuilding(a, b)) return sheet;
      const next = renameOnSheet(sheet, was, now);
      if (next !== sheet) hit = true;
      return next;
    });
    if (!hit) return section;
    touched = true;
    return { ...section, sheets };
  });
  return touched ? { ...after, sections } : after;
}

/**
 * The job's first closet takes over the stock "IDF-1" its home runs were drawn with (tester report #678): a home run drawn
 * before any closet exists gets the stock name (home-run-closet.ts), and once the main closet is added as MDF the Cable
 * Schedule ended the cable at MDF while its Pathway still said "Home run to IDF-1", and the plan still read TO IDF-1. In the
 * same step as the add, so one undo puts the words back. A first closet that is itself called IDF-1 leaves them as they are.
 */
export function retargetStockRuns<H extends Host & HomeHost>(before: Host, after: H): H {
  if (closetsOf(before).length > 0 || closetsOf(after).length === 0) return after;
  const stock = squash(DEFAULT_CLOSET);
  if (closetsOf(after).some((closet) => squash(closet.name) === stock)) return after;
  let touched = false;
  const sections = after.sections.map((section) => {
    let hit = false;
    const sheets = section.sheets.map((sheet) => {
      let changed = false;
      const pathways = (sheet.pathways ?? []).map((run) => {
        if (run.kind !== "homeRun" || squash(run.toLabel ?? "") !== stock) return run;
        const toLabel = homeRunCloset(after, run.deviceIds);
        if (squash(toLabel) === stock) return run;
        changed = true;
        return { ...run, toLabel };
      });
      if (!changed) return sheet;
      hit = true;
      return { ...sheet, pathways };
    });
    if (!hit) return section;
    touched = true;
    return { ...section, sheets };
  });
  return touched ? { ...after, sections } : after;
}
