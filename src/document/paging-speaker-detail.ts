import { deviceField, type Device, type Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { edcSoldAs, productNamedIn } from "./systems/products.ts";
import { tiesIntoExistingPaging } from "./systems/paging-tie-in.ts";
import type { CableType } from "./cable-types.ts";
import type { TypicalSpec } from "./typical-gen/types.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { keyNumbers } from "./typical-gen/parts.ts";
import type { Typical } from "./typicals.ts";
import { tapList } from "./part-ratings.ts";
import { withKnown } from "./part-ratings-known.ts";
import { sameTap } from "./systems/speaker-taps.ts";
import { tapWords, wattsText } from "./systems/tap-text.ts";
import { withAmpModelWords } from "./systems/amp-words.ts";
import { isVolumeControl, pagingZones, tapLineV, zoneKey, zoneLineV } from "./systems/paging-zones.ts";

/**
 * A paging speaker's detail as this job prints it (KAL-737, blind test 05 round 3 gap 2, NWR7):
 *
 * - The model the Bill of Materials buys. Every speaker typed LENSSPKR2 buys Bogen's S86T725PG8WVR (EDC's NWR7
 *   Elements list, SO 118541), but V01's key named the library's S86T725PG8WBR. When every speaker on the Typical
 *   carries one typed model that names a product of the key row's maker, that row names it.
 * - A speaker-only add-on (paging-tie-in.ts) has no amplifier, cabinet or zone of EDC's: EDC's NWR7 Layouts pp.1 to 4
 *   draw 24 speakers and nothing else, and Hazlet's scope (ClickUp rebuild 24) ties "the new speakers into existing
 *   loops". Its detail draws the speaker line from the owner's existing line, with tie-in words in place of the zone's.
 *
 * Only the printed detail changes; the job's Typical stays as it is. Made by Claude 2026-11-17; Isaiah may overrule.
 */

type Host = { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[]; readonly stencil?: Stencil; readonly cableTypes?: readonly CableType[] };

export const TIE_IN_HOME = "From Existing Paging Line (Field Verify)";
export const TIE_IN_OPERATION = "The owner's existing paging system drives the new speakers. They hang in parallel on its speaker line; no end-of-line device.";
/** A tie-in speaker's cable takes the speaker's own tag (links/resolve.ts), so SPK-021 runs SPK-021: no zone rule. */
export const TIE_IN_LABEL_RULE = "The speaker's tag";
export const TIE_IN_NOTES = [
  "1. Loop the speaker line in and out on each speaker's terminals.",
  "2. Tie each new speaker into the nearest existing speaker line. Field verify the line's voltage (25 V or 70 V) and that its amplifier has the watts for the new taps.",
  "3. Set each speaker's tap for that voltage.",
  "4. 18/2 (U1) by default. Use 16/2 (U1H) where Bogen's wire loss chart says 18/2 is too long.",
];

const memo = new WeakMap<Typical, { key: string; out: Typical }>();

const onTypical = (host: Host, typical: Typical): Device[] => host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));

/** The part number every speaker's typed model buys, when they share one of the key row's maker; else null. */
function boughtNumber(devices: readonly Device[], maker: string): string | null {
  const models = new Set(devices.map((device) => deviceField(device, "model").trim().toUpperCase()));
  if (models.size !== 1) return null;
  const model = [...models][0]!;
  if (!model) return null;
  const product = edcSoldAs(model) ?? productNamedIn(model);
  return product && product.maker.trim().toLowerCase() === maker.trim().toLowerCase() ? product.model : null;
}

/** The wiring with its amplifier and cabinet gone: the line comes down from the owner's existing line. */
function tieInWiring(spec: TypicalSpec): TypicalSpec | null {
  const lines = spec.avLines ?? [];
  const fromAmp = (part: string | undefined): boolean => !!part && spec.parts.some((one) => one.id === part && one.kind === "amplifier");
  if (!lines.some((line) => fromAmp(line.from?.part))) return null;
  // The amplifier and the wall cabinet it hangs in; the speaker's own back can stays.
  const gone = new Set(spec.parts.filter((part) => part.kind === "amplifier" || (part.role === "enclosure" && part.slot === "backboard")).map((part) => part.id));
  const cables = new Set(lines.filter((line) => fromAmp(line.from?.part)).map((line) => line.cable));
  const { labelLegend: _legend, ...plain } = spec;
  return {
    ...plain,
    parts: spec.parts.filter((part) => !gone.has(part.id)),
    deviceOrder: spec.deviceOrder?.filter((id) => !gone.has(id)),
    avLines: lines.map((line) => (fromAmp(line.from?.part) ? { cable: line.cable, drops: line.drops, ...(line.end ? { end: line.end } : {}) } : line)),
    // A tie-in speaker's cable takes its own tag (resolve.ts): no amplifier or zone number to spell out.
    cables: spec.cables.map((cable) => {
      if (!cables.has(cable.id)) return cable;
      const { label: _label, ...rest } = cable;
      return { ...rest, home: TIE_IN_HOME };
    }),
    operation: { heading: "Tie-In Operation", paragraphs: [TIE_IN_OPERATION] },
    notes: { heading: spec.notes?.heading ?? "Notes:", paragraphs: TIE_IN_NOTES },
  };
}

/** The Typical as its detail prints on this job: the same object when nothing changes. */
export function withPagingSpeakerJob(host: Host, typical: Typical): Typical {
  if (typical.kind !== "av" || !host.stencil || !host.typicals) return typical;
  const devices = onTypical(host, typical);
  if (devices.length === 0) return typical;
  const lead = typical.parts.find((part) => part.key === 1);
  const number = lead ? boughtNumber(devices, lead.maker) : null;
  const swap = !!number && !!lead && number.toUpperCase() !== lead.partNumber.trim().toUpperCase();
  const wiring = typicalWiring(typical);
  const tieIn = wiring && devices.every((device) => tiesIntoExistingPaging(host as never, device)) ? tieInWiring(wiring) : null;
  const tap = wiring ? jobTap(host, wiring, devices) : null;
  const selector = wiring && !tieIn ? selectorNote(host, wiring, devices) : null;
  if (!swap && !tieIn && !tap && !selector) return typical;
  const key = `${swap ? number : ""}|${tieIn ? "tie-in" : ""}|${tap ? `${tap.watts ?? "own"}@${tap.lineV}` : ""}|${selector ?? ""}`;
  const was = memo.get(typical);
  if (was?.key === key) return was.out;
  const parts = swap ? typical.parts.map((part) => (part === lead ? { ...part, partNumber: number!, description: withAmpModelWords(part.description, lead.partNumber.trim(), number!) } : part)) : typical.parts;
  // The drawn speaker names the bought model too, so `typical show` reads one model (NWR7, blind test 05 round 4 gap 3).
  const drawn = tieIn ?? wiring;
  const tapped = tap && drawn ? withJobTap(drawn, tap) : drawn;
  const named = swap && tapped ? withLeadModel(tapped, lead!.partNumber.trim(), number!) : tapped;
  // The Typical's own notes print over its wiring's (typical-gen-input.ts), so the tie-in words go on both.
  const notes = typical.notes.map((note) => {
    const said = tap ? withTapNote(note, tap.lineV) : note;
    return selector ? said.replace(ON_THE_PLAN, selector) : said;
  });
  const out: Typical = {
    ...typical,
    parts,
    ...(named && named !== wiring ? { wiring: named } : {}),
    ...(notes.some((note, at) => note !== typical.notes[at]) ? { notes } : {}),
    ...(tieIn ? { notes: TIE_IN_NOTES, cableLabelRule: TIE_IN_LABEL_RULE } : {}),
  };
  memo.set(typical, { key, out });
  return out;
}

/** The wiring with its key 1 part named as the model bought: "Bogen S86T725PG8WBR" becomes "Bogen S86T725PG8WVR". */
function withLeadModel(spec: TypicalSpec, was: string, now: string): TypicalSpec {
  const lead = [...keyNumbers(spec)].find(([, key]) => key === 1)?.[0];
  const part = spec.parts.find((one) => one.id === lead);
  if (!part || !was || !(part.productId ?? "").includes(was)) return spec;
  // An amplifier's watts follow its model too (Amity V03, blind test 04 round 5 gap 2).
  const renamed = (text: string | undefined) => (text === undefined ? undefined : withAmpModelWords(text, was, now));
  const next = { productId: renamed(part.productId)! };
  // The loop's other speakers draw the same product under the lead's key number.
  const same = (one: (typeof spec.parts)[number]) => one === part || one.productId === part.productId;
  const ids = new Set(spec.parts.filter(same).map((one) => one.id));
  // A cabinet's board names it as well: V18's "NQ-A4060-G2" board under an NQ-A4120-G2 key.
  const context = spec.context as { views?: { layout?: { part?: string; words: string; w: number; h: number }[][] }[] };
  const views = context.views?.map((view) => (!view.layout ? view : { ...view, layout: view.layout.map((row) => row.map((cell) => (cell.part && ids.has(cell.part) ? { ...cell, words: renamed(cell.words)! } : cell))) }));
  return {
    ...spec,
    ...(views ? { context: { ...spec.context, views } as TypicalSpec["context"] } : {}),
    parts: spec.parts.map((one) => (same(one) ? { ...one, productId: next.productId, ...(one.keyText ? { keyText: renamed(one.keyText) } : {}), ...(one.nameLines ? { nameLines: one.nameLines.map((line) => renamed(line)!) } : {}) } : one)),
  };
}

/** The tap the job's speakers take: one watts for all, or null when each sample speaker keeps its own watts. */
type JobTap = { readonly watts: number | null; readonly lineV: 70 | 25 };

/**
 * V11's note on the line's voltage, at the voltage the zone runs: "Every speaker on the zone uses 70 V taps" printed on
 * a job whose zones all run at 25 V (blind test 8 job 01, Fox Lane HS: every speaker tapped 1/2, 1 or 2 W at 25 V).
 */
const VOLTS_NOTE = /^(\d+\.\s*)Every speaker on the zone uses 70 V taps; never an orange, red or brown \(25 V only\) lead\.$/;
const withTapNote = (note: string, lineV: 70 | 25): string => (lineV === 25 ? note.replace(VOLTS_NOTE, "$1Every speaker on the zone uses 25 V taps.") : note);

/**
 * The line voltage a Device runs at: its own Tap ("1 W @ 25 V"), else its amplifier's Zone list ("Classrooms @ 25 V").
 * A volume control has no tap: its line is its zone's, when the zone's speakers all run at one voltage.
 */
export function lineVOf(host: Host, device: Device): 70 | 25 | null {
  const own = tapLineV(device);
  if (own) return own;
  if (!isVolumeControl(host as never, device)) return zoneLineV(host as never, device);
  const key = zoneKey(deviceField(device, "zone"));
  const zone = key ? pagingZones(host as never).find((one) => one.key === key || one.key.startsWith(`${key}@`)) : undefined;
  return zone && zone.lineVs.length === 1 ? zone.lineVs[0]! : null;
}

const ON_THE_PLAN = "Set the horn's selector to the position on the plan.";

/**
 * V3's note on the selector when its horns take different taps (a gym's at 15 W, the rest at 7.5 W): the drawn horn shows
 * one position, so the note gives each tap's. Null when they all take one, or a tap has no position on the sheet.
 */
function selectorNote(host: Host, spec: TypicalSpec, devices: readonly Device[]): string | null {
  const own = ownSpeaker(spec);
  const words = own?.tapText ? POSITION_WORDS.exec(own.tapText) : null;
  if (!own || !words) return null;
  const taps = new Map<string, { watts: number; lineV: 70 | 25; at: number }>();
  for (const device of devices) {
    const watts = wattsText(deviceField(device, "tap")) ?? own.tapWatts ?? wattsText(words[1]!);
    const lineV = lineVOf(host, device) ?? (Number(words[2]) as 70 | 25);
    const at = watts === null ? -1 : settingsOf(own, lineV).findIndex((one) => sameTap(one, watts));
    if (watts === null || at < 0) return null;
    taps.set(`${lineV}|${at}`, { watts, lineV, at });
  }
  const rows = [...taps.values()].sort((a, b) => a.lineV - b.lineV || a.watts - b.watts);
  if (rows.length < 2 || !POSITIONS[own.productId]) return null;
  return `Set each horn's selector for its tap on the schedule: ${rows.map((row) => `${tapWords(row.watts)} W @ ${row.lineV} V is position ${POSITIONS[own.productId]![row.lineV][row.at]}`).join(", ")}.`;
}

/** "Tap: 1 W @ 70 V", with any words after it kept: V20's "Tap: 1 W @ 70 V (rotary switch)". */
const TAP_WORDS = /^Tap:\s*([\d/.]+)\s*W\s*@\s*(70|25)\s*V(\s*\(.*\))?$/i;
/** A horn set by a numbered selector: V3's "Tap: Position 4 (7.5 W @ 70 V)". */
const POSITION_WORDS = /^Tap:\s*Position\s*\d\s*\(\s*([\d/.]+)\s*W\s*@\s*(70|25)\s*V\s*\)$/i;
const tapIn = (text: string | undefined): RegExpExecArray | null => (text ? TAP_WORDS.exec(text) ?? POSITION_WORDS.exec(text) : null);

/**
 * The selector position for each of a horn's watt settings, biggest first, as part-ratings-known.ts lists them. Bogen's
 * SPT15A tap sheet (component-primer.md, V3): positions 5 to 1 on a 70 V line, 7 to 3 on a 25 V line.
 */
const POSITIONS: Readonly<Record<string, { readonly 70: readonly number[]; readonly 25: readonly number[] }>> = {
  "Bogen SPT15A": { 70: [5, 4, 3, 2, 1], 25: [7, 6, 5, 4, 3] },
};

type Part = TypicalSpec["parts"][number];
const settingsOf = (part: Part, lineV: 70 | 25): number[] => tapList((lineV === 25 ? withKnown(part).ratings?.taps25 : withKnown(part).ratings?.taps70) ?? "") ?? [];

/** The tap as a part with no tap terminal prints it: its selector's position, or its watts. Null when its sheet gives no such setting. */
function settingWords(part: Part, watts: number, lineV: 70 | 25): string | null {
  const at = settingsOf(part, lineV).findIndex((one) => sameTap(one, watts));
  if (at < 0) return null;
  const words = `${tapWords(watts)} W @ ${lineV} V`;
  if (!POSITION_WORDS.test(part.tapText ?? "")) return `Tap: ${words}`;
  const position = POSITIONS[part.productId]?.[lineV][at];
  return position === undefined ? null : `Tap: Position ${position} (${words})`;
}

/**
 * The terminal the line lands on for this tap: the strip terminal that gives these watts ("1W", "1/2W"), or on a
 * speaker that sets its watts on a rotary switch and takes the line on a 70 V or 25 V lead (V20's CSD2X2VRU), the
 * lead for the line's voltage. Null when the speaker has neither.
 */
const tapTerminalFor = (part: TypicalSpec["parts"][number], tap: { readonly watts: number; readonly lineV: 70 | 25 }): string | null => {
  if (/^(70|25)V$/i.test(part.tapTerminal ?? "")) return part.terminals.find((t) => t.name.toUpperCase() === `${tap.lineV}V`)?.name ?? null;
  return part.terminals.find((t) => /W$/i.test(t.name) && wattsText(t.name) === tap.watts)?.name ?? null;
};

/**
 * The one tap every speaker on the Typical takes on this job, as the AV and Paging Schedule prints it (its own Tap,
 * else the lead speaker's), when the drawing's sample speakers show another. NWR7 (blind test 05 round 5 gap 3):
 * K01 set all 24 speakers to 1 W @ 70 V, but V01's third speaker read "Tap: 2 W @ 70 V", the library's example of a
 * mixed loop, and an installer could set a 2 W tap from it. Null when the taps differ or the drawing already agrees.
 */
function jobTap(host: Host, spec: TypicalSpec, devices: readonly Device[]): JobTap | null {
  const own = ownSpeaker(spec);
  // A volume control's detail (V9) draws only the speakers after it, as far parts: they run on the control's zone line.
  const control = !own && devices.every((device) => isVolumeControl(host as never, device));
  const lead = own ?? (control ? spec.parts.find((part) => part.kind === "speaker" && !part.byOthers && !!part.tapText) : undefined);
  const words = tapIn(lead?.tapText);
  if (!lead || !words) return null;
  const leadWatts = lead.tapWatts ?? wattsText(words[1]!);
  const leadV = Number(words[2]) as 70 | 25;
  if (leadWatts === null) return null;
  const volts = new Set(devices.map((device) => lineVOf(host, device) ?? leadV));
  if (volts.size !== 1) return null;
  // Taps that differ from zone to zone on one voltage keep each sample speaker's watts and take the voltage (Fox Lane:
  // 1/2, 1 and 2 W, all at 25 V, printed every sample at 70 V and the line "70 V Zone Output").
  const watts = own ? new Set(devices.map((device) => wattsText(deviceField(device, "tap")) ?? leadWatts)) : new Set<number>();
  const tap: JobTap = { watts: watts.size === 1 ? [...watts][0]! : null, lineV: [...volts][0]! };
  return spec.parts.some((part) => retapped(part, tap)) ? tap : null;
}

const ownSpeaker = (spec: TypicalSpec): Part | undefined => spec.parts.find((part) => (part.kind === "speaker" || part.kind === "horn") && part.role !== "remote" && !part.byOthers);

/** The part with the job's tap, or null when it already shows it or cannot (no such terminal, other tap words). */
function retapped(part: TypicalSpec["parts"][number], tap: JobTap): TypicalSpec["parts"][number] | null {
  const words = part.kind === "speaker" || part.kind === "horn" ? tapIn(part.tapText) : null;
  if (!words) return null;
  const watts = tap.watts ?? part.tapWatts ?? wattsText(words[1]!);
  if (watts === null) return null;
  if (!part.tapTerminal) {
    const set = settingWords(part, watts, tap.lineV);
    return set === null || set === part.tapText ? null : { ...part, tapText: set, ...(part.tapWatts !== undefined ? { tapWatts: watts } : {}) };
  }
  const terminal = tapTerminalFor(part, { watts, lineV: tap.lineV });
  const text = `Tap: ${tapWords(watts)} W @ ${tap.lineV} V${words[3] ?? ""}`;
  if (!terminal || (terminal === part.tapTerminal && text === part.tapText)) return null;
  return { ...part, tapTerminal: terminal, tapText: text, ...(part.tapWatts !== undefined ? { tapWatts: watts } : {}) };
}

/** Every sample speaker set to the job's tap: its words, the screw the line lands on, and the line's landings. */
function withJobTap(spec: TypicalSpec, tap: JobTap): TypicalSpec {
  const moved = new Map<string, { from: string; to: string }>();
  let changed = false;
  const parts = spec.parts.map((part) => {
    const next = retapped(part, tap);
    if (!next) return part;
    if (part.tapTerminal) moved.set(part.id, { from: part.tapTerminal, to: next.tapTerminal! });
    changed = true;
    return next;
  });
  if (!changed) return spec;
  const land = (partId: string, terminal: string | null) => (terminal && moved.get(partId)?.from === terminal ? moved.get(partId)!.to : terminal);
  const paragraphs = spec.notes?.paragraphs.map((note) => withTapNote(note, tap.lineV));
  return {
    ...spec,
    parts,
    ...(spec.notes && paragraphs ? { notes: { ...spec.notes, paragraphs } } : {}),
    ...(spec.avLines ? { avLines: spec.avLines.map((line) => ({ ...line, drops: line.drops.map((drop) => ({ ...drop, lands: drop.lands.map((at) => land(drop.part, at)) })) })) } : {}),
    cables: spec.cables.map((cable) => ({
      ...cable,
      // The line's home names its voltage too: "To Amplifier, 70 V Zone Output" on a 25 V zone reads 25 V.
      ...(cable.home ? { home: cable.home.replace(/\b(70|25) V Zone Output\b/, `${tap.lineV} V Zone Output`) } : {}),
      conductors: cable.conductors.map((c) => ({ ...c, to: c.to.map((r) => ({ ...r, terminal: land(r.part, r.terminal)! })) })),
    })),
  };
}
