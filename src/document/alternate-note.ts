import type { Device } from "./device.ts";
import { alternateOf, alternatesIn, alternateWords } from "./device-alternate.ts";
import { isWork } from "./device-status.ts";

/**
 * The plan note that says which bid a plan's work is priced in. RSA's Anchorage support-sites set marks its add
 * alternate on the plan by a sheet note, not by a mark on each symbol: SN-E201 general note A, "Base bid: no work
 * required. Additive alternate #1: provide all work as shown on this sheet" (blind test set 9 job 04). No other bid
 * set in sets 1 to 9 marks an alternate on a plan. Plot's plans can hold base bid and alternate Devices side by side,
 * so the note names the alternate's Devices when the plan holds both.
 *
 * The note keeps these words as typed and prints the plan's own words when the set prints (note-refs.ts), so it
 * follows `device set --alternate` with no edit.
 */
export const BID_NOTE = "Add alternates: the Bid column of the schedules names the bid each Device is priced in.";

/** How many tags the note lists before it gives a count instead. */
const MAX_TAGS = 12;

/** The note's words on a plan: null when no work Device on it is in an add alternate. */
export function bidNoteWords(devices: readonly Device[], sheetId: string): string | null {
  const work = devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId && isWork(device));
  const numbers = alternatesIn(work);
  if (numbers.length === 0) return null;
  if (work.every((device) => alternateOf(device) !== null) && numbers.length === 1) return `Base bid: no work on this plan. ${alternateWords(numbers[0]!)}: all the work this plan shows.`;
  const each = numbers.map((n) => {
    const tags = work.filter((device) => alternateOf(device) === n).map((device) => device.name).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
    return `${alternateWords(n)}: ${tags.length > MAX_TAGS ? `${tags.length} Devices, marked in the schedules' Bid column` : tags.join(", ")}.`;
  });
  const rest = work.some((device) => alternateOf(device) === null) ? " The rest of this plan is the base bid." : "";
  return `${each.join(" ")}${rest}`;
}

/** True when the plan holds a work Device priced in an add alternate. */
export function holdsAlternates(devices: readonly Device[], sheetId: string): boolean {
  return bidNoteWords(devices, sheetId) !== null;
}
