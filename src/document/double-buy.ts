import type { BomItem } from "./bom-items.ts";
import { cliWord } from "./cli-word.ts";
import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { panelJob, type PanelHost } from "./panel-layout/index.ts";
import { TURNSTILE_LANE_ROW, turnstileBankRows } from "./set-schedules/bom-turnstile.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * A line he typed under the Bill of Materials' Other Items for something Plot now buys itself. 550 Madison's round 1
 * file kept "Optical turnstile, 5 lanes (6 pedestals)" beside fix 104's turnstile bank (5 master and 1 end pedestal,
 * Schneider's SEC-T01 p.73), so the bank was bought twice with no word (blind test set 6, job 04 round 5 rough 4). Fix
 * 104 warns for hand OC4/8 boards beside the AMAG elevator controller ("Floor relays bought twice"); this is the same
 * warning for an Other Items line: the turnstile bank, and the AMAG M2150-ELEV elevator controller.
 */

type Host = PanelHost & { readonly bomItems?: readonly BomItem[]; readonly devices: readonly Device[]; readonly typicals: readonly Typical[] };

const TURNSTILE_WORDS = /\b(turnstiles?|speed ?gates?|optical (barriers?|lanes?)|pedestals?)\b/i;
const ELEVATOR_WORDS = /\b(elevator controller|M2150-ELEV|floor (select|selection|relay)s?)\b/i;

const itemWords = (item: BomItem): string => [item.item, item.description, item.maker, item.partNumber].join(" ");
const itemName = (item: BomItem): string => item.description.trim() || item.item.trim() || item.partNumber.trim();
const removeLine = (item: BomItem, job: string): string => `plot bom remove ${job === "<job>" ? job : cliWord(job)} --id ${item.id}`;

/** The T1 lanes on the job, by Sheet: each Sheet's lanes stand as one bank (bom-turnstile.ts). */
function turnstileBanks(host: Host): number[] {
  const banks = new Map<string, number>();
  for (const device of host.devices) {
    if (!isWork(device)) continue;
    const typical = deviceTypical(host as never, device);
    if (!typical?.parts.some((row) => row.byOthers && TURNSTILE_LANE_ROW.test(row.description))) continue;
    const sheet = device.placement.kind === "placed" ? device.placement.sheetId : "";
    banks.set(sheet, (banks.get(sheet) ?? 0) + 1);
  }
  return [...banks.values()];
}

/** One warning a typed line Plot now buys, in the words of fix 104's "Floor relays bought twice". */
export function doubleBuyWarnings(host: Host, job = "<job>"): string[] {
  const items = (host.bomItems ?? []).filter((item) => item.qty !== 0 && !item.option);
  if (items.length === 0) return [];
  const out: string[] = [];
  const banks = turnstileBanks(host);
  if (banks.length) {
    const rows = turnstileBankRows(banks);
    const lanes = banks.reduce((sum, n) => sum + n, 0);
    const bank = `${rows[0]!.qty} master and ${rows[1]!.qty} end pedestal${rows[1]!.qty === 1 ? "" : "s"} for ${lanes} lane${lanes === 1 ? "" : "s"} on Type T1`;
    for (const item of items.filter((one) => TURNSTILE_WORDS.test(itemWords(one)))) {
      out.push(`Turnstiles bought twice: you added "${itemName(item)}" under Other Items, and Plot now buys the turnstile bank (${bank}). If your line was for these lanes, remove it: ${removeLine(item, job)}`);
    }
  }
  const elevators = panelJob(host).builds.flatMap((build) => build.elevatorTags ?? []);
  if (elevators.length) {
    for (const item of items.filter((one) => ELEVATOR_WORDS.test(itemWords(one)))) {
      out.push(`Elevator controller bought twice: you added "${itemName(item)}" under Other Items, and Plot now buys the AMAG M2150-ELEV elevator controller (${elevators.join(", ")}) for the cabs' floor relays. If your line was for the cabs, remove it: ${removeLine(item, job)}`);
    }
  }
  return out;
}
