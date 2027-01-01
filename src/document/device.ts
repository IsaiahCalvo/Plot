import { layerIdForCategory, LAYER_SHAPES } from "./layers.ts";
import { parseAlternate } from "./device-alternate.ts";
import { pageScaleOf } from "./scale.ts";
import { viewportBoxInches, type Sheet, offCanvas } from "./sheet.ts";
import { parseDeviceCable, parseDeviceTypical, type DeviceCableLink, type DeviceTypicalLink } from "./device-links.ts";
import { parseDeviceView, type DeviceView } from "./view-cone.ts";
import { parseDeviceRange, type DeviceRange } from "./range.ts";
import { parseMovedFrom, parseStatus, type DeviceStatus, type MovedFrom } from "./device-status.ts";
import { FLOOR_HINT, FLOOR_IN_TAG, floorLabel, parseFloor } from "./floor-label.ts";
import { parsePartSpots, type PartSpot } from "./part-spots.ts";
import { productNamedIn } from "./systems/products.ts";


/** Device.homeClosetId for a Device he sent to no closet: no home run, no closet's wall layout (River Edge gap 6). */
import { parseCustomArt, type CustomArt } from "./custom-symbol.ts";

export const NO_HOME_CLOSET = "none";
export const DEVICE_DELETE_MODES = ["resequence", "gap"] as const;
export type DeviceDeleteMode = (typeof DEVICE_DELETE_MODES)[number];

export const FIGURE_IDS = [
  "camera",
  "cardReader",
  "door",
  "contact",
  "motion",
  "button",
  "acp",
  "intercom",
  "switch",
  "wap",
  "chair",
  "table",
  "sofa",
  // Paging and AV (family V typicals): a speaker or horn, and a head-end box (amplifier, paging adapter).
  "speaker",
  "equipment",
  // LENS lockdown: the lockdown button, a strobe, a button box or status station, the head-end cabinet, a signboard.
  "lockdown",
  "strobe",
  "buttonBox",
  "lensPanel",
  "sign",
  // Clocks (docs/reference/clock-design.md 4a): wireless, IP, wired, two-sided, guarded, digital, the master and a repeater.
  "clock",
  "clockIp",
  "clockWired",
  "clockTwo",
  "clockGuard",
  "clockDigital",
  "clockMaster",
  "repeater",
  // Plan symbols after Verkada's Bluebeam set and NCS (docs/ui/build-v4/PLAN-SYMBOLS.md).
  "keypad",
  "rex",
  "hub",
  "gateway",
  "airSensor",
  // A data outlet (bughunt 12): the telecom triangle, a home run to the closet's patch panel (J typicals).
  "dataOutlet",
  // Intrusion alarm (Davion, 2026-11-02): the panel or expander box, a siren strobe, the alarm's door contact and motion sensor.
  "alarmPanel",
  "siren",
  "alarmContact",
  "alarmMotion",
  // A glass break detector (KAL-612 fixes 151): engineers' legends draw it apart from the motion sensor.
  "alarmGlass",
  // Monitoring at a desk (Davion gap 7, Verkada's calculator BOM): the intercom desk station, an iPad on its stand,
  // and the VX52 viewing station behind its monitor.
  "deskStation",
  "viewingStation",
  // An electrified lock on its own Block (Schneider SE-011's "Electronic Lock", a box with the mortise coil); the letter says which kind.
  "lock",
  // A ground hand-hole, the GC's pull box at a pole (blind test set 2 job 06, EDC's Hillsdale design: a red octagon,
  // "Ground Hand-Hole Conduit Junction Box to be installed by GC"). Drawn as draw.io's octagon (mxgraph.basic.octagon2).
  "handhole",
  // A camera pole Plot's job buys or the electrician sets (blind test 5 job 01, Red Bank Marine Park, gap 8): the
  // NCS pole in plan, a circle with a solid center, as civil site plans draw a light or camera pole.
  "cameraPole",
  // An IR illuminator beside a camera (KAL-612 fixes 173, blind test 11 job 04: DLMS 8589-M6 p.3 adds "PoE IR-LED
  // Illuminators" to the exterior cameras). Its own figure, so it never draws or counts as a camera.
  "illuminator",
] as const;
export type FigureId = (typeof FIGURE_IDS)[number];

export type SeriesPiece =
  | { readonly kind: "text"; readonly value: string }
  | { readonly kind: "floor" }
  | { readonly kind: "sequence"; readonly width: number };

export type Series = {
  readonly id: string;
  readonly name: string;
  readonly pieces: readonly SeriesPiece[];
  /**
   * One run of numbers through the whole job, every floor and Building, with no floor in the tag: EDC's NWR7
   * add-on numbers its speakers SPK-001 to SPK-024 across both buildings in sales' order (blind test 05, EDC
   * Elements list). Absent: each floor of each Building counts on its own, as before (KAL-692).
   */
  readonly acrossJob?: true;
};

export type Category = {
  readonly id: string;
  readonly name: string;
  readonly ip: boolean;
  readonly defaultSeriesId: string;
  readonly seriesIds: readonly string[];
  /** The suite library entry this Category links to (KAL-584). Kept as read; Plot does not set it yet. */
  readonly libraryEntryId?: string;
};

export type Block = {
  readonly customArt?: CustomArt;
  readonly id: string;
  readonly name: string;
  readonly categoryId: string | null;
  readonly seriesId: string;
  readonly ip: boolean | null;
  readonly defaultWidthIn: number;
  readonly defaultHeightIn: number;
  readonly figure: FigureId;
  /** The Typical a new Device of this Block takes (and so its cable). Absent means none. */
  readonly defaultTypicalId?: string;
  /** Where a new Device of this Block turns about, Visio's LocPin (device-pin.ts). Absent: Plot's default for the symbol. */
  readonly pin?: DevicePin;
  /**
   * The 2 to 4 capitals a head-end box prints ("ACP" for a Block named "Existing ACP", River Edge gap 3).
   * Absent: the Block's name when it is 2 to 4 capitals, else the figure's own word.
   */
  readonly symbol?: string;
  /** The suite library entry this Block links to (KAL-584). Kept as read; Plot does not set it yet. */
  readonly libraryEntryId?: string;
};

/** A Block symbol's words: 2 to 4 capitals, what a head-end box holds. */
export const BLOCK_SYMBOL = /^[A-Z]{2,4}$/;

/**
 * Visio's LocPinX and LocPinY: the point a Device turns about, as fractions of
 * its symbol's own square, before the symbol turns. 0.5, 0.5 is the middle.
 * It rides with the Device when it moves, turns or grows.
 */
export type DevicePin = { readonly fx: number; readonly fy: number };

/** A pin read from a file, or null when it is not one. Held within two symbol widths of the middle. */
export function parsePin(value: unknown): DevicePin | null {
  if (!isRecord(value)) return null;
  const { fx, fy } = value;
  if (typeof fx !== "number" || typeof fy !== "number" || !Number.isFinite(fx) || !Number.isFinite(fy)) return null;
  const hold = (v: number): number => Math.round(Math.min(2.5, Math.max(-1.5, v)) * 1e6) / 1e6;
  return { fx: hold(fx), fy: hold(fy) };
}

function withParsedPin(value: unknown): { pin?: DevicePin } {
  const pin = parsePin(value);
  return pin ? { pin } : {};
}

export type DevicePlacement =
  | {
      readonly kind: "placed";
      readonly sheetId: string;
      readonly xIn: number;
      readonly yIn: number;
      readonly widthIn: number;
      readonly heightIn: number;
    }
  | { readonly kind: "unplaced" };

export type DevicePatch = {
  readonly switch: string;
  readonly switchPort: string;
  readonly patchPanelPort: string;
  readonly vlan: string;
  readonly ip: string;
  readonly subnetMask: string;
  readonly gateway: string;
  readonly mac: string;
};

export type ChecklistAnswer = {
  readonly id: string;
  readonly label: string;
  readonly selection: string | number | boolean;
};

export function parseChecklistAnswers(value: unknown): readonly ChecklistAnswer[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const answers: ChecklistAnswer[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const { id, label, selection } = entry;
    if (typeof id !== "string" || typeof label !== "string") continue;
    if (typeof selection !== "boolean" &&
      !(typeof selection === "number" && Number.isFinite(selection)) &&
      !(typeof selection === "string" && selection !== "")) continue;
    answers.push({ id, label: label.slice(0, 1000), selection: typeof selection === "string" ? selection.slice(0, 1000) : selection });
    if (answers.length === 200) break;
  }
  return answers.length ? answers : undefined;
}

export type FieldEvidence = {
  readonly checklistAnswers?: readonly ChecklistAnswer[];
  readonly description?: string;
  readonly notes?: string;
  readonly checklist?: string | (Readonly<Record<string, unknown>> & { readonly summary?: string });
  readonly checklistSummary?: string;
};
function parseFieldEvidence(value: Record<string, unknown>): FieldEvidence {
  const { checklistAnswers, ...evidence } = value;
  const answers = parseChecklistAnswers(checklistAnswers);
  return { ...evidence, ...(answers ? { checklistAnswers: answers } : {}) };
}

export function isJobMediaPath(path: unknown): path is string {
  return typeof path === "string" && /^media\/[A-Za-z0-9][A-Za-z0-9._-]*(?![\s\S])/.test(path) && !path.includes("..");
}

export type JobAttachment = {
  readonly mediaId: string;
  readonly kind?: string;
  readonly file?: string;
  readonly capturedAt?: string;
  readonly caption?: string;
  readonly source?: { readonly app?: string; readonly nativeId?: string; readonly version?: number };
  readonly bytesBase64?: string;
};

export type WalkCategory = { readonly name: string; readonly categoryId: string };

export type Device = {
  readonly id: string;
  readonly blockId: string;
  readonly seriesId: string;
  readonly name: string;
  readonly sequence: number;
  readonly buildingFloor: number;
  /**
   * The Building of the floor area this Device sits in, when the area names one (floor-areas.ts, KAL-717: one
   * page with two buildings on it). Plot keeps it in step with the spot. Absent: its Sheet's Building.
   */
  readonly building?: string;
  readonly layerId: string;
  readonly placement: DevicePlacement;
  readonly description: string;
  readonly fieldEvidence?: FieldEvidence;
  readonly jobAttachments?: readonly JobAttachment[];
  readonly patch: DevicePatch;
  /** Bottom-left of the split bubble. Null follows the Typical's default (blank when there is none). */
  readonly cable: DeviceCableLink | null;
  /** Bottom-right of the split bubble. Null follows the Block's default Typical (blank when there is none). */
  readonly typical: DeviceTypicalLink | null;
  /** The Schedule facts Isaiah's Excel keeps beside the tag. Absent when all blank. */
  readonly fields?: DeviceFields;
  /**
   * He sized this one Device by hand, so the Project's symbol size leaves it
   * alone. Absent means it follows the Project size.
   */
  readonly sizeOverride?: true;
  /**
   * A camera's view cone settings: heading, zoom and purpose
   * (docs/spec/v2/view-cones.md). Absent means the defaults.
   */
  readonly view?: DeviceView;
  /**
   * Coverage he typed over the product's: circle or beam, reach, beam width,
   * heading, and the radio it is aimed at (range.ts). Absent follows the Typical.
   */
  readonly range?: DeviceRange;
  /**
   * The closet he sent this one Device to, over the floor rule (riser decision 4; links/closets.ts).
   * NO_HOME_CLOSET says it runs to no closet at all (an existing panel in the lobby).
   */
  readonly homeClosetId?: string;
  /**
   * An access panel that takes only the doors of the closet it hangs in (KAL-1008): every new ACP starts so, and
   * `setPanelDoors` turns it off for a small job whose doors all run to one panel. Absent: it takes any door in the
   * job, as every ACP did before, so a job made then keeps each door where it landed.
   */
  readonly closetDoors?: true;
  /**
   * Where he dragged this Device's tag: its center, in paper inches from the
   * Device's center. Absent means Plot places it (bubble-place.ts).
   */
  readonly tagAt?: DeviceTagAt;
  /**
   * Where the symbol is drawn, in paper inches from the Device's real spot, when he moved the symbol off it so
   * it does not cover a room name (Hazlet B02, 2026-11-10). `placement` stays the real spot, so everything that
   * measures (cable lengths, the speaker chain, the room, the home closet, a camera's cone, a gateway's reach)
   * reads the truth with no care taken; only what draws or picks the symbol reads this (device-fan.ts `drawnAt`,
   * select.ts). A dot marks the spot and a leader ties the symbol to it, as an AutoCAD block's attribute sits
   * apart from its insertion point. Absent: the symbol is on the spot.
   */
  readonly symbolAt?: DeviceSymbolAt;
  /** Drawn only, never saved: on a Device as `drawnAt` hands it out, the way back from the drawn symbol to the real spot. */
  readonly spotAt?: DeviceSymbolAt;
  /**
   * Where Plot last set this Device's bubble, and the glyph and bubble sizes it
   * was set for (bubble-place.ts). The next layout keeps it there while the
   * spot is still clear, so an edit moves only the tags it has to (Isaiah,
   * 2026-11-03: nothing moves that he didn't touch). Written by the desk.
   */
  readonly tagKept?: DeviceTagKept;
  /**
   * The symbol's turn, degrees clockwise, 0 to 359 (Isaiah, 2026-10-02:
   * Devices rotate, with a Rotation field). Absent means upright. The tag
   * does not turn.
   */
  readonly rotationDeg?: number;
  /** Where this Device turns about, moved by hand (Visio's pin). Absent follows its Block (device-pin.ts). */
  readonly pin?: DevicePin;
  /**
   * Renovation status (device-status.ts): absent is New. Existing to remain,
   * Existing to relocate and Remove are not EDC's new work.
   */
  readonly status?: Exclude<DeviceStatus, "new">;
  /** A relocated Device's old spot, Viewport inches on its Sheet; its placement is the new spot. */
  readonly movedFrom?: MovedFrom;
  /**
   * Where a relocated Device came from when that is another Device or spot not on this plan: "IC-1-01 (exterior
   * door)" for a reader moved to an interior door on a plan-less job (South River trailer, hub job 116 gap 5).
   * On a Replace Device, where the old unit hangs when the new one goes elsewhere ("Rm 35"): the Demolition List
   * takes it off there (blind test set 4 job 01 round 3: the old hub printed at the new hub's spot).
   * On an Existing Device, where the owner's unit stood before it moves here with its lines reconnected ("Storage
   * 101"): the Bill of Materials' Relocate list names the move (blind test set 9 job 01, the PA rack).
   */
  readonly relocatedFrom?: string;
  /**
   * The tag a camera had on the plan before it was found to be existing (EDC's Bellmawr set, KAL-685): set from
   * new work to Existing, its tag leaves the plan and prints in the Removed box on its Sheet. Existing only.
   */
  readonly removedTag?: string;
  /**
   * The suite's shared id (KAL-584): the same real Device in Walkthru, Plot and Survey. A copy keeps it.
   * Kept as read; Plot does not set it yet.
   */
  readonly suiteId?: string;
  /** The Wing of the building this Device is in (KAL-584). Kept as read. */
  readonly wing?: string;
  /** What the field last said of it that was taken here (KAL-1055): Survey then knows a newer word of Plot's is newer. */
  readonly fieldTaken?: FieldTaken;
  /** Media the field took off it, by id (KAL-1055): the walk that brought one doesn't put it back. */
  readonly fieldMediaOff?: readonly string[];
  /** What the walk it came from calls its Category (a "Network drop" on a Data outlets Block), and the Category it landed in. */
  readonly walkCategory?: WalkCategory;
  /** The add alternate the bid prices it in (device-alternate.ts): 1, 2. Absent: the base bid. */
  readonly alternate?: number;
  /**
   * Parts of its Typical placed on a plan, one spot a part: a booster's donor antennas on the roof, each with its
   * tag (EXT-1) and aim (part-spots.ts, Black Horse Pike gap 8). Absent: no part has a spot.
   */
  readonly partSpots?: readonly PartSpot[];
};

/** The id other Kal Voe apps know this Device by: its suite id, else its own id. */
export function deviceSuiteId(device: Pick<Device, "id" | "suiteId">): string {
  return device.suiteId ?? device.id;
}

/** A suite id, library link or wing read from a file: trimmed text, or nothing when blank or not text. */
export function suiteText(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const text = value.trim().slice(0, 200);
  return text ? text : undefined;
}

function withSuiteText<K extends string>(key: K, value: unknown): { [P in K]?: string } {
  const text = suiteText(value);
  return (text ? { [key]: text } : {}) as { [P in K]?: string };
}

/** A turn in whole degrees, 0 to 359; null when it is not a number. */
export function normalRotation(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const deg = Math.round(value) % 360;
  return deg < 0 ? deg + 360 : deg;
}

/**
 * `exact`: a typed offset (`plot device tag --at`), drawn as typed wherever the bubble clears its symbol. A drag's
 * spot has none: close to its symbol it settles against it (print-devices.ts `settledBubbleSpot`).
 */
export type DeviceTagAt = {
  readonly dxIn: number;
  readonly dyIn: number;
  readonly exact?: true;
  /**
   * Where the leader bends on its way to the bubble, from the Device's center like the spot itself: his own
   * path round a room name or a wall (`plot device tag --at --knee`; Alpine, "leader paths cannot be set").
   * Absent: straight, or Plot's own bend round its words (bubble-place.ts).
   */
  readonly knee?: { readonly dxIn: number; readonly dyIn: number };
};

/** A tag spot turned or leaned with its plan: the bend goes with the bubble. */
export function turnedTagAt(at: DeviceTagAt, turn: (v: { dxIn: number; dyIn: number }) => { dxIn: number; dyIn: number }): DeviceTagAt {
  const { knee, ...rest } = at;
  return { ...rest, ...turn({ dxIn: at.dxIn, dyIn: at.dyIn }), ...(knee ? { knee: turn(knee) } : {}) };
}

/**
 * `noMark`: no dot on the real spot and no leader to the symbol. For head-end gear in a small closet, where the
 * closet's marker already says where it is and two dots crowd it (hub, Clifton, 2026-11-12).
 */
export type DeviceSymbolAt = { readonly dxIn: number; readonly dyIn: number; readonly noMark?: true };

/** A symbol sits at most this far from its Device's real spot: farther is a typed slip. */
export const SYMBOL_AT_MAX_IN = 6;

/** Under this the symbol is on its spot. */
export const SYMBOL_AT_MIN_IN = 0.01;

export function parseSymbolAt(value: unknown): DeviceSymbolAt | undefined {
  if (!isRecord(value)) return undefined;
  const { dxIn, dyIn } = value;
  if (typeof dxIn !== "number" || typeof dyIn !== "number" || !Number.isFinite(dxIn) || !Number.isFinite(dyIn)) return undefined;
  if (Math.hypot(dxIn, dyIn) < SYMBOL_AT_MIN_IN || Math.abs(dxIn) > SYMBOL_AT_MAX_IN || Math.abs(dyIn) > SYMBOL_AT_MAX_IN) return undefined;
  return value.noMark === true ? { dxIn, dyIn, noMark: true } : { dxIn, dyIn };
}

/** Where the symbol is drawn and picked: the real spot, or off it by `symbolAt`. */
export function symbolPlacement<T extends DevicePlacement>(device: { readonly placement: T; readonly symbolAt?: DeviceSymbolAt }): T {
  const place = device.placement;
  if (place.kind !== "placed" || !device.symbolAt) return place;
  return { ...place, xIn: place.xIn + device.symbolAt.dxIn, yIn: place.yIn + device.symbolAt.dyIn };
}

/**
 * A job saved for an hour on 2026-11-10 kept the symbol's place as `placement` and the way back as `spotAt`
 * (Hazlet, South Amboy). Read as it is now: `placement` is the real spot.
 */
function withSymbolAt(placement: DevicePlacement, value: Record<string, unknown>): { placement: DevicePlacement; symbolAt?: DeviceSymbolAt } {
  const now = parseSymbolAt(value.symbolAt);
  if (now) return { placement, symbolAt: now };
  const old = parseSymbolAt(value.spotAt);
  if (!old || placement.kind !== "placed") return { placement };
  return { placement: { ...placement, xIn: placement.xIn + old.dxIn, yIn: placement.yIn + old.dyIn }, symbolAt: { dxIn: -old.dxIn, dyIn: -old.dyIn } };
}

export type DeviceTagKept = { readonly dxIn: number; readonly dyIn: number; readonly wIn: number; readonly hIn: number; readonly rIn: number };

/** A kept bubble spot, or none when any part is missing or absurd. */
export function parseTagKept(value: unknown): DeviceTagKept | undefined {
  const at = parseTagAt(value);
  if (!at || !isRecord(value)) return undefined;
  const { wIn, hIn, rIn } = value;
  const size = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0 && n < 100;
  return size(wIn) && size(hIn) && size(rIn) ? { ...at, wIn, hIn, rIn } : undefined;
}

/** A tag is held within this many paper inches of its Device. */
export const TAG_AT_MAX_IN = 6;

/** A saved tag offset, or none when it is missing, not numbers, or absurd. */
export function parseTagAt(value: unknown): DeviceTagAt | undefined {
  if (!isRecord(value)) return undefined;
  const { dxIn, dyIn } = value;
  if (typeof dxIn !== "number" || typeof dyIn !== "number" || !Number.isFinite(dxIn) || !Number.isFinite(dyIn)) return undefined;
  if (Math.abs(dxIn) > TAG_AT_MAX_IN || Math.abs(dyIn) > TAG_AT_MAX_IN) return undefined;
  const k = value.knee;
  const knee = isRecord(k) && typeof k.dxIn === "number" && typeof k.dyIn === "number" && Number.isFinite(k.dxIn) && Number.isFinite(k.dyIn) && Math.abs(k.dxIn) <= TAG_AT_MAX_IN && Math.abs(k.dyIn) <= TAG_AT_MAX_IN ? { knee: { dxIn: k.dxIn, dyIn: k.dyIn } } : {};
  return { dxIn, dyIn, ...(value.exact === true ? { exact: true as const } : {}), ...knee };
}

/**
 * Room, model and mounting facts a Schedule row carries (workflow audit 13).
 * Location is the room name, not the Sheet; Door and Hardware belong to the
 * Door Schedule, Model and Mount height to the Camera Schedule. Panel is the
 * access control panel a door lands on (its ACP tag); an ACP's Model says
 * what the panel is (panel-layout/doors.ts).
 */
/**
 * Facts typed per Device. The last four feed the set's schedules (Isaiah,
 * 2026-10-02): a door's "Unlock on FA" (Yes or No; blank follows its
 * Typical), and a camera's Surface, Ceiling Type and Wall Type (SE-011 N01).
 * `exitSupply` is a latch-retraction exit door's own power supply (Von Duprin
 * PS914): "Off" when the main lock supply is big enough; blank or anything
 * else keeps it (Isaiah, 2026-10-02: per door, drawn by default).
 * `zone` is a paging Device's zone ("3 Halls"); on an amplifier, the zones its
 * channels feed in channel order ("1, 2"). docs/reference/paging-design.md 5b.
 * `lockModel` is the lock one door takes when it differs from its Typical's
 * ("HES 9400-630"), so one door type covers doors whose strikes differ: the
 * BOM buys that model for this door (St Leos, gap S30-15).
 * `tap` is one 70 V / 25 V speaker's own tap in watts ("4", "1/2"), over its Typical's (Saddle River 6: an
 * exterior cabinet or a loud room needs more than the Typical's 1 W or 2 W).
 */
export const DEVICE_FIELD_KEYS = ["location", "model", "mountHeight", "door", "hardware", "panel", "fireRelease", "surface", "ceilingType", "wallType", "exitSupply", "zone", "tap", "oldTag", "lockModel", "recordKbps", "fps", "motion", "recordDays", "reach", "cableLength", "alarmDelay", "extender", "lockPower", "leaves", "channel24", "channel5", "channel6", "txPower", "antenna", "uplink", "oldModel", "spot", "link", "kept", "alarmArea", "wireGuard", "slcRun"] as const;
export type DeviceFieldKey = (typeof DEVICE_FIELD_KEYS)[number];
export type DeviceFields = { readonly [Key in DeviceFieldKey]?: string };

/**
 * `oldModel` is the unit a Replace Device takes off ("Analog dome", "Hanwha PNM-12082RVD"). An analog or coax one
 * runs on coax, so its swap takes new CAT 6: EDC ran new cable to every camera Bellmawr's plan marked "Analog"
 * (blind test 02, design V3, 2026-02-24). Reused coax stays a Cable Type of its own (Lodi, Hardyston, Collier).
 */
export const ANALOG_WORDS = /\banalog(ue)?\b|\bcoax(ial)?\b|\bbnc\b|\b(rg-?59|rg-?6)\b/i;

/** True when the Device's old unit is analog: its Old model says so, or its Description does. */
export function oldUnitIsAnalog(device: Partial<Pick<Device, "fields" | "description">>): boolean {
  return ANALOG_WORDS.test(device.fields?.oldModel ?? "") || ANALOG_WORDS.test(device.description ?? "");
}

/**
 * `spot`: a Device whose spot nobody has confirmed (blind tests 01 and 04): "Assumed" (placed where someone guessed,
 * as EDC's "Assumption Per Seo") or "Room unknown" (EDC's "Location Unknown, Not on Map"). It follows a closet's
 * verify in field: the plan prints a "?" by the symbol and the Pending RFI Log lists it until someone clears it.
 */
export const SPOT_VALUES = ["Assumed", "Room unknown"] as const;
export type SpotValue = (typeof SPOT_VALUES)[number];

export function spotValue(text: string): SpotValue | "" {
  const want = text.trim().toLowerCase();
  if (!want || /^(no|off|known|confirmed|clear|none)$/.test(want)) return "";
  if (/assum|guess/.test(want)) return "Assumed";
  return /unknown|not known|verify|vif|confirm|tbd|\?/.test(want) ? "Room unknown" : "";
}

export function spotProblem(text: string): string | null {
  return !text.trim() || spotValue(text) || /^(no|off|known|confirmed|clear|none)$/i.test(text.trim()) ? null : 'Spot takes "assumed" (placed on a guess) or "unknown" (room unknown); blank or "known" clears it.';
}

/** The Device's spot is unconfirmed: Assumed or Room unknown. */
export function spotToConfirm(device: Partial<Pick<Device, "fields">>): SpotValue | "" {
  return spotValue(device.fields?.spot ?? "");
}

/**
 * "Reaches the network by": Cable (the owner's LAN), Cell (an LTE modem straight to the cloud), or Wi-Fi (its own
 * Wi-Fi gateway at the Device, a Verkada GW31-E on each light pole: Denville, hub job 55). Blank follows the model.
 */
export const REACH_VALUES = ["Cable", "Cell", "Wi-Fi"] as const;
export type Reach = (typeof REACH_VALUES)[number];

/** What he typed as Cable or Cell, whatever the case; blank stays blank (it follows the model). */
export function reachValue(text: string): Reach | "" {
  const want = text.trim().toLowerCase();
  return want === "cell" || want === "cellular" || want === "lte" ? "Cell" : want === "cable" || want === "wired" || want === "lan" ? "Cable" : /^(wi-?fi|wireless|gateway|wifi gateway|wi-fi gateway)$/.test(want) ? "Wi-Fi" : "";
}

/** A Device on its own Wi-Fi gateway: no closet, no home run (Denville, hub job 55). */
export function onOwnGateway(device: Partial<Pick<Device, "fields">>): boolean {
  return reachValue(device.fields?.reach ?? "") === "Wi-Fi";
}

/**
 * A PoE extender midway along this Device's cable (Beaufort vape sensors, hub job 111 gap 2): EDC's answer to a run past
 * 295 ft is a TRENDnet TPE-P521ES at the midpoint, which starts a second 100 m channel. "Yes" or blank.
 */
/**
 * A door's lock powered from a supply at the door, not from its panel's lock supply (Our Lady Star of the Sea, hub job
 * 138 gap 2: the gym TD53's strike ran its power home to the AC Closet's AL600 across the yard). Plot then gives it no
 * panel lock output, and its lock run is a few feet at the door.
 */
export function lockPowerAtDoor(device: Partial<Pick<Device, "fields">>): boolean {
  // A takeover door keeps its own lock power too (Pinelands, hub job 161 gap 1: two AL600s for doors already powered).
  return lockPowerValue(device.fields?.lockPower ?? "") === "At door" || READER_SWAP_ONLY.test((device.fields?.hardware ?? "").trim()) || NO_LOCK.test((device.fields?.hardware ?? "").trim());
}

/** Hardware words of a door with no lock to release: an intercom that only watches a door (Paterson, hub job 164 gap 2). */
export const NO_LOCK = /\bno (?:electric |electrified )?lock\b|\bmonitor(?:ing)?[- ]only\b|\bdpi only\b|^none$/i;

/** Hardware words of a takeover door that keeps everything but its reader (door-takeover.ts). */
export const READER_SWAP_ONLY = /\breader (swap|only|replacement)\b|\btake-?over\b|\bexisting (door )?hardware\b|^existing\b.*\breused?\b/i;

export function lockPowerValue(text: string): "At door" | "" {
  return /^\s*(at\s*(the\s*)?door|door|local|yes)\s*$/i.test(text) ? "At door" : "";
}

/**
 * A pair of doors: "2" or blank (Whippany Actuation, ClickUp job 95 gap 2: 1DR-006 is a pair on a single-door Typical,
 * and its BR13 contact and armored loop go on each leaf). A Typical row marked one per leaf buys twice on it.
 */
export function leavesValue(text: string): "2" | "" {
  return /^\s*(2|two|pair|double|yes)\s*$/i.test(text) ? "2" : "";
}

export function leavesProblem(text: string): string | null {
  return !text.trim() || /^\s*(1|one|single)\s*$/i.test(text) || leavesValue(text) ? null : "Leaves is 2 (a pair of doors) or blank (one door).";
}

export function lockPowerProblem(text: string): string | null {
  return !text.trim() || lockPowerValue(text) ? null : 'Lock Power is "at door" (a supply at the door powers the lock) or blank (the panel\'s lock supply).';
}

export function hasExtender(device: Partial<Pick<Device, "fields">>): boolean {
  return extenderValue(device.fields?.extender ?? "") === "Yes";
}

export function extenderValue(text: string): "Yes" | "" {
  return /^(yes|y|on|true|1|poe extender|extender)$/i.test(text.trim()) ? "Yes" : "";
}

export function extenderProblem(text: string): string | null {
  return text.trim() === "" || /^(no|n|off|false|0)$/i.test(text.trim()) || extenderValue(text) ? null : "PoE extender takes Yes or blank";
}

/**
 * A wire guard over an alarm sensor (KAL-612 fixes 155): blind test set 9 job 03's engineer marks "MS WG" and "GB WG",
 * a ceiling motion and a glass break with a wire guard, in the gym, kitchen and stage (answer E001 legend, E203, E204).
 * The BOM buys one guard for each.
 */
export function hasWireGuardField(device: Partial<Pick<Device, "fields">>): boolean {
  return wireGuardValue(device.fields?.wireGuard ?? "") === "Yes";
}

export function wireGuardValue(text: string): "Yes" | "" {
  return /^(yes|y|on|true|1|guard|wire guard)$/i.test(text.trim()) ? "Yes" : "";
}

export function wireGuardProblem(text: string): string | null {
  return text.trim() === "" || /^(no|n|off|false|0)$/i.test(text.trim()) || wireGuardValue(text) ? null : "Wire guard takes Yes or blank";
}

/**
 * `slcRun` on a NAPCO single-point module: the BSLC run it rides, so a loop splits into more runs from the panel (KAL-612
 * fix 169). Modules with the same number chain on one run, nearest first; blank rides the run Plot picks. Ptarmigan's
 * 72 modules ran 3 runs past NAPCO's chart and nothing could start another (blind test set 10 job 04, round 3 gap 4).
 */
export function slcRunValue(text: string): string {
  const m = /^\s*(?:run\s*)?(\d{1,2})\s*$/i.exec(text);
  return m && Number(m[1]) > 0 ? String(Number(m[1])) : "";
}

export function slcRunProblem(text: string): string | null {
  return text.trim() === "" || slcRunValue(text) ? null : "Run takes a number from 1 to 99, or blank";
}

export function reachProblem(text: string): string | null {
  return text.trim() === "" || reachValue(text) !== "" ? null : "Reaches the network by takes Cable, Cell or Wi-Fi (blank follows the model)";
}

/**
 * A cable length typed by hand, in whole feet: "85", "85 ft" or "85'". Null when blank or not a length.
 * A pole camera job has no plan to measure, so its Sheet has no scale and its cables printed no length
 * unless the Sheet carried a made-up scale (Camden, look pass 5, 2026-11-10).
 */
export function typedCableFeet(text: string): number | null {
  const match = /^(\d+(?:\.\d+)?)\s*(?:ft|feet|foot|')?$/i.exec(text.trim());
  const feet = match ? Math.round(Number(match[1])) : Number.NaN;
  return Number.isFinite(feet) && feet > 0 && feet <= 100000 ? feet : null;
}

/** "TBD" typed for a cable length: nobody knows it yet, and the Cable Schedule says so (Alpine gap 3: a cable to a closet on another Sheet was a guess or a warning). */
export function cableLengthTbd(text: string): boolean {
  return /^(tbd|verify|field verify|verify in field)$/i.test(text.trim());
}

export function cableLengthProblem(text: string): string | null {
  return text.trim() === "" || cableLengthTbd(text) || typedCableFeet(text) !== null ? null : "Cable length takes feet, like 85, or TBD when nobody knows it yet (blank lets Plot measure)";
}

export function isDeviceFieldKey(value: unknown): value is DeviceFieldKey {
  return typeof value === "string" && (DEVICE_FIELD_KEYS as readonly string[]).includes(value);
}

export function deviceField(device: Pick<Device, "fields">, key: DeviceFieldKey): string {
  return device.fields?.[key] ?? "";
}

/** A Device with one field set; a field set to blank is dropped. */
export function withDeviceField<T extends Device>(device: T, key: DeviceFieldKey, value: string): T {
  const next: Record<string, string> = { ...(device.fields ?? {}) };
  if (value.length > 0) {
    next[key] = value;
  } else {
    delete next[key];
  }
  const { fields: _old, ...rest } = device;
  return (Object.keys(next).length > 0 ? { ...rest, fields: next } : rest) as T;
}

export function parseDeviceFields(value: unknown): DeviceFields | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const fields: Record<string, string> = {};
  for (const key of DEVICE_FIELD_KEYS) {
    const item = value[key];
    if (typeof item === "string" && item.length > 0) {
      fields[key] = item;
    }
  }
  return Object.keys(fields).length > 0 ? fields : undefined;
}

export function emptyDevicePatch(): DevicePatch {
  return {
    switch: "",
    switchPort: "",
    patchPanelPort: "",
    vlan: "",
    ip: "",
    subnetMask: "",
    gateway: "",
    mac: "",
  };
}

export type Stencil = {
  readonly categories: readonly Category[];
  readonly series: readonly Series[];
  readonly blocks: readonly Block[];
};

export type DeviceCatalog = {
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly deviceDeleteMode: DeviceDeleteMode;
};

export const UNSCALED_DROP_IN = 1.1;

/**
 * A Device symbol is annotation, not building: like an AutoCAD annotative Block
 * or a Bluebeam stamp it keeps one paper size on every Sheet, whatever the
 * Drawing Scale.
 */
/**
 * 0.375 canvas in. A symbol's ink fills about two thirds of its box (16 of 24 units), so this prints the
 * ink about 0.11 in (2.8 mm) on 11x17, the size of Schneider's SE-011 plan symbols (page 7, measured
 * 2026-11-09). The old 0.25 printed the ink 1.5 to 2 mm.
 */
export const DEFAULT_SYMBOL_SIZE_IN = 0.375;
/** The default until 2026-11-09. A job saved at it takes the new default when it opens (model.ts). */
export const OLD_DEFAULT_SYMBOL_SIZE_IN = 0.25;
export const MIN_SYMBOL_SIZE_IN = 0.08;
export const MAX_SYMBOL_SIZE_IN = 2;

/**
 * Tag type on paper. No tag prints under 4.5 pt on 11x17, which is 1/8 in on
 * Arch D: the Los Alamos CAD manual's floor for plotted text (CSM200 212.1D),
 * and the set's own rule (handoff beat-schneider.md, item 3). The floor was
 * 6.75 canvas pt (3.1 pt on 11x17, the size Schneider's most crowded plans
 * drop to) until 2026-11-10; a job saved under the new floor opens at it.
 */
/** 13.5 canvas pt: tags print 6.2 pt tall on 11x17 in a 27 pt bubble, Schneider's (2026-10-04, 11x17 sizes). A job keeps the size it was saved with. */
export const DEFAULT_TAG_PT = 13.5;
/** 4.5 pt on 11x17, 9 pt (1/8 in) on Arch D, in canvas points: a hair over 108/11, so no rounding on the way to paper prints 4.4999. */
export const MIN_TAG_PT = 9.82;
/** The floor before 2026-11-10: a saved size from here up to MIN_TAG_PT opens at MIN_TAG_PT. */
export const OLD_MIN_TAG_PT = 6.75;
export const MAX_TAG_PT = 24;

/** Furniture is building: it keeps real size off the Drawing Scale. Every other Block is a symbol. */
export function isAnnotativeBlock(block: Pick<Block, "categoryId">): boolean {
  return block.categoryId !== "furniture";
}

/** A symbol's paper box: the long side is `sizeIn`, the short side keeps the Block's shape. */
export function symbolBoxInches(block: Pick<Block, "defaultWidthIn" | "defaultHeightIn">, sizeIn: number): { widthIn: number; heightIn: number } {
  const w = block.defaultWidthIn > 0 ? block.defaultWidthIn : 1;
  const h = block.defaultHeightIn > 0 ? block.defaultHeightIn : 1;
  const long = Math.max(w, h);
  return { widthIn: (sizeIn * w) / long, heightIn: (sizeIn * h) / long };
}

export function requireSymbolSize(value: number): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value < MIN_SYMBOL_SIZE_IN || value > MAX_SYMBOL_SIZE_IN) {
    throw new Error(`Type a symbol size from ${MIN_SYMBOL_SIZE_IN} to ${MAX_SYMBOL_SIZE_IN} in`);
  }
  return value;
}

/** A saved tag size: one from under today's floor comes up to it, so an old job still opens. */
export function savedTagSize(value: number): number {
  return typeof value === "number" && value >= OLD_MIN_TAG_PT && value < MIN_TAG_PT ? MIN_TAG_PT : requireTagSize(value);
}

export function requireTagSize(value: number): number {
  // 4.5 pt typed on 11x17 is 9.818 canvas points: the floor itself.
  if (typeof value === "number" && value < MIN_TAG_PT && value > MIN_TAG_PT - 0.01) return MIN_TAG_PT;
  if (typeof value !== "number" || !Number.isFinite(value) || value < MIN_TAG_PT || value > MAX_TAG_PT) {
    throw new Error(`Type a tag size from ${MIN_TAG_PT} to ${MAX_TAG_PT} pt. Tags print no smaller than 4.5 pt on 11x17 (1/8 in on Arch D).`);
  }
  return value;
}

/**
 * Every placed symbol that follows the Project size, set to it. Hand-sized
 * Devices and furniture keep their own size.
 */
export function withProjectSymbolSize(stencil: Stencil, devices: readonly Device[], sizeIn: number): Device[] {
  return devices.map((device) => {
    if (device.placement.kind !== "placed" || device.sizeOverride) {
      return device;
    }
    const block = findBlock(stencil, device.blockId);
    if (!block || !isAnnotativeBlock(block)) {
      return device;
    }
    const box = symbolBoxInches(block, sizeIn);
    if (Math.abs(box.widthIn - device.placement.widthIn) < 1e-9 && Math.abs(box.heightIn - device.placement.heightIn) < 1e-9) {
      return device;
    }
    return { ...device, placement: { ...device.placement, ...box } };
  });
}

const WORLD_DEFAULT_IN = 12;

function textPiece(value: string): SeriesPiece {
  return { kind: "text", value };
}

function floorPiece(): SeriesPiece {
  return { kind: "floor" };
}

function sequencePiece(width = 2): SeriesPiece {
  return { kind: "sequence", width };
}

function defaultSeries(id: string, prefix: string): Series {
  return {
    id,
    name: prefix,
    pieces: [textPiece(prefix), floorPiece(), sequencePiece(2)],
  };
}

function defaultCategory(input: {
  id: string;
  name: string;
  ip: boolean;
  seriesIds: readonly string[];
}): Category {
  return {
    id: input.id,
    name: input.name,
    ip: input.ip,
    defaultSeriesId: input.seriesIds[0] ?? input.id,
    seriesIds: input.seriesIds,
  };
}

function defaultBlock(input: {
  id: string;
  name: string;
  categoryId: string;
  seriesId: string;
  figure: FigureId;
}): Block {
  return {
    id: input.id,
    name: input.name,
    categoryId: input.categoryId,
    seriesId: input.seriesId,
    ip: null,
    defaultWidthIn: WORLD_DEFAULT_IN,
    defaultHeightIn: WORLD_DEFAULT_IN,
    figure: input.figure,
  };
}

/** The Verkada camera Blocks: id, model, and the library Typical each takes (typicals-builtin-cameras.ts). */
/** The generic Block for a camera on the wall that someone else put in (job 151 gap 3). */
export const BY_OTHERS_CAMERA_BLOCK_ID = "block-c-by-others";

export const VERKADA_CAMERA_BLOCK_IDS: readonly (readonly [string, string, string])[] = [
  ["block-vk-cd43", "CD43", "lib-camera-vk-n1"],
  ["block-vk-cd53", "CD53", "lib-camera-vk-n14"],
  ["block-vk-cd63", "CD63", "lib-camera-vk-n15"],
  ["block-vk-cd43e", "CD43-E", "lib-camera-vk-n16"],
  ["block-vk-cd52e", "CD52-E", "lib-camera-vk-n20"],
  ["block-vk-cd53e", "CD53-E", "lib-camera-vk-n19"],
  ["block-vk-cd63e", "CD63-E", "lib-camera-vk-n18"],
  ["block-vk-cm42", "CM42", "lib-camera-vk-n7"],
  ["block-vk-cm41e", "CM41-E", "lib-camera-vk-n23"],
  ["block-vk-cb53", "CB53-E", "lib-camera-vk-q1"],
  ["block-vk-cb52", "CB52-E", "lib-camera-vk-q6"],
  ["block-vk-cb62", "CB62-E", "lib-camera-vk-q5"],
  ["block-vk-cb62te", "CB62-TE", "lib-camera-vk-q7"],
  ["block-vk-cb63", "CB63-E", "lib-camera-vk-q4"],
  ["block-vk-ch52", "CH52-E", "lib-camera-vk-r12"],
  ["block-vk-ch53", "CH53-E", "lib-camera-vk-r1"],
  ["block-vk-ch63", "CH63-E", "lib-camera-vk-r5"],
  ["block-vk-cy53", "CY53-E", "lib-camera-vk-r2"],
  ["block-vk-cy63", "CY63-E", "lib-camera-vk-r6"],
  ["block-vk-cp63", "CP63-E", "lib-camera-vk-s2"],
  ["block-vk-cp52", "CP52-E", "lib-camera-vk-s3"],
  ["block-vk-cf83", "CF83-E", "lib-camera-vk-p1"],
  // Remote LTE camera on Verkada's solar pole kit (Cape May gap 4).
  ["block-vk-cr63", "CR63-E", "lib-camera-q9"],
];

/** The i-PRO camera Blocks: id, model, and the library Typical each takes (typicals-builtin-cameras.ts IPRO_CAMERA_BLOCKS). */
export const IPRO_CAMERA_BLOCK_IDS: readonly (readonly [string, string, string])[] = [
  ["block-ip-s22500-f3l", "WV-S22500-F3L", "lib-camera-ip-n17"],
  ["block-ip-s22500-v3l", "WV-S22500-V3L", "lib-camera-ip-n8"],
  ["block-ip-s25500", "WV-S25500-V3LN", "lib-camera-ip-n9"],
  ["block-ip-s35402", "WV-S35402-F2L", "lib-camera-ip-n10"],
  ["block-ip-s4556", "WV-S4556L", "lib-camera-ip-p2"],
  ["block-ip-s15500", "WV-S15500-V3LN", "lib-camera-ip-q2"],
  ["block-ip-s4176a", "WV-S4176A", "lib-camera-ip-p3"],
  ["block-ip-s8543", "WV-S8543", "lib-camera-ip-r10"],
  ["block-ip-s8544", "WV-S8544L", "lib-camera-ip-r3"],
  ["block-ip-s4576", "WV-S4576L", "lib-camera-ip-p4"],
  ["block-ip-u31401", "WV-U31401-F2L", "lib-camera-ip-n31"],
  ["block-ip-u2540", "WV-U2540LA", "lib-camera-ip-n32"],
  ["block-ip-u85402", "WV-U85402-V2L", "lib-camera-ip-r19"],
  ["block-ip-u65301", "WV-U65301-Z1", "lib-camera-ip-s4"],
  ["block-ip-s1536", "WV-S1536LA", "lib-camera-ip-q8"],
  ["block-ip-u22750", "WV-U22750-F3L", "lib-camera-ip-n35"],
  ["block-ip-s66700", "WV-S66700-Z3", "lib-camera-ip-s5"],
  ["block-ip-x15302", "WV-X15302-Z1L", "lib-camera-ip-q13"],
  ["block-ip-s2236", "WV-S2236LA", "lib-camera-ip-n36"],
  ["block-ip-s2536", "WV-S2536LNA", "lib-camera-ip-n37"],
  ["block-ip-s4556la", "WV-S4556LA", "lib-camera-ip-p7"],
  ["block-ip-x66700", "WV-X66700-Z3S", "lib-camera-ip-s6"],
  // KAL-670, Del Campo Foods (blind test 03): the AI fisheye on the loading dock and the indoor compact dome.
  ["block-ip-s4576la", "WV-S4576LA", "lib-camera-ip-p10"],
  ["block-ip-s32402", "WV-S32402-F2L", "lib-camera-ip-n40"],
];

/** The Hanwha camera Blocks: id, model, and the library Typical each takes (typicals-builtin-cameras.ts HANWHA_CAMERA_BLOCKS). */
export const HANWHA_CAMERA_BLOCK_IDS: readonly (readonly [string, string, string])[] = [
  ["block-hw-xnd-c6083rv", "XND-C6083RV", "lib-camera-hw-n11"],
  ["block-hw-qnv-c8011r", "QNV-C8011R", "lib-camera-hw-n27"],
  ["block-hw-qnv-c9011r", "QNV-C9011R", "lib-camera-hw-n28"],
  ["block-hw-qnv-6082r1", "QNV-6082R1", "lib-camera-hw-n29"],
  ["block-hw-qnv-c8083r", "QNV-C8083R", "lib-camera-hw-n30"],
  ["block-hw-qnf-c9010", "QNF-C9010", "lib-camera-hw-p6"],
  ["block-hw-pnm-7000vd", "PNM-7000VD", "lib-camera-hw-r4"],
];

/**
 * The camera model a maker's camera Block stands for ("WV-S8544L" for block-ip-s8544), else "". A Device of that Block
 * buys this model even on another camera's Typical: Battery Garage (blind test set 6, job 01 bug 3) put WV-S8544L Blocks
 * on R10, the WV-S8543's wall bracket, and the Bill of Materials bought the WV-S8543.
 */
export function cameraBlockModel(blockId: string): string {
  return [...VERKADA_CAMERA_BLOCK_IDS, ...IPRO_CAMERA_BLOCK_IDS, ...HANWHA_CAMERA_BLOCK_IDS].find(([id]) => id === blockId)?.[1] ?? "";
}

export function defaultStencil(): Stencil {
  return {
    categories: [
      defaultCategory({ id: "cameras", name: "Cameras", ip: true, seriesIds: ["series-c"] }),
      defaultCategory({
        id: "doors",
        name: "Doors",
        ip: false,
        seriesIds: ["series-d", "series-dc", "series-cr", "series-gw"],
      }),
      defaultCategory({ id: "motions", name: "Motions", ip: false, seriesIds: ["series-md"] }),
      defaultCategory({ id: "buttons", name: "Buttons", ip: false, seriesIds: ["series-pb"] }),
      defaultCategory({ id: "acp", name: "ACP", ip: true, seriesIds: ["series-acp"] }),
      defaultCategory({ id: "intercoms", name: "Intercoms", ip: true, seriesIds: ["series-ic"] }),
      defaultCategory({ id: "switches", name: "Switches", ip: true, seriesIds: ["series-sw"] }),
      defaultCategory({ id: "waps", name: "WAPs", ip: true, seriesIds: ["series-wap"] }),
      // Data outlets land on a patch panel, not a switch port, so they are not IP Devices.
      defaultCategory({ id: "data", name: "Data outlets", ip: false, seriesIds: ["series-do"] }),
      defaultCategory({ id: "furniture", name: "Furniture", ip: false, seriesIds: ["series-fn"] }),
      defaultCategory({ id: "paging", name: "Paging", ip: false, seriesIds: ["series-spk", "series-hrn", "series-ips", "series-amp", "series-pa", "series-ph"] }),
      // LENS lockdown, EDC's tags (docs/reference/lens-design.md 0.10). LENS IP is the default head end;
      // its PoE lockdown buttons and the head end are IP Devices (Patching rows), the wired parts are not.
      defaultCategory({ id: "lens-ip", name: "LENS IP", ip: true, seriesIds: ["series-ldb", "series-lens"] }),
      defaultCategory({ id: "lens", name: "LENS", ip: false, seriesIds: ["series-st-e", "series-st-i", "series-exp", "series-bb", "series-lds", "series-rss", "series-ats", "series-wr", "series-whn", "series-spc", "series-ant"] }),
      // Clocks (clock-design.md 4a). Sapling wireless is the default; the master and the PoE clocks are IP Devices.
      defaultCategory({ id: "clocks", name: "Clocks", ip: false, seriesIds: ["series-cw", "series-cwg", "series-cw2", "series-dw", "series-cl", "series-rpt", "series-cb"] }),
      defaultCategory({ id: "clocks-ip", name: "Clocks IP", ip: true, seriesIds: ["series-cp", "series-cp2", "series-mc"] }),
      // Verkada intrusion alarm (family I). The panel and the wireless hub are on the network; the rest ride its RS-485 ports and zones.
      defaultCategory({ id: "intrusion-ip", name: "Intrusion IP", ip: true, seriesIds: ["series-bp", "series-wh"] }),
      defaultCategory({ id: "intrusion", name: "Intrusion", ip: false, seriesIds: ["series-be", "series-kp", "series-ms", "series-ss", "series-dpc", "series-db", "series-wds"] }),
      // Where the staff watch and answer (Davion gap 7): the iPad desk station (ACCX-TBL-3, a Wi-Fi iPad) takes
      // intercom calls on the Wi-Fi, so it brings no cable home; the VX52 viewing station shows the cameras on a
      // monitor, on a data drop (its one Gigabit port).
      defaultCategory({ id: "desk-stations", name: "Desk stations", ip: false, seriesIds: ["series-ds"] }),
      defaultCategory({ id: "viewing-stations", name: "Viewing stations", ip: true, seriesIds: ["series-vs"] }),
      defaultCategory({ id: "solar", name: "Solar power", ip: true, seriesIds: ["series-sol"] }),
      // A point-to-point radio, one end of a wireless link (M15; Perth Amboy Marina, hub job 79, as jobs 44 and 63).
      defaultCategory({ id: "radios", name: "Point-to-point radios", ip: true, seriesIds: ["series-ptp"] }),
      // A PoE vape and air quality sensor on a restroom ceiling (Verkada SV23, M5; jobs 78, 129 added it by hand).
      defaultCategory({ id: "sensors", name: "Sensors", ip: true, seriesIds: ["series-sv"] }),
    ],
    series: [
      defaultSeries("series-c", "C"),
      defaultSeries("series-cr", "CR"),
      defaultSeries("series-gw", "GW"),
      defaultSeries("series-d", "D"),
      defaultSeries("series-dc", "DC"),
      defaultSeries("series-md", "MD"),
      defaultSeries("series-pb", "PB"),
      defaultSeries("series-acp", "ACP"),
      defaultSeries("series-ic", "IC"),
      defaultSeries("series-sw", "SW"),
      defaultSeries("series-wap", "WAP"),
      defaultSeries("series-ptp", "PTP"),
      defaultSeries("series-do", "DO"),
      defaultSeries("series-fn", "FN"),
      defaultSeries("series-spk", "SPK"),
      defaultSeries("series-hrn", "HRN"),
      defaultSeries("series-ips", "IPS"),
      defaultSeries("series-ph", "PH"),
      defaultSeries("series-amp", "AMP"),
      defaultSeries("series-pa", "PA"),
      defaultSeries("series-ldb", "LDB"),
      defaultSeries("series-st-e", "ST-E"),
      defaultSeries("series-st-i", "ST-I"),
      defaultSeries("series-lens", "LENS"),
      defaultSeries("series-exp", "EXP"),
      defaultSeries("series-bb", "BB"),
      defaultSeries("series-rss", "RSS"),
      defaultSeries("series-ats", "ATS"),
      defaultSeries("series-lds", "LDS"),
      // LENS-3 wireless (KAL-670, Amity Orange): RF receiver, wireless horn, solar panel charger, antenna.
      defaultSeries("series-wr", "WR"),
      defaultSeries("series-whn", "WHN"),
      defaultSeries("series-spc", "SPC"),
      defaultSeries("series-ant", "ANT"),
      defaultSeries("series-cw", "CW"),
      defaultSeries("series-cwg", "CWG"),
      // A one-word prefix (bughunt 19): "CW-2-1-01" read like a clock on floor 2. Old jobs keep their CW-2 Series.
      defaultSeries("series-cw2", "CWD"),
      defaultSeries("series-dw", "DW"),
      defaultSeries("series-cl", "CL"),
      defaultSeries("series-rpt", "RPT"),
      defaultSeries("series-cb", "CB"),
      defaultSeries("series-cp", "CP"),
      defaultSeries("series-cp2", "CPD"),
      defaultSeries("series-mc", "MC"),
      defaultSeries("series-bp", "BP"),
      defaultSeries("series-wh", "WH"),
      defaultSeries("series-be", "BE"),
      defaultSeries("series-kp", "KP"),
      defaultSeries("series-ms", "MS"),
      defaultSeries("series-ss", "SS"),
      defaultSeries("series-dpc", "DPC"),
      defaultSeries("series-db", "DB"),
      defaultSeries("series-wds", "WDS"),
      defaultSeries("series-ds", "DS"),
      defaultSeries("series-vs", "VS"),
      defaultSeries("series-sol", "SOL"),
      defaultSeries("series-sv", "SV"),
    ],
    blocks: [
      // EDC mostly installs Verkada (2026-10-03): its cameras lead the list, each with its own detail.
      ...VERKADA_CAMERA_BLOCK_IDS.map(([id, model]) => defaultBlock({ id, name: `Verkada ${model}`, categoryId: "cameras", seriesId: "series-c", figure: "camera" })),
      ...IPRO_CAMERA_BLOCK_IDS.map(([id, model]) => defaultBlock({ id, name: `i-PRO ${model}`, categoryId: "cameras", seriesId: "series-c", figure: "camera" })),
      ...HANWHA_CAMERA_BLOCK_IDS.map(([id, model]) => defaultBlock({ id, name: `Hanwha ${model}`, categoryId: "cameras", seriesId: "series-c", figure: "camera" })),
      // A fisheye and a bullet with no maker, beside the generic C (Arbor Terrace, hub job 165 gap 2): a typed model is the one bought.
      defaultBlock({ id: "block-c-fisheye", name: "Fisheye camera", categoryId: "cameras", seriesId: "series-c", figure: "camera" }),
      defaultBlock({ id: "block-c-bullet", name: "Bullet camera", categoryId: "cameras", seriesId: "series-c", figure: "camera" }),
      defaultBlock({ id: "block-c", name: "C", categoryId: "cameras", seriesId: "series-c", figure: "camera" }),
      // An existing camera put in by others (Perth Amboy Housing, job 151 gap 3: 28 owner cameras drew as EDC's C on an
      // N2, screened). No Typical, so no cable, no parts and no spec questions; a Device of it starts Existing.
      defaultBlock({ id: BY_OTHERS_CAMERA_BLOCK_ID, name: "Existing camera (by others)", categoryId: "cameras", seriesId: "series-c", figure: "camera" }),
      defaultBlock({ id: "block-cr", name: "CR", categoryId: "doors", seriesId: "series-cr", figure: "cardReader" }),
      // A wireless lock gateway or hub (Verkada WH32 for AL54 locks, Type M16; a Schlage GWE job sets M10): Perth Amboy and Plumsted added it by hand.
      defaultBlock({ id: "block-gw", name: "GW", categoryId: "doors", seriesId: "series-gw", figure: "equipment" }),
      defaultBlock({ id: "block-d", name: "D", categoryId: "doors", seriesId: "series-d", figure: "door" }),
      defaultBlock({ id: "block-dc", name: "DC", categoryId: "doors", seriesId: "series-dc", figure: "contact" }),
      defaultBlock({ id: "block-md", name: "MD", categoryId: "motions", seriesId: "series-md", figure: "motion" }),
      defaultBlock({ id: "block-pb", name: "PB", categoryId: "buttons", seriesId: "series-pb", figure: "button" }),
      defaultBlock({ id: "block-acp", name: "ACP", categoryId: "acp", seriesId: "series-acp", figure: "acp" }),
      defaultBlock({ id: "block-ic", name: "IC", categoryId: "intercoms", seriesId: "series-ic", figure: "intercom" }),
      defaultBlock({
        id: "block-sw",
        name: "Switch",
        categoryId: "switches",
        seriesId: "series-sw",
        figure: "switch",
      }),
      defaultBlock({ id: "block-wap", name: "WAP", categoryId: "waps", seriesId: "series-wap", figure: "wap" }),
      defaultBlock({ id: "block-do", name: "Data outlet", categoryId: "data", seriesId: "series-do", figure: "dataOutlet" }),
      defaultBlock({ id: "block-chair", name: "Chair", categoryId: "furniture", seriesId: "series-fn", figure: "chair" }),
      defaultBlock({ id: "block-table", name: "Table", categoryId: "furniture", seriesId: "series-fn", figure: "table" }),
      defaultBlock({ id: "block-sofa", name: "Sofa", categoryId: "furniture", seriesId: "series-fn", figure: "sofa" }),
      defaultBlock({ id: "block-spk", name: "SPK", categoryId: "paging", seriesId: "series-spk", figure: "speaker" }),
      defaultBlock({ id: "block-hrn", name: "HRN", categoryId: "paging", seriesId: "series-hrn", figure: "speaker" }),
      defaultBlock({ id: "block-ips", name: "IPS", categoryId: "paging", seriesId: "series-ips", figure: "speaker" }),
      defaultBlock({ id: "block-amp", name: "AMP", categoryId: "paging", seriesId: "series-amp", figure: "equipment" }),
      defaultBlock({ id: "block-pa", name: "PA", categoryId: "paging", seriesId: "series-pa", figure: "equipment" }),
      // The office's desk paging mic, a Nyquist NQ-ZPMS-G2 on V41 (KAL-612 set 10 job 03; EDC's OWNCS design, blind test set 2 job 08 p.7).
      defaultBlock({ id: "block-ph", name: "PH", categoryId: "paging", seriesId: "series-ph", figure: "equipment" }),
      defaultBlock({ id: "block-lens-ip", name: "LENS IP", categoryId: "lens-ip", seriesId: "series-lens", figure: "lensPanel" }),
      defaultBlock({ id: "block-lens-2", name: "LENS-2", categoryId: "lens", seriesId: "series-lens", figure: "lensPanel" }),
      // LENS-3 (KAL-670, Amity Orange, blind test 04): EDC's LENSBASE3A, the LENS-2 board with the wireless base station, and the
      // wireless parts its quote sells by EDC's number. No maker publishes their terminals, so none has a Typical yet.
      defaultBlock({ id: "block-lens-3", name: "LENS-3", categoryId: "lens", seriesId: "series-lens", figure: "lensPanel" }),
      defaultBlock({ id: "block-lens3-wr", name: "WR", categoryId: "lens", seriesId: "series-wr", figure: "equipment" }),
      defaultBlock({ id: "block-lens3-horn", name: "WHN", categoryId: "lens", seriesId: "series-whn", figure: "speaker" }),
      defaultBlock({ id: "block-lens3-solar", name: "SPC", categoryId: "lens", seriesId: "series-spc", figure: "equipment" }),
      defaultBlock({ id: "block-lens3-ant", name: "ANT", categoryId: "lens", seriesId: "series-ant", figure: "equipment" }),
      defaultBlock({ id: "block-exp", name: "EXP", categoryId: "lens", seriesId: "series-exp", figure: "lensPanel" }),
      defaultBlock({ id: "block-ldb", name: "LDB", categoryId: "lens-ip", seriesId: "series-ldb", figure: "lockdown" }),
      defaultBlock({ id: "block-ldb-wired", name: "LDS", categoryId: "lens", seriesId: "series-lds", figure: "lockdown" }),
      defaultBlock({ id: "block-st-e", name: "ST-E", categoryId: "lens", seriesId: "series-st-e", figure: "strobe" }),
      defaultBlock({ id: "block-st-i", name: "ST-I", categoryId: "lens", seriesId: "series-st-i", figure: "strobe" }),
      defaultBlock({ id: "block-bb", name: "BB (2 Buttons)", categoryId: "lens", seriesId: "series-bb", figure: "buttonBox" }),
      defaultBlock({ id: "block-bb4", name: "BB (4 Buttons)", categoryId: "lens", seriesId: "series-bb", figure: "buttonBox" }),
      defaultBlock({ id: "block-rss", name: "RSS", categoryId: "lens", seriesId: "series-rss", figure: "buttonBox" }),
      defaultBlock({ id: "block-ats", name: "ATS", categoryId: "lens", seriesId: "series-ats", figure: "sign" }),
      defaultBlock({ id: "block-cw", name: "CW", categoryId: "clocks", seriesId: "series-cw", figure: "clock" }),
      defaultBlock({ id: "block-cwg", name: "CWG", categoryId: "clocks", seriesId: "series-cwg", figure: "clockGuard" }),
      defaultBlock({ id: "block-cw2", name: "CWD", categoryId: "clocks", seriesId: "series-cw2", figure: "clockTwo" }),
      defaultBlock({ id: "block-dw", name: "DW", categoryId: "clocks", seriesId: "series-dw", figure: "clockDigital" }),
      defaultBlock({ id: "block-cl", name: "CL", categoryId: "clocks", seriesId: "series-cl", figure: "clockWired" }),
      defaultBlock({ id: "block-cp", name: "CP", categoryId: "clocks-ip", seriesId: "series-cp", figure: "clockIp" }),
      defaultBlock({ id: "block-cp2", name: "CPD", categoryId: "clocks-ip", seriesId: "series-cp2", figure: "clockTwo" }),
      defaultBlock({ id: "block-mc", name: "MC", categoryId: "clocks-ip", seriesId: "series-mc", figure: "clockMaster" }),
      defaultBlock({ id: "block-rpt", name: "RPT", categoryId: "clocks", seriesId: "series-rpt", figure: "repeater" }),
      defaultBlock({ id: "block-cb", name: "CB", categoryId: "clocks", seriesId: "series-cb", figure: "equipment" }),
      defaultBlock({ id: "block-bp", name: "BP", categoryId: "intrusion-ip", seriesId: "series-bp", figure: "alarmPanel" }),
      defaultBlock({ id: "block-be", name: "BE", categoryId: "intrusion", seriesId: "series-be", figure: "alarmPanel" }),
      defaultBlock({ id: "block-kp", name: "KP", categoryId: "intrusion", seriesId: "series-kp", figure: "keypad" }),
      defaultBlock({ id: "block-ms", name: "MS", categoryId: "intrusion", seriesId: "series-ms", figure: "alarmMotion" }),
      defaultBlock({ id: "block-ss", name: "SS", categoryId: "intrusion", seriesId: "series-ss", figure: "siren" }),
      defaultBlock({ id: "block-dpc", name: "DPC", categoryId: "intrusion", seriesId: "series-dpc", figure: "alarmContact" }),
      defaultBlock({ id: "block-wh", name: "WH", categoryId: "intrusion-ip", seriesId: "series-wh", figure: "hub" }),
      defaultBlock({ id: "block-db", name: "DB", categoryId: "intrusion", seriesId: "series-db", figure: "button" }),
      // A battery door sensor (Verkada QC11-W, Type I11): no cable, pairs with a VLink hub (Clifton gap 7).
      defaultBlock({ id: "block-wds", name: "WDS", categoryId: "intrusion", seriesId: "series-wds", figure: "alarmContact" }),
      defaultBlock({ id: "block-ds", name: "DS", categoryId: "desk-stations", seriesId: "series-ds", figure: "deskStation" }),
      defaultBlock({ id: "block-vs", name: "VS", categoryId: "viewing-stations", seriesId: "series-vs", figure: "viewingStation" }),
      // A solar power and LTE unit on a camera pole (Gridless Sentry 2, M11): the pole's cameras home to its PoE ports (Camden gaps 1, 6).
      defaultBlock({ id: "block-sol", name: "SOL", categoryId: "solar", seriesId: "series-sol", figure: "equipment" }),
      defaultBlock({ id: "block-ptp", name: "PTP", categoryId: "radios", seriesId: "series-ptp", figure: "gateway" }),
      defaultBlock({ id: "block-sv", name: "SV", categoryId: "sensors", seriesId: "series-sv", figure: "airSensor" }),
    ],
  };
}

export function emptyDeviceCatalog(): DeviceCatalog {
  return {
    stencil: defaultStencil(),
    devices: [],
    deviceDeleteMode: "resequence",
  };
}

export function findCategory(stencil: Stencil, categoryId: string): Category | undefined {
  return stencil.categories.find((category) => category.id === categoryId);
}

export function findSeries(stencil: Stencil, seriesId: string): Series | undefined {
  return stencil.series.find((series) => series.id === seriesId);
}

const blockIndex = new WeakMap<readonly Block[], ReadonlyMap<string, number>>();

/** A Block by id. A long Block list is indexed once, as the Typicals are (typicals.ts findTypical): every schedule asks it for every Device. */
export function findBlock(stencil: Pick<Stencil, "blocks">, blockId: string): Block | undefined {
  const blocks = stencil.blocks;
  if (blocks.length < 8) return blocks.find((block) => block.id === blockId);
  let index = blockIndex.get(blocks);
  if (!index) {
    const made = new Map<string, number>();
    blocks.forEach((block, i) => {
      if (!made.has(block.id)) made.set(block.id, i);
    });
    blockIndex.set(blocks, (index = made));
  }
  const at = index.get(blockId);
  const hit = at === undefined ? undefined : blocks[at];
  // A list built up in place after it was indexed is read through.
  return hit?.id === blockId ? hit : blocks.find((block) => block.id === blockId);
}

export function requireCategory(stencil: Stencil, categoryId: string): Category {
  const category = findCategory(stencil, categoryId);
  if (!category) {
    throw new Error(`Category ${categoryId} is not in this Template`);
  }
  return category;
}

export function requireSeries(stencil: Stencil, seriesId: string): Series {
  const series = findSeries(stencil, seriesId);
  if (!series) {
    throw new Error(`Series ${seriesId} is not in this Template`);
  }
  return series;
}

export function requireBlock(stencil: Stencil, blockId: string): Block {
  const block = findBlock(stencil, blockId);
  if (!block) {
    throw new Error(`Block ${blockId} is not in this Template`);
  }
  return block;
}

export function categoryOfBlock(stencil: Stencil, block: Block): Category | null {
  return block.categoryId ? findCategory(stencil, block.categoryId) ?? null : null;
}

export function isIpBlock(stencil: Stencil, block: Block): boolean {
  const category = categoryOfBlock(stencil, block);
  if (category) {
    return category.ip;
  }
  return block.ip === true;
}

export function isIpDevice(stencil: Stencil, device: Device): boolean {
  const block = findBlock(stencil, device.blockId);
  if (block?.categoryId === "desk-stations" && poeMasterStation(deviceField(device, "model"))) return true;
  return block ? isIpBlock(stencil, block) : false;
}

/**
 * An intercom master station typed on a desk station Block, which runs on PoE: Aiphone's IX-MV7-W (802.3af). It is an
 * IP Device, with a CAT 6 home run, a switch port and its PoE, where Verkada's Wi-Fi iPad brings no cable. EDC's OWNCS
 * design runs it on its own CAT6A home run to the MDF switch (SEC-K01 p.8; blind test 2 job 09 bug B1).
 */
export function poeMasterStation(model: string): boolean {
  const product = model.trim() ? productNamedIn(model, (one) => one.system === "access") : null;
  return Boolean(product?.poeW);
}

/**
 * The number a Device's tag carries: the last number of a tag he typed, as D-5-24 on a floor 5
 * reader gives 24, else its sequence. A Plot tag ends in its sequence, so most Devices keep it.
 * Door point names and cable tags count from this, so a set rebuilt from an old one (a reader
 * tagged D-5-24 after a CR-5-EL took sequence 1) prints D-5-24 on I01, H02 and its cables, as the
 * plan bubble does (Schneider comparison, 2026-10-22). Made by Claude; Isaiah may overrule.
 */
export function ownNumber(device: Pick<Device, "name" | "buildingFloor" | "sequence">): number {
  return numberInTag(device) ?? device.sequence;
}

/**
 * The number a Device's tag ends in on its own floor, or null for a tag like CR-5-EL. A Device whose
 * tag names its number claims that number before one that only has its sequence, so CR-5-EL never
 * takes D-5-01 from the reader tagged D-5-01.
 */
export function numberInTag(device: Pick<Device, "name" | "buildingFloor">): number | null {
  const match = new RegExp(`^[A-Za-z][A-Za-z0-9]*-(${FLOOR_IN_TAG})-(\\d{1,4})$`).exec(device.name.trim());
  if (!match || parseFloor(match[1]) !== device.buildingFloor) return null;
  const n = Number(match[2]);
  return n > 0 ? n : null;
}

/**
 * Whether a Device's tag is the one Plot gave it (C-1-45), not one he typed from the plan or an old set (INT-26).
 * A tag Plot made that no issued set printed was never anyone's to remove (blind test round 2, Bellmawr bug 3).
 */
export function plotMadeTag(device: Pick<Device, "name" | "buildingFloor" | "sequence">, series: Series | undefined): boolean {
  return !!series && device.name.trim() === formatDeviceName(series, device.buildingFloor, device.sequence);
}

export function formatDeviceName(series: Series, buildingFloor: number, sequence: number): string {
  return series.pieces
    .map((piece) => {
      if (piece.kind === "text") {
        return piece.value;
      }
      if (piece.kind === "floor") {
        return floorLabel(buildingFloor);
      }
      return String(sequence).padStart(piece.width, "0");
    })
    .join("-");
}

export function devicesOfSeriesOnFloor(
  devices: readonly Device[],
  seriesId: string,
  buildingFloor: number,
  building = "",
): Device[] {
  return devices.filter((device) => device.seriesId === seriesId && device.buildingFloor === buildingFloor && inTagBuilding(device, building));
}

/**
 * Each building on a campus numbers its own tags from 01, as EDC's designs do (Greenwich job 150 gap 3:
 * Broad St's 1st floor began at C-1-52 after Nehaunsey MS; Denville job 156 gap 2, Great Meadows job 163
 * gap 6). A Device's building is its Sheet's `building`. `applyAction` sets each Sheet's building for the
 * length of one action, as it does the counters, so every path that names a Device follows the rule.
 * A Device with no building (unplaced, or a Sheet with none) numbers past every Device on the floor, as
 * before, so it never takes a tag another building holds. Two buildings may share a tag (C-1-01 in each).
 */
export type SheetBuildings = ReadonlyMap<string, string>;

let scopedBuildings: SheetBuildings | undefined;

/** Building name as a key: "Broad St " and "broad st" are one building. */
export function buildingKey(name: string | undefined): string {
  return (name ?? "").trim().replace(/\s+/g, " ").toUpperCase();
}

type BuildingSheet = { readonly id: string; readonly building?: string; readonly ownSite?: true; readonly titleBlock?: { readonly site?: string } };

/** A Sheet's tag building: its building, else an own-site Sheet's site words (a school saved before own-site Sheets named a building; Denville job 156 gap 2, Great Meadows job 163 gap 6). */
function sheetBuildingName(sheet: BuildingSheet): string {
  return buildingKey(sheet.building) || (sheet.ownSite ? buildingKey(sheet.titleBlock?.site) : "");
}

export function sheetBuildingsOf(sections: readonly { readonly sheets: readonly BuildingSheet[] }[]): SheetBuildings {
  return new Map(sections.flatMap((section) => section.sheets.flatMap((sheet) => (sheetBuildingName(sheet) ? [[sheet.id, sheetBuildingName(sheet)] as const] : []))));
}

export function withTagBuildings<T>(buildings: SheetBuildings | undefined, work: () => T): T {
  const outer = scopedBuildings;
  scopedBuildings = buildings;
  try {
    return work();
  } finally {
    scopedBuildings = outer;
  }
}

/** The building a Sheet's tags count in ("" for none). */
export function sheetTagBuilding(sheetId: string | undefined, buildings: SheetBuildings | undefined = scopedBuildings): string {
  return (sheetId && buildings?.get(sheetId)) || "";
}

/** The building a Device's tag counts in ("" for none). */
export function deviceTagBuilding(device: Pick<Device, "placement"> & Partial<Pick<Device, "building">>, buildings: SheetBuildings | undefined = scopedBuildings): string {
  if (device.placement.kind !== "placed") return "";
  return buildingKey(device.building) || sheetTagBuilding(device.placement.sheetId, buildings);
}

/** Whether a Device counts toward a tag run in this building: no building counts every Device. */
function inTagBuilding(device: Device, building: string): boolean {
  if (!building) return true;
  const own = deviceTagBuilding(device);
  return own === "" || own === building;
}

/**
 * The next tag number in a Series on a floor: one past the highest in use,
 * never a gap and never a number a Device holds (owner's decision,
 * 2026-09-29: after an Excel import brings in C-1-99 the next is C-1-100).
 * With the Series, a tag typed or imported by hand counts by its name too, so
 * a Device renamed to C-1-07 in a Schedule is never given a twin.
 */
export function nextSequence(
  devices: readonly Device[],
  seriesId: string,
  buildingFloor: number,
  series?: Series,
  counters: TagCounters | undefined = scopedCounters,
  building = "",
): number {
  if (series?.acrossJob) return nextAcrossJob(devices, series, counters);
  const used = devicesOfSeriesOnFloor(devices, seriesId, buildingFloor, building).map((device) => device.sequence);
  // The saved high-water mark: a number once given is never given again,
  // even after the Device that held it is deleted (critique 8).
  const high = counters?.[tagCounterKey(seriesId, buildingFloor, building)];
  if (typeof high === "number" && high >= 1) used.push(high);
  if (series) {
    for (const device of devices) {
      if (!inTagBuilding(device, building)) continue;
      const named = sequenceInName(device.name, series, buildingFloor);
      if (named !== null) used.push(named);
    }
  }
  return used.length === 0 ? 1 : Math.max(...used) + 1;
}

/** The next number of a Series that runs across the whole job: past every Device of it, on any floor or Building. */
export function nextAcrossJob(devices: readonly Device[], series: Series, counters: TagCounters | undefined): number {
  const used = devices.filter((device) => device.seriesId === series.id).map((device) => device.sequence);
  for (const device of devices) {
    const named = sequenceInName(device.name, series, device.buildingFloor);
    if (named !== null) used.push(named);
  }
  for (const [key, high] of Object.entries(counters ?? {})) if (key.replace(/^.*\//, "").startsWith(`${series.id}@`) && high >= 1) used.push(high);
  return used.length === 0 ? 1 : Math.max(...used) + 1;
}

/** The Devices that share a Series's run of numbers with this one: its floor and Building, or the whole job. */
export function seriesRunOf(devices: readonly Device[], series: Series, device: Pick<Device, "seriesId" | "buildingFloor">, building = ""): Device[] {
  return series.acrossJob ? devices.filter((item) => item.seriesId === series.id) : devicesOfSeriesOnFloor(devices, series.id, device.buildingFloor, building);
}

/**
 * The highest tag number ever given per Series and floor, saved in the PLT
 * (key `tagCounterKey`). Only ever raised; undo restores it with the
 * document snapshot it lives in.
 */
export type TagCounters = { readonly [key: string]: number };

export function tagCounterKey(seriesId: string, buildingFloor: number, building = ""): string {
  // A building's own run (job 150 gap 3) keeps its own mark, "BROAD ST/series-c@1"; still ends "@floor".
  return building ? `${building}/${seriesId}@${buildingFloor}` : `${seriesId}@${buildingFloor}`;
}

/**
 * The counters of the document an action runs on. `applyAction` sets them for
 * the length of one synchronous action, so every path that names a Device
 * (drop, copy, paste, Duplicate Sheet, Excel rows, a floor change) numbers
 * past the high-water mark without each one threading the document through.
 */
let scopedCounters: TagCounters | undefined;

export function withTagCounters<T>(counters: TagCounters | undefined, work: () => T): T {
  const outer = scopedCounters;
  scopedCounters = counters;
  try {
    return work();
  } finally {
    scopedCounters = outer;
  }
}

function escapeTagText(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** The number a tag carries when it reads as this Series on this floor ("C-1-100" is 100), else null. */
export function sequenceInName(name: string, series: Series, buildingFloor: number): number | null {
  if (!series.pieces.some((piece) => piece.kind === "sequence")) return null;
  const parts = series.pieces.map((piece) => (piece.kind === "text" ? escapeTagText(piece.value) : piece.kind === "floor" ? floorLabel(buildingFloor) : "(\\d+)"));
  const match = new RegExp(`^${parts.join("-")}$`, "i").exec(name.trim());
  const value = match ? Number(match[1]) : Number.NaN;
  return Number.isInteger(value) && value >= 1 ? value : null;
}

export function planLabelOf(device: Device): string {
  return device.name;
}

export function placedDevicesOnSheet(devices: readonly Device[], sheetId: string): Device[] {
  return devices.filter(
    (device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId,
  );
}

export function unplacedDevices(devices: readonly Device[]): Device[] {
  return devices.filter((device) => device.placement.kind === "unplaced");
}

export function dropSizeInches(block: Block, sheet: Sheet, symbolSizeIn = DEFAULT_SYMBOL_SIZE_IN): { widthIn: number; heightIn: number } {
  if (isAnnotativeBlock(block)) {
    return symbolBoxInches(block, symbolSizeIn);
  }
  const underlay = sheet.viewport.underlay;
  const scale = underlay ? pageScaleOf(underlay) : null;
  if (scale) {
    return {
      widthIn: block.defaultWidthIn * scale.paperInPerWorldIn,
      heightIn: block.defaultHeightIn * scale.paperInPerWorldIn,
    };
  }
  return { widthIn: UNSCALED_DROP_IN, heightIn: UNSCALED_DROP_IN };
}

export function requireBuildingFloor(value: number | string): number {
  const floor = parseFloor(value);
  if (floor === null) {
    throw new Error(FLOOR_HINT);
  }
  return floor;
}

export function requireViewportPoint(sheet: Sheet, xIn: number, yIn: number): { xIn: number; yIn: number } {
  if (typeof xIn !== "number" || !Number.isFinite(xIn) || typeof yIn !== "number" || !Number.isFinite(yIn)) {
    throw new Error("Drop the Block in the Viewport");
  }
  if (offCanvas(sheet, xIn, yIn)) {
    throw new Error("Drop the Block in the Viewport");
  }
  return { xIn, yIn };
}

/**
 * Slide placed Devices on one Sheet by the same offset. Each stays inside the
 * Viewport: a drag past the frame edge stops the Device on the edge.
 */
export function moveDevicesOn(input: {
  devices: readonly Device[];
  sheet: Sheet;
  deviceIds: readonly string[];
  dxIn: number;
  dyIn: number;
}): Device[] {
  if (!Number.isFinite(input.dxIn) || !Number.isFinite(input.dyIn)) {
    throw new Error("Move the Blocks by a real distance");
  }
  // No clamp here: the document holds the moved set inside the frame as one,
  // symbol and all (frame-keep.ts), so a pick keeps its layout at the edge.
  const moving = new Set(input.deviceIds);
  return input.devices.map((device) => {
    const place = device.placement;
    if (!moving.has(device.id) || place.kind !== "placed" || place.sheetId !== input.sheet.id) {
      return device;
    }
    return { ...device, placement: { ...place, xIn: place.xIn + input.dxIn, yIn: place.yIn + input.dyIn } };
  });
}

function newDeviceId(): string {
  return crypto.randomUUID();
}

function namedDevice(input: {
  stencil: Stencil;
  devices: readonly Device[];
  block: Block;
  buildingFloor: number;
  placement: DevicePlacement;
}): Device {
  const series = requireSeries(input.stencil, input.block.seriesId);
  const building = input.placement.kind === "placed" ? sheetTagBuilding(input.placement.sheetId) : "";
  const sequence = nextSequence(input.devices, series.id, input.buildingFloor, series, undefined, building);
  return {
    id: newDeviceId(),
    blockId: input.block.id,
    seriesId: series.id,
    name: formatDeviceName(series, input.buildingFloor, sequence),
    sequence,
    buildingFloor: input.buildingFloor,
    layerId: layerIdForCategory(input.block.categoryId),
    placement: input.placement,
    description: "",
    patch: emptyDevicePatch(),
    cable: null,
    typical: null,
    // A camera by others is on the wall already: it starts Existing, off cable, the BOM and patching (job 151 gap 3).
    ...(input.block.id === BY_OTHERS_CAMERA_BLOCK_ID ? { status: "existing" as const } : {}),
    ...(input.block.figure === "acp" ? { closetDoors: true as const } : {}),
  };
}

export function dropDeviceOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sheet: Sheet;
  blockId: string;
  xIn: number;
  yIn: number;
  symbolSizeIn?: number;
}): Device[] {
  const block = requireBlock(input.stencil, input.blockId);
  const point = requireViewportPoint(input.sheet, input.xIn, input.yIn);
  const size = dropSizeInches(block, input.sheet, input.symbolSizeIn);
  const device = namedDevice({
    stencil: input.stencil,
    devices: input.devices,
    block,
    buildingFloor: input.sheet.buildingFloor,
    placement: {
      kind: "placed",
      sheetId: input.sheet.id,
      xIn: point.xIn,
      yIn: point.yIn,
      widthIn: size.widthIn,
      heightIn: size.heightIn,
    },
  });
  return [...input.devices, device];
}

export type DeviceDropSpec = {
  readonly sheet: Sheet;
  readonly blockId: string;
  readonly xIn: number;
  readonly yIn: number;
  readonly tag?: string;
  readonly suiteId?: string;
  readonly wing?: string;
  readonly location?: string;
  readonly walkCategory?: string;
};

/**
 * Drop one or many Devices in a single pass (#672, #674), setting each optional shared id, Wing, Location and Tag
 * without copying the Device array per drop or triggering full document sync between devices.
 */
export function dropDevicesOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  drops: readonly DeviceDropSpec[];
  symbolSizeIn?: number;
}): Device[] {
  const out = [...input.devices];
  const tagKey = (name: string): string => name.trim().replace(/\s+/g, " ").toUpperCase();
  const allTags = new Set<string>();
  const looseTags = new Set<string>();
  const tagsByBuilding = new Map<string, Set<string>>();
  const recordTag = (name: string, building: string): void => {
    const k = tagKey(name);
    if (!k) return;
    allTags.add(k);
    if (!building) {
      looseTags.add(k);
    } else {
      let set = tagsByBuilding.get(building);
      if (!set) {
        set = new Set();
        tagsByBuilding.set(building, set);
      }
      set.add(k);
    }
  };
  const isTagTaken = (name: string, building: string): boolean => {
    const k = tagKey(name);
    if (!k) return true;
    if (!building) return allTags.has(k);
    return looseTags.has(k) || Boolean(tagsByBuilding.get(building)?.has(k));
  };
  for (const existing of out) {
    recordTag(existing.name, deviceTagBuilding(existing));
  }
  for (const drop of input.drops) {
    const block = requireBlock(input.stencil, drop.blockId);
    const point = requireViewportPoint(drop.sheet, drop.xIn, drop.yIn);
    const size = dropSizeInches(block, drop.sheet, input.symbolSizeIn);
    let device = namedDevice({
      stencil: input.stencil,
      devices: out,
      block,
      buildingFloor: drop.sheet.buildingFloor,
      placement: {
        kind: "placed",
        sheetId: drop.sheet.id,
        xIn: point.xIn,
        yIn: point.yIn,
        widthIn: size.widthIn,
        heightIn: size.heightIn,
      },
    });
    const suiteId = suiteText(drop.suiteId);
    if (suiteId) device = { ...device, suiteId };
    const wing = suiteText(drop.wing);
    if (wing) device = { ...device, wing };
    const walkCategory = suiteText(drop.walkCategory);
    if (walkCategory && block.categoryId) device = { ...device, walkCategory: { name: walkCategory, categoryId: block.categoryId } };
    const location = drop.location?.trim();
    if (location) device = withDeviceField(device, "location", location);
    const wantedTag = drop.tag?.trim();
    const building = deviceTagBuilding(device);
    if (wantedTag && wantedTag !== device.name && !isTagTaken(wantedTag, building)) {
      device = { ...device, name: wantedTag };
    }
    out.push(device);
    recordTag(device.name, building);
  }
  return out;
}

export function createUnplacedDeviceOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  blockId: string;
  buildingFloor: number;
}): Device[] {
  const block = requireBlock(input.stencil, input.blockId);
  const device = namedDevice({
    stencil: input.stencil,
    devices: input.devices,
    block,
    buildingFloor: requireBuildingFloor(input.buildingFloor),
    placement: { kind: "unplaced" },
  });
  return [...input.devices, device];
}

function retag(device: Device, series: Series): Device {
  return {
    ...device,
    name: formatDeviceName(series, device.buildingFloor, device.sequence),
  };
}

/** A tag he typed, or one that came with a walk, is a name and not a number of the run: Renumber and a new floor leave it (KAL-1055). */
function hasOwnTag(device: Device, series: Series): boolean {
  return device.name !== formatDeviceName(series, device.buildingFloor, device.sequence);
}

export function deleteDeviceOn(input: {
  stencil: Stencil;
  devices: readonly Device[];
  deviceId: string;
  mode: DeviceDeleteMode;
}): { devices: Device[]; mode: DeviceDeleteMode } {
  const current = input.devices.find((device) => device.id === input.deviceId);
  if (!current) {
    throw new Error("That Block is not in this Project");
  }
  const remaining = input.devices.filter((device) => device.id !== input.deviceId);
  if (input.mode === "gap") {
    return { devices: remaining, mode: "gap" };
  }
  const series = requireSeries(input.stencil, current.seriesId);
  // A building's run closes only its own gap (job 150 gap 3): another building's tags never move.
  const building = series.acrossJob ? "" : deviceTagBuilding(current);
  const siblings = seriesRunOf(remaining, series, current)
    .filter((device) => device.sequence > current.sequence && (!building || deviceTagBuilding(device) === building))
    .sort((left, right) => left.sequence - right.sequence);
  const shifted = new Map<string, Device>();
  for (const sibling of siblings) {
    const next = { ...sibling, sequence: sibling.sequence - 1 };
    shifted.set(sibling.id, hasOwnTag(sibling, series) ? next : retag(next, series));
  }
  return {
    devices: remaining.map((device) => shifted.get(device.id) ?? device),
    mode: "resequence",
  };
}

export function retagDevicesOnSheetFloor(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sheetId: string;
  buildingFloor: number;
}): Device[] {
  const floor = requireBuildingFloor(input.buildingFloor);
  // A Device already on that floor keeps its tag: setting the floor a Sheet has renamed CR-1-01 to CR-1-07 (KAL-973).
  const moving = placedDevicesOnSheet(input.devices, input.sheetId).filter((device) => device.buildingFloor !== floor);
  if (moving.length === 0) {
    return [...input.devices];
  }
  const going = new Set(moving);
  const staying = input.devices.filter((device) => !going.has(device));
  const bySeries = new Map<string, Device[]>();
  for (const device of moving) {
    const list = bySeries.get(device.seriesId) ?? [];
    list.push(device);
    bySeries.set(device.seriesId, list);
  }
  const renamed: Device[] = [];
  for (const [seriesId, group] of bySeries) {
    const series = requireSeries(input.stencil, seriesId);
    // A run across the job has no floor in its tags: a floor change keeps them.
    if (series.acrossJob) {
      for (const device of group) renamed.push({ ...device, buildingFloor: floor });
      continue;
    }
    const named = group.filter((device) => hasOwnTag(device, series));
    for (const device of named) renamed.push({ ...device, buildingFloor: floor });
    const ordered = group.filter((device) => !named.includes(device)).sort((left, right) => left.sequence - right.sequence);
    let next = nextSequence(staying.concat(renamed), seriesId, floor, series, undefined, sheetTagBuilding(input.sheetId));
    // A floor with no number of this Series given yet: each Tag keeps its own number and only its floor changes,
    // so CR-1-05 becomes CR-2-05 and a gap left on purpose stays (real-user audit, Nov 17).
    const own = new Set(ordered.map((device) => device.sequence));
    if (next === 1 && own.size === ordered.length && ordered.every((device) => device.sequence >= 1)) {
      for (const device of ordered) renamed.push(retag({ ...device, buildingFloor: floor }, series));
      continue;
    }
    for (const device of ordered) {
      renamed.push(retag({ ...device, buildingFloor: floor, sequence: next }, series));
      next += 1;
    }
  }
  const byId = new Map(renamed.map((device) => [device.id, device]));
  return input.devices.map((device) => byId.get(device.id) ?? device);
}

export function copyPlacedDevicesToSheet(input: {
  stencil: Stencil;
  devices: readonly Device[];
  sourceSheetId: string;
  targetSheetId: string;
  buildingFloor: number;
}): Device[] {
  const floor = requireBuildingFloor(input.buildingFloor);
  const moving = placedDevicesOnSheet(input.devices, input.sourceSheetId)
    .slice()
    .sort((left, right) => {
      if (left.seriesId !== right.seriesId) {
        return left.seriesId.localeCompare(right.seriesId);
      }
      return left.sequence - right.sequence;
    });
  let next = [...input.devices];
  for (const device of moving) {
    if (device.placement.kind !== "placed") {
      continue;
    }
    const series = requireSeries(input.stencil, device.seriesId);
    const sequence = nextSequence(next, device.seriesId, floor, series, undefined, sheetTagBuilding(input.targetSheetId));
    // The copy keeps its suite id: the suite rule (docs/suite/SUITE-RULES.md, "One device, one shared id") and
    // KAL-589's check say every copy and duplicate keeps it. Its Wing follows the copied Page, which keeps the same Wing.
    const kept = device;
    next = [
      ...next,
      {
        ...kept,
        id: newDeviceId(),
        name: formatDeviceName(series, floor, sequence),
        sequence,
        buildingFloor: floor,
        placement: {
          ...device.placement,
          sheetId: input.targetSheetId,
        },
      },
    ];
  }
  return next;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`${label} is damaged.`);
  }
  return value;
}

function requireNumber(value: unknown, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} is damaged.`);
  }
  return value;
}

function parsePiece(value: unknown): SeriesPiece {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new Error("A piece of a Series name is damaged.");
  }
  if (value.kind === "text") {
    return { kind: "text", value: requireString(value.value, "A Series's fixed text") };
  }
  if (value.kind === "floor") {
    return { kind: "floor" };
  }
  if (value.kind === "sequence") {
    const width = requireNumber(value.width, "A Series's number width");
    if (!Number.isInteger(width) || width < 1 || width > 6) {
      throw new Error("A Series's number width is damaged.");
    }
    return { kind: "sequence", width };
  }
  throw new Error("A piece of a Series name is damaged.");
}

function parseSeries(value: unknown): Series {
  if (!isRecord(value)) {
    throw new Error("A Series is damaged.");
  }
  if (!Array.isArray(value.pieces)) {
    throw new Error("A Series is damaged: its name pieces are missing.");
  }
  return {
    id: requireString(value.id, "A Series's id"),
    name: requireString(value.name, "A Series's name"),
    pieces: value.pieces.map(parsePiece),
    ...(value.acrossJob === true ? { acrossJob: true as const } : {}),
  };
}

function parseCategory(value: unknown): Category {
  if (!isRecord(value)) {
    throw new Error("A Category is damaged.");
  }
  if (!Array.isArray(value.seriesIds) || value.seriesIds.some((id) => typeof id !== "string")) {
    throw new Error("A Category's list of Series is damaged.");
  }
  return {
    id: requireString(value.id, "A Category's id"),
    name: requireString(value.name, "A Category's name"),
    ip: value.ip === true,
    defaultSeriesId: requireString(value.defaultSeriesId, "A Category's default Series"),
    seriesIds: value.seriesIds,
    ...keptText(value, "libraryEntryId"),
  };
}

function parseFigure(value: unknown): FigureId {
  if (typeof value === "string" && (FIGURE_IDS as readonly string[]).includes(value)) {
    return value as FigureId;
  }
  throw new Error("A Block's drawing is damaged.");
}

function parseBlock(value: unknown): Block {
  if (!isRecord(value)) {
    throw new Error("A Block is damaged.");
  }
  const width = requireNumber(value.defaultWidthIn, "A Block's default width");
  const height = requireNumber(value.defaultHeightIn, "A Block's default height");
  if (width <= 0 || height <= 0) {
    throw new Error("A Block's default size is damaged: it is 0 or less.");
  }
  return {
    id: requireString(value.id, "A Block's id"),
    name: requireString(value.name, "A Block's name"),
    categoryId: value.categoryId === null || value.categoryId === undefined ? null : requireString(value.categoryId, "A Block's Category"),
    seriesId: requireString(value.seriesId, "A Block's Series"),
    ip: value.ip === true ? true : value.ip === false ? false : null,
    defaultWidthIn: width,
    defaultHeightIn: height,
    figure: parseFigure(value.figure),
    ...(value.customArt !== undefined ? { customArt: parseCustomArt(value.customArt) } : {}),
    ...(typeof value.defaultTypicalId === "string" && value.defaultTypicalId ? { defaultTypicalId: value.defaultTypicalId } : {}),
    ...withParsedPin(value.pin),
    ...(typeof value.symbol === "string" && BLOCK_SYMBOL.test(value.symbol) ? { symbol: value.symbol } : {}),
    ...keptText(value, "libraryEntryId"),
  };
}

function parsePlacement(value: unknown): DevicePlacement {
  if (!isRecord(value) || typeof value.kind !== "string") {
    throw new Error("A Block's place on the plan is damaged.");
  }
  if (value.kind === "unplaced") {
    return { kind: "unplaced" };
  }
  if (value.kind !== "placed") {
    throw new Error("A Block's place on the plan is damaged.");
  }
  const widthIn = requireNumber(value.widthIn, "A Block's width");
  const heightIn = requireNumber(value.heightIn, "A Block's height");
  if (widthIn <= 0 || heightIn <= 0) {
    throw new Error("A Block's size is damaged: it is 0 or less.");
  }
  return {
    kind: "placed",
    sheetId: requireString(value.sheetId, "A Block's Page"),
    xIn: requireNumber(value.xIn, "A Block's place"),
    yIn: requireNumber(value.yIn, "A Block's place"),
    widthIn,
    heightIn,
  };
}

function parseDevicePatch(value: unknown): DevicePatch {
  if (value === undefined || value === null) {
    return emptyDevicePatch();
  }
  if (!isRecord(value)) {
    throw new Error("A Block's patch details are damaged.");
  }
  return {
    switch: typeof value.switch === "string" ? value.switch : "",
    switchPort: typeof value.switchPort === "string" ? value.switchPort : "",
    patchPanelPort: typeof value.patchPanelPort === "string" ? value.patchPanelPort : "",
    vlan: typeof value.vlan === "string" ? value.vlan : "",
    ip: typeof value.ip === "string" ? value.ip : "",
    subnetMask: typeof value.subnetMask === "string" ? value.subnetMask : "",
    gateway: typeof value.gateway === "string" ? value.gateway : "",
    mac: typeof value.mac === "string" ? value.mac : "",
  };
}

export function parseDevice(value: unknown): Device {
  if (!isRecord(value)) {
    throw new Error("A Block is damaged.");
  }
  const sequence = requireNumber(value.sequence, "A Block's number");
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new Error("A Block's number is damaged.");
  }
  return {
    id: requireString(value.id, "A Block's id"),
    blockId: requireString(value.blockId, "A Block's symbol"),
    seriesId: requireString(value.seriesId, "A Block's Series"),
    name: requireString(value.name, "A Block's name"),
    sequence,
    buildingFloor: requireBuildingFloor(requireNumber(value.buildingFloor, "A Block's floor")),
    layerId: typeof value.layerId === "string" ? value.layerId : LAYER_SHAPES,
    ...withSymbolAt(parsePlacement(value.placement), value),
    description: typeof value.description === "string" ? value.description : "",
    ...(isRecord(value.fieldEvidence) ? { fieldEvidence: parseFieldEvidence(value.fieldEvidence) } : {}),
    ...(Array.isArray(value.jobAttachments) ? { jobAttachments: value.jobAttachments.filter((entry): entry is JobAttachment => isRecord(entry) && typeof entry.mediaId === "string" && (entry.file === undefined || isJobMediaPath(entry.file))) } : {}),
    patch: parseDevicePatch(value.patch),
    cable: parseDeviceCable(value.cable),
    typical: parseDeviceTypical(value.typical),
    ...withParsedFields(value.fields),
    ...(value.sizeOverride === true ? { sizeOverride: true as const } : {}),
    ...withParsedView(value.view),
    ...withParsedRange(value.range),
    ...(typeof value.homeClosetId === "string" && value.homeClosetId ? { homeClosetId: value.homeClosetId } : {}),
    ...(value.closetDoors === true ? { closetDoors: true as const } : {}),
    ...withParsedTagAt(value.tagAt),
    ...withParsedTagKept(value.tagKept),
    ...withParsedPin(value.pin),
    ...(normalRotation(value.rotationDeg) ? { rotationDeg: normalRotation(value.rotationDeg)! } : {}),
    ...parseStatus(value.status),
    ...(value.status === "relocate" ? parseMovedFrom(value.movedFrom) : {}),
    ...((value.status === "relocate" || value.status === "replace" || value.status === "existing") && typeof value.relocatedFrom === "string" && value.relocatedFrom.trim() ? { relocatedFrom: value.relocatedFrom.trim() } : {}),
    ...(value.status === "existing" && typeof value.removedTag === "string" && value.removedTag.trim() ? { removedTag: value.removedTag.trim() } : {}),
    ...keptText(value, "suiteId"),
    ...keptText(value, "wing"),
    ...parseWalkCategory(value.walkCategory),
    ...parseFieldTaken(value.fieldTaken),
    ...(Array.isArray(value.fieldMediaOff) && value.fieldMediaOff.length ? { fieldMediaOff: value.fieldMediaOff.filter((id): id is string => typeof id === "string") } : {}),
    ...parseAlternate(value.alternate),
    ...(typeof value.building === "string" && value.building.trim() ? { building: value.building.trim() } : {}),
    ...parsePartSpots(value.partSpots),
  };
}

export const FIELD_TAKEN_WORDS = ["tag", "location", "wing", "notes", "description"] as const;
/** The field's own words and spot (a fraction of its page), each with when the file that brought it was made. */
export type FieldTaken = { readonly [K in (typeof FIELD_TAKEN_WORDS)[number]]?: { readonly said: string; readonly at: string;
  /** What a walk had said straight to Survey by then, and when. The walk's next word here is held against it. */ readonly walk?: { readonly id: string; readonly at: string; readonly said: string } } } & {
  readonly spot?: { readonly x: number; readonly y: number; readonly at: string };
};

function parseFieldTaken(value: unknown): { fieldTaken?: FieldTaken } {
  if (!value || typeof value !== "object") return {};
  const from = value as Record<string, { said?: unknown; at?: unknown; x?: unknown; y?: unknown; walk?: { id?: unknown; at?: unknown; said?: unknown } } | undefined>;
  const words = FIELD_TAKEN_WORDS.flatMap((key) => {
    const one = from[key];
    return typeof one?.said === "string" && typeof one.at === "string" ? [[key, { said: one.said, at: one.at, ...(typeof one.walk?.id === "string" && typeof one.walk.at === "string" && typeof one.walk.said === "string" ? { walk: { id: one.walk.id, at: one.walk.at, said: one.walk.said } } : {}) }] as const] : [];
  });
  const spot = from.spot;
  const kept = {
    ...Object.fromEntries(words),
    ...(typeof spot?.x === "number" && typeof spot.y === "number" && typeof spot.at === "string" ? { spot: { x: spot.x, y: spot.y, at: spot.at } } : {}),
  };
  return Object.keys(kept).length ? { fieldTaken: kept } : {};
}

function parseWalkCategory(value: unknown): { walkCategory?: WalkCategory } {
  const { name, categoryId } = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return typeof name === "string" && name.trim() && typeof categoryId === "string" && categoryId ? { walkCategory: { name: name.trim(), categoryId } } : {};
}

/** A suite field (KAL-589) kept exactly as the file had it when it is text with something in it; else left out. */
export function keptText<K extends string>(value: Record<string, unknown>, key: K): { [P in K]?: string } {
  const item = value[key];
  return typeof item === "string" && item.trim() ? ({ [key]: item } as { [P in K]?: string }) : {};
}

function withParsedTagAt(value: unknown): { tagAt?: DeviceTagAt } {
  const tagAt = parseTagAt(value);
  return tagAt ? { tagAt } : {};
}

function withParsedTagKept(value: unknown): { tagKept?: DeviceTagKept } {
  const tagKept = parseTagKept(value);
  return tagKept ? { tagKept } : {};
}

function withParsedRange(value: unknown): { range?: DeviceRange } {
  const range = parseDeviceRange(value);
  return range ? { range } : {};
}

function withParsedView(value: unknown): { view?: DeviceView } {
  const view = parseDeviceView(value);
  return view ? { view } : {};
}

function withParsedFields(value: unknown): { fields?: DeviceFields } {
  const fields = parseDeviceFields(value);
  return fields ? { fields } : {};
}

/** Built-in Blocks added after jobs were made, with the default Typical a new job gives them (block-defaults.ts). */
const LATER_BLOCK_TYPICALS: Readonly<Record<string, string>> = {
  "block-do": "lib-net-j1",
  "block-sol": "lib-misc-m11",
  "block-bp": "lib-alarm-i1", "block-be": "lib-alarm-i2", "block-kp": "lib-alarm-i3", "block-ms": "lib-alarm-i4", "block-ss": "lib-alarm-i5", "block-dpc": "lib-alarm-i6",
  "block-wh": "lib-alarm-i7", "block-db": "lib-alarm-i8", "block-wds": "lib-alarm-i11",
  "block-gw": "lib-misc-m16",
  "block-ptp": "lib-misc-m15",
  "block-ph": "lib-av-v41",
  "block-c-fisheye": "lib-camera-p9",
  "block-c-bullet": "lib-camera-q14",
};

function withBuiltinBlocks(stencil: Stencil): Stencil {
  const builtin = defaultStencil();
  const categories = [...stencil.categories];
  const series = [...stencil.series];
  const blocks = [...stencil.blocks];
  for (const category of builtin.categories) {
    if (!categories.some((item) => item.id === category.id)) {
      categories.push(category);
    }
  }
  for (const item of builtin.series) {
    if (!series.some((existing) => existing.id === item.id)) {
      series.push(item);
    }
  }
  // A built-in Block a job lacks goes in where the built-in list has it (the Verkada cameras ahead of C).
  builtin.blocks.forEach((block, index) => {
    if (blocks.some((existing) => existing.id === block.id)) return;
    // A job that made its own Block of that name (PTP, GW: Hopatcong, Avon) keeps it, with no second one beside it.
    if (blocks.some((existing) => existing.name.trim().toLowerCase() === block.name.toLowerCase())) return;
    const nextId = builtin.blocks.slice(index + 1).find((later) => blocks.some((existing) => existing.id === later.id))?.id;
    const at = nextId ? blocks.findIndex((existing) => existing.id === nextId) : -1;
    // A job from before the Verkada camera Blocks gets them with EDC's default Typicals, as a new job does (block-defaults.ts).
    const typicalId = [...VERKADA_CAMERA_BLOCK_IDS, ...IPRO_CAMERA_BLOCK_IDS, ...HANWHA_CAMERA_BLOCK_IDS].find(([id]) => id === block.id)?.[2] ?? LATER_BLOCK_TYPICALS[block.id];
    const added = typicalId ? { ...block, defaultTypicalId: typicalId } : block;
    if (at < 0) blocks.push(added);
    else blocks.splice(at, 0, added);
  });
  return { categories, series, blocks };
}

function parseStencil(value: unknown): Stencil {
  if (value === undefined) {
    return defaultStencil();
  }
  if (!isRecord(value)) {
    throw new Error("The Template is damaged.");
  }
  if (!Array.isArray(value.categories) || !Array.isArray(value.series) || !Array.isArray(value.blocks)) {
    throw new Error("The Template is damaged.");
  }
  return {
    categories: value.categories.map(parseCategory),
    series: value.series.map(parseSeries),
    blocks: value.blocks.map(parseBlock),
  };
}

export function parseDeviceCatalog(raw: Record<string, unknown>): DeviceCatalog {
  const stencil = withBuiltinBlocks(parseStencil(raw.stencil));
  const devices = raw.devices === undefined ? [] : Array.isArray(raw.devices) ? raw.devices.map(parseDevice) : null;
  if (!devices) {
    throw new Error("The Blocks are damaged.");
  }
  const assigned = devices.map((device) => {
    if (device.layerId === LAYER_SHAPES) {
      const block = findBlock(stencil, device.blockId);
      if (block) {
        const fromCategory = layerIdForCategory(block.categoryId);
        if (fromCategory !== LAYER_SHAPES) {
          return { ...device, layerId: fromCategory };
        }
      }
    }
    return device;
  });
  const mode = raw.deviceDeleteMode;
  if (mode !== undefined && mode !== "resequence" && mode !== "gap") {
    throw new Error("The Block delete setting is damaged.");
  }
  return {
    stencil,
    devices: assigned,
    deviceDeleteMode: mode === "gap" ? "gap" : "resequence",
  };
}

export function isDeviceDeleteMode(value: unknown): value is DeviceDeleteMode {
  return value === "resequence" || value === "gap";
}
