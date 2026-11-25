import { deviceField, type Device } from "./device.ts";
import { doorPartRole, keptParts } from "./door-kept.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import type { Typical } from "./typicals.ts";

/**
 * What a door's own hardware words say, read off its Hardware, Description and Location (blind test set 5 job 04,
 * Avon ES): "Exit device with no electric hardware" and "Has electric locking hardware" went unread, so the strike
 * stayed by others and a kept lock was bought new unless the designer typed --lockModel and --kept.
 *
 * - An exit device with no electric hardware takes a surface rim strike for the bar's latch: EDC's Avon ES design
 *   (REV A 2-20-2025, Doors 3 and 5: "New HES 9600 RIM Strike for Exit Device 3/4 Latch"; calculator 2 x HES 9600-630).
 * - A door that keeps its electric hardware reuses it: Avon Doors 1, 2 and 4 ("Reuse the electronic hardware currently
 *   installed"), Washington Twp Library (hub job 46: inside doors, existing lock reused, no REX).
 * - Neither door takes a REX motion sensor: the bar or the kept hardware lets people out. Avon buys no REX on any of its
 *   five doors (calculator Hardware+ BOM); Meadowbrook ES (hub job 167) and Washington Twp leave the motion REX off the
 *   same doors. Verkada's A8 note says to turn off door-forced-open alerts on a door with no REX.
 */
const EXIT_DEVICE = /\b(exit devices?|panic (bars?|hardware|devices?)|crash ?bars?|push ?bars?|rim exits?)\b/i;
const NO_ELECTRIC = /\b(?:no|non|not)[\s-]*(?:electric|electrified|electronic)|\bmechanical only\b/i;
const ELECTRIC = /\b(electric|electrified|electronic|maglocks?|mag locks?|strikes?|electric locks?)\b/i;
const KEPT_WORDS = /\b(existing|reuse[sd]?|re-use[sd]?|reusing|keeps?|kept|in place|from the old system|old)\b/i;
const LATCH_RETRACTION = /\b(latch retraction|QEL|EL exit|electrified exit devices?|electric exit devices?)\b/i;

/** The words that describe the door's hardware. */
export function doorHardwareText(fields: { readonly hardware?: string; readonly description?: string; readonly location?: string }): string {
  return [fields.hardware, fields.description, fields.location].map((text) => text ?? "").join(" ");
}

export type HardwareWords = { readonly exitDevice: boolean; readonly noElectric: boolean; readonly keepsElectric: boolean; readonly latchRetraction: boolean };

/** What the words say about the door's hardware. */
export function readHardwareWords(text: string): HardwareWords {
  const noElectric = NO_ELECTRIC.test(text);
  const latchRetraction = LATCH_RETRACTION.test(text) && !noElectric;
  return {
    exitDevice: EXIT_DEVICE.test(text),
    noElectric,
    keepsElectric: !noElectric && KEPT_WORDS.test(text) && ELECTRIC.test(text),
    latchRetraction,
  };
}

/** The door's hardware lets people out with no REX: an exit device with no electric hardware, or electric hardware it keeps. */
export function egressWithoutRex(words: HardwareWords, keptLock: boolean): boolean {
  if (words.latchRetraction) return false;
  return (words.exitDevice && words.noElectric) || words.keepsElectric || keptLock;
}

/**
 * The no-REX twin a Verkada reader door takes when no --typical was typed and its words say the hardware lets people
 * out: library A8 in place of the Block's A6. Null otherwise.
 */
export function noRexTwinCode(typicals: readonly Typical[], defaultTypicalId: string | undefined, text: string, keptText: string): string | null {
  if (defaultTypicalId === undefined) return null;
  const own = defaultTypicalId === "lib-door-a6" || typicals.some((t) => t.id === defaultTypicalId && t.library?.id === "lib-door-a6");
  if (!own) return null;
  const keptLock = /\b(locks?|strikes?|hardware|lock hardware|exit devices?|all|everything)\b/i.test(keptText);
  return egressWithoutRex(readHardwareWords(text), keptLock) ? "A8" : null;
}

const isLibrary = (typical: Typical, id: string): boolean => typical.id === id || typical.library?.id === id;

/**
 * Hints for one door whose words and Typical disagree: each offers the change, never makes it. Empty when they agree,
 * on a reader swap (its hardware is all kept) or with no Typical.
 */
export function doorHardwareHints(device: Device, typical: Typical | null | undefined): string[] {
  if (!typical || readerSwapOnly(device)) return [];
  const text = doorHardwareText({ hardware: deviceField(device, "hardware"), description: device.description, location: deviceField(device, "location") });
  const words = readHardwareWords(text);
  const kept = keptParts(device);
  const tag = device.name;
  const lockRows = typical.parts.filter((part) => doorPartRole(part) === "lock");
  const strike = lockRows.find((part) => /\bstrike\b/i.test(part.description));
  const typedLock = deviceField(device, "lockModel").trim();
  const out: string[] = [];
  if (words.exitDevice && words.noElectric && strike && strike.byOthers && !typedLock && !kept.has("lock")) {
    out.push(`${tag}: the door has an exit device with no electric hardware, and its strike is by others. To buy a surface rim strike for the exit device's latch: plot device set <job> ${tag} --lockModel "HES 9600-630".`);
  }
  if (words.keepsElectric && lockRows.length && !kept.has("lock")) {
    out.push(`${tag}: the door keeps its electric locking hardware, but its Typical draws a new lock. To keep it and land it on the new controller: plot device set <job> ${tag} --kept lock.`);
  }
  if (words.latchRetraction && strike && (isLibrary(typical, "lib-door-a6") || isLibrary(typical, "lib-door-a8"))) {
    out.push(`${tag}: the door has an exit device with electric latch retraction, but its Typical draws an electric strike. For the exit device's own latch retraction: plot device set <job> ${tag} --typical library:A28.`);
  }
  const rex = typical.parts.some((part) => doorPartRole(part) === "rex" && !part.existing) && !kept.has("rex");
  if (rex && isLibrary(typical, "lib-door-a6") && egressWithoutRex(words, kept.has("lock"))) {
    out.push(`${tag}: the door's own hardware lets people out, so it may need no REX motion sensor. For the same door with no REX, on the same composite cable: plot device set <job> ${tag} --typical library:A8 --cable L.`);
  }
  return out;
}
