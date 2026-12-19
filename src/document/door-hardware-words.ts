import { deviceField, type Device } from "./device.ts";
import { doorPartRole, keptParts } from "./door-kept.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import type { Typical } from "./typicals.ts";
import { isOwnerFurnished, statusOf } from "./device-status.ts";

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

/** Words that say where a reader mounts: on the door frame's mullion, or on a wall of some kind. */
const MOUNT_WORDS = /\b(mullion|brick|block|cmu|concrete|stone|masonry|drywall|gypsum|sheet ?rock|wall|gang box|backbox|back box|single gang)\b/i;

/**
 * A new Verkada AD34 reader whose mount nobody has said: Plot buys its ACC-AD-BP backplate (bom.ts), which a reader on
 * the door's mullion does not take. Avon ES (blind test set 5 job 04, round 2 gap 1): five backplates bought, EDC's three,
 * with Doors 2 to 5 "New mullion mounted AD34 Reader" and nothing asked. False when the Typical keys the backplate itself.
 */
export function readerMountUnknown(device: Device, typical: Typical | null | undefined): boolean {
  if (!typical || statusOf(device) === "relocate" || isOwnerFurnished(device)) return false;
  const readers = typical.parts.filter((row) => /^verkada$/i.test(row.maker.trim()) && /^AD34\b/i.test(row.partNumber.trim()) && !row.byOthers && !row.existing && !/(?:^|,\s*|\(\s*)existing\b/i.test(row.description));
  if (readers.length === 0 || keptParts(device).has("reader") || typical.parts.some((row) => /^ACC-AD-BP/i.test(row.partNumber.trim()))) return false;
  const words = [deviceField(device, "wallType"), deviceField(device, "surface"), deviceField(device, "model"), deviceField(device, "location"), deviceField(device, "hardware"), device.description ?? "", typical.subtitle ?? "", ...readers.map((row) => row.description)].join(" ");
  return !MOUNT_WORDS.test(words);
}

/**
 * One hint for the readers whose mount is not known, naming the Wall type that settles each: a mullion takes no backplate,
 * a wall keeps it. Null when every reader's mount is known.
 */
export function readerMountHint(tags: readonly string[], job?: string): string | null {
  if (tags.length === 0) return null;
  const shown = tags.length > 6 ? `${tags.slice(0, 6).join(", ")} and ${tags.length - 6} more` : tags.length === 1 ? tags[0]! : `${tags.slice(0, -1).join(", ")} and ${tags.at(-1)}`;
  const one = tags.length === 1;
  // A ready line that sets every reader it names, with the job's own name (Avon ES, set 5 job 04 round 3: the hint named
  // four readers and gave a command for the first only). One reader takes the job's name too: a literal <job> does not
  // paste (blind test set 9 round 4). With no job named, the line keeps the <job> placeholder.
  const set = job ? `plot device set "${job}" ${tags.join(" ")} --wallType Mullion` : `plot device set <job> ${tags[0]} --wallType Mullion`;
  const mullion = one || !job ? `A reader on the door's mullion needs none: ${set}.` : `A reader on the door's mullion needs none. To set them all: ${set}.`;
  // The line sets every reader it names to Mullion, so a wall reader pasted with it would lose its backplate (set 1
  // Lopatcong MS round 13 rough spot): say plainly to take wall readers out first. One reader keeps fixes-75's words.
  const wall = one || !job
    ? "A reader on a wall keeps it: --wallType Brick or --wallType Drywall."
    : "Before you paste it, take out any reader on a wall: a wall reader keeps its backplate. Set those with --wallType Brick or --wallType Drywall.";
  return `${shown}: Plot buys ${one ? "a backplate (ACC-AD-BP) for the reader" : "a backplate (ACC-AD-BP) for each reader"}, since nothing says how ${one ? "it mounts" : "they mount"}. ${mullion} ${wall}`;
}
