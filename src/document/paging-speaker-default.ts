import { deviceField, withDeviceField, type Device, type Stencil } from "./device.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * EDC's ceiling speaker: a new SPK Device on the library's speaker detail (V11) with no Model takes LENSSPKR2, EDC's
 * number for the Bogen S86T725PG8WVR. EDC sells it on every paging job we hold: all 24 rows of NWR7's Elements list
 * (SO 118541, 2025-11-06) and Amity's paging quote (2025-05-27, "Indoor Ceiling Speaker w/ Vol Control"), see
 * docs/reference/products/lens.md. With no Model the Bill of Materials bought the library's S86T725PG8WBR, a part EDC
 * does not sell (NWR7, blind test 05 round 4 gap 2). A Model he types wins, and a speaker dropped on another Typical
 * keeps none.
 */
export const EDC_SPEAKER_MODEL = "LENSSPKR2";

const SPEAKER_BLOCK = "block-spk";
const SPEAKER_TYPICAL = "lib-av-v11";

type Host = { readonly devices: readonly Device[]; readonly typicals: readonly Typical[]; readonly stencil: Stencil };

/** `after` with each Device new since `before` that is an SPK on V11 with no Model given EDC's speaker. */
export function withDroppedSpeakerModel<T extends Host>(before: Pick<Host, "devices">, after: T): T {
  const had = new Set(before.devices.map((device) => device.id));
  let changed = false;
  const devices = after.devices.map((device) => {
    if (had.has(device.id) || device.blockId !== SPEAKER_BLOCK || deviceField(device, "model").trim()) return device;
    if (deviceTypical(after as never, device)?.library?.id !== SPEAKER_TYPICAL) return device;
    changed = true;
    return withDeviceField(device, "model", EDC_SPEAKER_MODEL);
  });
  return changed ? { ...after, devices } : after;
}

/**
 * EDC's speaker for one new SPK Device dropped with `--typical` naming the Block's own speaker detail (V11), when no
 * Model was typed: the same LENSSPKR2 a drop on the Block's default takes, so one Typical buys one part. Blind test set 11
 * job 03 bug 1: SPKs added with `--typical V11` kept no Model and the Bill of Materials bought 18 S86T725PG8WBR beside
 * 52 LENSSPKR2 on the same Typical. Null for any other Block or Typical, or a Device that already has a Model.
 */
export function namedTypicalSpeakerModel(doc: Host, device: Device): string | null {
  if (device.blockId !== SPEAKER_BLOCK || deviceField(device, "model").trim()) return null;
  return deviceTypical(doc as never, device)?.library?.id === SPEAKER_TYPICAL ? EDC_SPEAKER_MODEL : null;
}

/**
 * The library speaker a new SPK takes for its room, as EDC draws it (blind test 2 job 08, OWNCS Rev G):
 * - A lay-in grid ceiling (its Ceiling type reads grid, 2x2, lay-in, drop, ACT or acoustic) takes V20, Bogen's
 *   CSD2X2VRU 2x2 drop-in with volume control: OWNCS's 79 ceiling speakers, and EDC's LENS tool sells the same 2x2
 *   (LENSSPKR10, LENSSPKR11).
 * - A stair (its Location says stair) takes V22, the MB8TSLVR angled metal wall speaker: OWNCS's 6 stair speakers,
 *   the LENS tool's LENSSPKR8 "EDC Preferred Speaker".
 * A blank or hard ceiling keeps the Block's V11 and EDC's LENSSPKR2 (NWR7, Amity). Null keeps the Block's Typical.
 */
export function speakerRoomCode(block: { readonly id: string; readonly defaultTypicalId?: string }, typicals: readonly Typical[], location: string, ceiling: string): string | null {
  if (block.id !== SPEAKER_BLOCK) return null;
  const id = block.defaultTypicalId;
  const own = id === SPEAKER_TYPICAL || typicals.some((t) => t.id === id && t.library?.id === SPEAKER_TYPICAL);
  if (!own) return null;
  if (/\bstair/i.test(location)) return "V22";
  if (/\b(grid|2\s*x\s*2|2'\s*x\s*2'|lay-?in|drop|act|acoustic)\b/i.test(ceiling)) return "V20";
  return null;
}

/**
 * The 2x2 drop-in a speaker's typed Model names: the CSD2X2VR or CSD2X2VRU takes V20, Bogen's 2x2 with volume control,
 * where a typed Model kept the Block's round V11. Bogen's plain CSD2X2 (no volume control) takes V37 (DROP_IN_V37 in
 * av-speakers-2.ts): Fox Lane MS's speaker schedule names it (blind test set 9 job 01, E5.01). Null for any other Model.
 */
export function speakerModelCode(block: { readonly id: string; readonly defaultTypicalId?: string }, typicals: readonly Typical[], model: string | undefined): string | null {
  if (block.id !== SPEAKER_BLOCK || !model?.trim()) return null;
  const id = block.defaultTypicalId;
  if (id !== SPEAKER_TYPICAL && !typicals.some((t) => t.id === id && t.library?.id === SPEAKER_TYPICAL)) return null;
  if (/\bCSD-?2X2-?VR/i.test(model)) return "V20";
  return /\bCSD-?2X2\b/i.test(model) ? "V37" : null;
}

/**
 * The `ceiling` hint for a batch on a plan whose legend lists both a 2x2 lay-in and a round ceiling speaker but names no
 * room's ceiling: rows with no ceiling stay round (V11). Rows of the same batch that typed a grid ceiling took the 2x2
 * (V20), so the hint counts both: Fox Lane (blind test 8 job 01, round 3 bug 1) typed "2x2 grid" on 59 rows and none on
 * 59, and the hint said only "the speakers stay round".
 */
export function bothSpeakersHint(gridTyped: number, stayRound: number): string {
  if (gridTyped === 0) return "The plan lists both a 2x2 lay-in speaker and a round ceiling speaker, but no room's ceiling, so the speakers stay round. Type --ceilingType \"2x2 grid\" for each room with a grid.";
  const got = gridTyped === 1 ? "1 speaker you typed a grid ceiling for gets" : `${gridTyped} speakers you typed a grid ceiling for get`;
  const rest = stayRound === 1 ? "the other one stays" : `the other ${stayRound} stay`;
  return `${got} the 2x2 drop-in. The plan lists both a 2x2 lay-in speaker and a round ceiling speaker, but no room's ceiling, so ${rest} round. Type --ceilingType "2x2 grid" for each of those rooms with a grid.`;
}

/**
 * The horn a new HRN takes on an open industrial floor: V19, Bogen's BDT30A two-way horn on its 30 W tap, where the
 * Block's V3 is the SPT15A one-way horn (Fort Lee hangs it outside, OWNCS on the gym walls). EDC hangs BDT30As at 30 W
 * over the racks in Simon & Schuster's warehouses (blind test 3 job 03, design p.1: "70V dual directional 30W Horns")
 * and across Specialty Steel's heat-treating plant (ClickUp rebuild 09: 13 BDT30A at 30 W). Null keeps the Block's.
 */
export function hornRoomCode(block: { readonly id: string; readonly defaultTypicalId?: string }, typicals: readonly Typical[], location: string): string | null {
  if (block.id !== HORN_BLOCK) return null;
  const id = block.defaultTypicalId;
  const own = id === HORN_TYPICAL || typicals.some((t) => t.id === id && t.library?.id === HORN_TYPICAL);
  return own && OPEN_FLOOR.test(location) && !outsideRoom(location) ? "V19" : null;
}
const HORN_BLOCK = "block-hrn";
const HORN_TYPICAL = "lib-av-v3";
const OPEN_FLOOR = /\b(warehouse|distribution|loading dock|plant|factory|manufacturing|production floor|high[- ]bay|rack aisles?)\b/i;

/** EDC's library speakers with 25 V and 70 V taps: V11 (Bogen S86T725), V20 (CSD2X2VRU) and V22 (MB8TSLVR). */
const DUAL_VOLT_SPEAKERS = new Set([SPEAKER_TYPICAL, "lib-av-v20", "lib-av-v22"]);
const OUTSIDE = /\b(exterior|outside|outdoors?|ext\.?)\b/i;
const OPEN_AIR = /\b(roof|canopy|courtyard|playground|parking|ball ?field|field)\b/i;
const INDOORS = /\b(indoors?|inside|halls?|hallways?|corridors?|stairs?|stairwell|penthouse|offices?|field ?house)\b/i;
/** Does a Location sit outside? "Roof" does. "Roof Corridor" and "West roof stair" don't: they hold indoor speakers (OWNCS). */
export const outsideRoom = (words: string): boolean => OUTSIDE.test(words) || (OPEN_AIR.test(words) && !INDOORS.test(words));
const CAFETERIA = /\b(cafeteria|cafe|lunch ?room|dining)\b/i;

/**
 * The tap a new indoor speaker on a zone takes, as EDC sets them on a new Nyquist design (blind test 2 job 08, OWNCS
 * Nyquist PA Rev G, p.1 and p.7: every ceiling and stair speaker "2 W, 25 V", the cafeteria's six "4 W, 25 V", the gym
 * horns and outdoor speaker 70 V). The other EDC designs we hold run their new indoor zones at 25 V too: Schroth School
 * (ClickUp rebuild 99, 47 CSD2X2VRU at 25 V on an NQ-A4120-G2) and New Hanover (rebuild 107, halls, classrooms and
 * lunchroom at 25 V, outdoor horns at 70 V); EDC's LENS tool says "Indoor speakers typically use 1-2W". A 25 V zone
 * then takes one single amplifier channel, not a bridged pair (closet amps), so OWNCS's 8 zones fit 2 NQ-A4060-G2.
 *
 * Null when the speaker is no SPK on V11, V20 or V22, has no Location (no room to pick the tap by), sits outside,
 * names no zone, or its zone already runs at 70 V:
 * a zone an existing amplifier or head end feeds, or a zone with a speaker tapped at 70 V (a channel runs one voltage).
 */
export function newSpeakerTap(doc: { readonly devices: readonly Device[]; readonly typicals: readonly Typical[]; readonly stencil: Stencil }, device: Device, isWorkDevice: (device: Device) => boolean): string | null {
  // A kept speaker stays on the old line's voltage (the loop below says so of its neighbours too).
  if (device.blockId !== SPEAKER_BLOCK || deviceField(device, "tap").trim() || !isWorkDevice(device)) return null;
  const library = deviceTypical(doc as never, device)?.library?.id;
  if (!library || !DUAL_VOLT_SPEAKERS.has(library)) return null;
  const zone = zoneWordsKey(deviceField(device, "zone"));
  const where = `${deviceField(device, "location")} ${device.description}`;
  // EDC picks the tap by room (2 W, 4 W in the cafeteria): with no Location typed there is no room to pick by.
  if (!zone || !deviceField(device, "location").trim() || outsideRoom(where)) return null;
  for (const other of doc.devices) {
    if (other.id === device.id) continue;
    const names = deviceField(other, "zone").split(",").map(zoneWordsKey);
    if (!names.includes(zone)) continue;
    // An existing amplifier, head end or speaker on the zone: it runs on the old line's voltage.
    if (!isWorkDevice(other)) return null;
    if (/\b70\s*V\b/i.test(deviceField(other, "tap")) || /@\s*70\s*V/i.test(deviceField(other, "zone"))) return null;
  }
  return CAFETERIA.test(where) ? "4 W @ 25 V" : "2 W @ 25 V";
}

/**
 * The tap a new speaker or horn takes on a zone that already runs at 25 V, when newSpeakerTap gives it none: its own
 * Typical's watts at 25 V, since a channel runs one line voltage (Bogen's NQ-A G2 manual; paging-check's one-voltage
 * rule). A horn added to a zone of "2 W @ 25 V" speakers kept its Typical's 70 V tap, so the zone mixed voltages until
 * he typed --tap (Hawthorne, blind test set 3 job 04 bug 5). Null when the zone has an existing Device (the old line's
 * voltage), a 70 V tap, or no speaker typed at 25 V.
 */
export function zoneVoltageTap(doc: { readonly devices: readonly Device[] }, device: Device, isWorkDevice: (device: Device) => boolean, typicalWatts: number): string | null {
  if (deviceField(device, "tap").trim() || !(typicalWatts > 0)) return null;
  const zone = zoneWordsKey(deviceField(device, "zone"));
  if (!zone) return null;
  let at25 = false;
  for (const other of doc.devices) {
    if (other.id === device.id || !deviceField(other, "zone").split(",").map(zoneWordsKey).includes(zone)) continue;
    if (!isWorkDevice(other)) return null;
    const tap = deviceField(other, "tap");
    if (/\b70\s*V\b/i.test(tap) || /@\s*70\s*V/i.test(deviceField(other, "zone"))) return null;
    if (/\b25\s*V\b/i.test(tap)) at25 = true;
  }
  const watts = Math.round(typicalWatts * 100) / 100;
  return at25 ? `${watts} W @ 25 V` : null;
}

/**
 * A speaker typed with one of EDC's LENS stock numbers (LENSSPKR2) keeps its Typical's tap, 1 W @ 70 V, and takes no
 * 25 V default (newSpeakerTap). Both jobs we hold that sell it hang it on a line set by what is there today: Amity's
 * restroom speakers come with "Integration with Amity's existing speakers that are 25V/70V" on two NQ-A4120 sold
 * "alt. BTL", bridged (paging quote 2025-05-27; round 5 printed 70 V, blind test 04), and NWR7's 24 tie into the
 * owner's lines, voltage field verified (Elements list SO 118541, blind test 05). The 25 V default is for a new Nyquist
 * design where EDC picks the speaker itself (OWNCS, Schroth, New Hanover). Only a Model typed on `device add` counts:
 * withDroppedSpeakerModel gives every new V11 speaker LENSSPKR2 by itself.
 */
export function keepsTypicalTap(typedModel: string | undefined): boolean {
  return /^\s*LENS/i.test(typedModel ?? "");
}

/** "3 Cafeteria @ 25 V" and "3 cafeteria" are one zone. */
function zoneWordsKey(text: string): string {
  return text.replace(/["']/g, "").replace(/[@(].*$/, "").replace(/\s+/g, " ").trim().toLowerCase();
}

/** Words on a plan that name a lay-in grid ceiling: ACT, acoustical tile, 2x2 or 2'x2' tile or grid, a suspended ceiling. */
const LAY_IN_WORDS = /\bA\.?C\.?T\.?\b|\bACOUSTIC(AL)?\s+(CEILING\s+)?(TILE|PANEL)|\bLAY-?IN\b|\b2'?\s*X\s*2'?\s*(CEILING|CLG|TILE|GRID|ACT)\b|\b2'?\s*X\s*4'?\s*(CEILING|CLG|TILE|GRID|ACT)\b|\bSUSPENDED\s+(ACOUSTIC(AL)?\s+)?(CEILING|CLG)|\bDROP\s+(CEILING|CLG)/i;
/** Words that name a hard ceiling: gypsum board or GWB ceiling, plaster, a hard ceiling, exposed or open to structure. */
const HARD_WORDS = /\bGYP(SUM)?\.?\s*(BD|BOARD|WALLBOARD)\.?\s*(CEILING|CLG)|\bG\.?W\.?B\.?\s*(CEILING|CLG)|\bHARD\s+(CEILING|CLG)|\bPLASTER\s+(CEILING|CLG)|\bEXPOSED\s+(STRUCTURE|CEILING|DECK)|\bOPEN\s+TO\s+(STRUCTURE|DECK)/i;

/**
 * The ceiling a plan's own words name, from its legend, finish schedule or reflected ceiling plan text: "lay-in" (ACT,
 * 2x2 grid), "hard" (GWB, plaster, exposed), "both" when it names each, null when it names none (OWNCS's architect
 * plans, blind test 2 job 08: no ceiling word on pages 1 to 3).
 */
export function planCeiling(lines: readonly string[]): "lay-in" | "hard" | "both" | null {
  const text = lines.join("\n");
  const layIn = LAY_IN_WORDS.test(text);
  const hard = HARD_WORDS.test(text);
  return layIn && hard ? "both" : layIn ? "lay-in" : hard ? "hard" : null;
}

const SPEAKER_LINE = /\bSPEAKER|\bSPKR\b|\bCSD2X2/i;
const LAY_IN_SPEAKER = /\bLAY-?IN\b|\b2'?\s*X\s*2'?|\bDROP-?IN\b|\bTILE\b|\bCSD2X2/i;

/**
 * True when a plan's legend lists both a lay-in (2x2 drop-in) speaker and a round ceiling speaker, each on its own line:
 * the plan says the job holds both kinds, so its "lay-in" names one speaker, not every room's ceiling. Blind test 8 job
 * 01 (E5.01 schedule box: "RECESSED LAY-IN 2X2 PUBLIC ADDRESS DROP-IN CEILING SPEAKER" and "RECESSED CEILING MOUNTED
 * PUBLIC ADDRESS SPEAKER"; no ceiling plan) turned all 118 speakers into 2x2 drop-ins; the engineer's answer uses CSD2X2
 * in suspended ceilings and round recessed speakers elsewhere.
 */
export function planListsBothSpeakers(lines: readonly string[]): boolean {
  const speakers = lines.filter((line) => SPEAKER_LINE.test(line));
  return speakers.some((line) => LAY_IN_SPEAKER.test(line)) && speakers.some((line) => /\bCEILING\b/i.test(line) && !LAY_IN_SPEAKER.test(line));
}

/** The ceiling the plan's own words name, leaving out its speaker legend lines when they list both kinds of speaker. */
export function planRoomCeiling(lines: readonly string[]): { plan: "lay-in" | "hard" | "both" | null; bothSpeakers: boolean } {
  const bothSpeakers = planListsBothSpeakers(lines);
  return { plan: planCeiling(bothSpeakers ? lines.filter((line) => !SPEAKER_LINE.test(line)) : lines), bothSpeakers };
}

const SCHOOL_WORDS = /\b(school|academy|elementary|charter|board of education|BOE|[EMH]S)\b/;

/** A school job, by the words of its name, site and title blocks ("Our World Neighborhood Charter School"). */
export function isSchoolJob(doc: { readonly project?: { readonly name: string }; readonly sections: readonly { readonly sheets: readonly { readonly titleBlock?: { readonly projectName?: string; readonly site?: string } }[] }[] }): boolean {
  const words = [doc.project?.name ?? "", ...doc.sections.flatMap((section) => section.sheets.map((sheet) => `${sheet.titleBlock?.projectName ?? ""} ${sheet.titleBlock?.site ?? ""}`))].join(" ");
  return /\b(school|academy|elementary|charter|board of education)\b/i.test(words) || SCHOOL_WORDS.test(words);
}

/**
 * The Ceiling type a new SPK takes when none is typed, from its plan (`device add`):
 * - the plan names a lay-in grid only: "2x2 grid" (V20);
 * - it names a hard ceiling, or both: none, so the speaker keeps V11, the round speaker that fits either;
 * - it names none and the job is a school: "2x2 grid". EDC drew OWNCS's 79 ceiling speakers as CSD2X2VRU drop-ins from
 *   plans with no ceiling type (blind test 2 job 08), and five more school jobs we hold buy the same 2x2 (ClickUp
 *   rebuilds 15 Fort Lee, 24 Hazlet, 14 Saddle River, 99 Schroth, 132 Elmwood Park, sold as LENSSPKR10). Two sell the
 *   round LENSSPKR2 (NWR7, Amity, with a tile bridge in the grid): an owner's call in docs/research/rule-evidence-audit.md.
 * Only for a speaker on a plan read from a PDF: with no plan to read, Plot keeps V11 as before.
 */
export function defaultCeiling(plan: "lay-in" | "hard" | "both" | null, school: boolean): string | null {
  if (plan === "lay-in") return "2x2 grid";
  if (plan === "hard" || plan === "both") return null;
  return school ? "2x2 grid" : null;
}
