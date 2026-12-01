import type { PlotDocument } from "../document/model.ts";
import type { PlanWord } from "../document/plan-places.ts";
import type { Sheet } from "../document/sheet.ts";
import { ArgsError, flag, type Args } from "./args.ts";
import { sheetPlanWords } from "./plan-place-words.ts";
import { findSheetRef } from "./refs.ts";

/**
 * Doors placed by the number the plan prints at each one (blind test set 7 job 01 gap 7: 47 readers went on by
 * hand from `plan text --find`, read off the architect's door tags one at a time). `device add --sheet B04 --doors
 * 10P34A,10P34B` drops one Device on each door tag, its Door field set to the number; a --from row with a door and a
 * sheet but no spot does the same. A number the plan does not print, or prints in two places, is left out and named.
 */

export type DoorTagResult = { readonly rows: Args[]; readonly notOnPlan: string[]; readonly twice: string[] };

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Where a door number sits in one run of plan words: the middle of its letters, or null when the run does not hold it. */
export function doorTagSpot(word: PlanWord, door: string): { x: number; y: number } | null {
  const hit = new RegExp(`(^|[^A-Za-z0-9-])(${escape(door.trim())})(?=$|[^A-Za-z0-9-])`, "i").exec(word.text);
  if (!hit) return null;
  const start = hit.index + hit[1]!.length;
  const share = (start + hit[2]!.length / 2) / Math.max(1, word.text.length);
  const round = (n: number) => Math.round(n * 100) / 100;
  if (word.turned) return { x: round((word.x0 + word.x1) / 2), y: round(word.y0 + (word.y1 - word.y0) * share) };
  return { x: round(word.x0 + (word.x1 - word.x0) * share), y: round((word.y0 + word.y1) / 2) };
}

/** The words a Sheet's plan shows: those inside its crop, when it has one. */
function shownWords(sheet: Sheet, words: readonly PlanWord[]): PlanWord[] {
  const underlay = sheet.viewport.underlay;
  const clip = underlay?.clip;
  if (!underlay || !clip) return [...words];
  const k = underlay.placement.widthIn / underlay.source.width;
  return words.filter((word) => {
    const x = ((word.x0 + word.x1) / 2 - underlay.placement.xIn) / k;
    const y = ((word.y0 + word.y1) / 2 - underlay.placement.yIn) / k;
    return x >= clip.x0 && x <= clip.x1 && y >= clip.y0 && y <= clip.y1;
  });
}

/** The spots one door number takes on a Sheet's plan: one per place it prints (two runs within an inch are one). */
export function doorTagSpots(words: readonly PlanWord[], door: string): { x: number; y: number }[] {
  const spots: { x: number; y: number }[] = [];
  for (const word of words) {
    const spot = doorTagSpot(word, door);
    if (spot && !spots.some((one) => Math.hypot(one.x - spot.x, one.y - spot.y) < 1)) spots.push(spot);
  }
  return spots;
}

/** --doors split into one row a door, and each row with a door and a Sheet but no spot put on its door tag. */
export async function withDoorTagSpots(doc: PlotDocument, rows: readonly Args[]): Promise<DoorTagResult> {
  const expanded = rows.flatMap((row): Args[] => {
    const doors = flag(row, "doors");
    if (doors === undefined) return [row];
    if (flag(row, "at") !== undefined) throw new ArgsError("--doors puts each Device on its door tag, so it takes no --at. Give one or the other.");
    if (flag(row, "door") !== undefined) throw new ArgsError("--doors sets each Device's Door from the list. Leave out --door.");
    if (flag(row, "sheet") === undefined) throw new ArgsError("--doors needs the plan Sheet that prints the door tags, like --sheet B04.");
    const list = doors.split(",").map((one) => one.trim()).filter(Boolean);
    if (list.length === 0) throw new ArgsError("Give --doors the door numbers the plan prints, like --doors 101A,101B.");
    const flags = new Map([...row.flags].filter(([name]) => name !== "doors"));
    return list.map((door) => ({ positional: row.positional, flags: new Map([...flags, ["door", [door]]]) }));
  });
  const cache = new Map<string, PlanWord[]>();
  const notOnPlan: string[] = [];
  const twice: string[] = [];
  const out: Args[] = [];
  for (const row of expanded) {
    const door = flag(row, "door")?.trim();
    const sheetRef = flag(row, "sheet");
    if (!door || sheetRef === undefined || flag(row, "at") !== undefined) {
      out.push(row);
      continue;
    }
    const sheet = findSheetRef(doc, sheetRef);
    if (!cache.has(sheet.id)) cache.set(sheet.id, shownWords(sheet, await sheetPlanWords(sheet)));
    const words = cache.get(sheet.id)!;
    if (words.length === 0) throw new ArgsError(`${sheetRef.toUpperCase()}'s plan has no words Plot can read, so it can't find door ${door}. Give the spot with --at x,y.`);
    const spots = doorTagSpots(words, door);
    if (spots.length === 1) out.push({ positional: row.positional, flags: new Map([...row.flags, ["at", [`${spots[0]!.x},${spots[0]!.y}`]]]) });
    else if (spots.length === 0) notOnPlan.push(door);
    else twice.push(`${door} prints at ${spots.map((one) => `${one.x},${one.y}`).join(" and ")}: give the spot with --at.`);
  }
  if (out.length === 0) {
    const why = [notOnPlan.length ? `The plan does not print ${notOnPlan.join(", ")}.` : "", ...twice].filter(Boolean).join(" ");
    throw new ArgsError(`No Device placed. ${why}`);
  }
  return { rows: out, notOnPlan, twice };
}
