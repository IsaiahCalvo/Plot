import { deviceField, FIGURE_IDS, lockPowerValue, type Block, type Category, type Device, type FigureId } from "./device.ts";
import { productNamedIn } from "./systems/products.ts";
import type { Typical } from "./typicals.ts";
import { isIlluminatorTypical } from "./illuminator.ts";
import { isGatewaySpec } from "./panel-layout/wireless.ts";
import { deviceTypical, typicalCamera } from "./view-cone-resolve.ts";
import { lensForProduct, modelOfStorageSku } from "./typical-gen/camera-lens.ts";
import { CAMERAS, type CameraForm } from "./typical-gen/camera-catalog.ts";
import { cellularKind, CELLULAR_WORDS, type CellularKind } from "./systems/cellular.ts";

/**
 * The plan symbol a Device draws (docs/ui/build-v4/PLAN-SYMBOLS.md). A Block's
 * figure is the start; its Typical picks the camera kind (fixed, PTZ, dual,
 * 180, 270, 360) and says inside or outside. Outlined is exterior, filled is
 * interior, as on Verkada's Bluebeam set and NCS plans.
 */

export const CAMERA_SYMBOLS = ["cameraBullet", "cameraPtz", "cameraDual", "camera180", "camera270", "camera360"] as const;
/**
 * Kinds only a Typical picks: a wireless lock or reader, a wireless panel interface, a horn (a speaker Block whose
 * sounding part is a horn), and a cellular booster's amplifier and its three antennas (job 169 gap 5).
 */
export const WORD_SYMBOLS = ["wirelessLock", "pim", "horn", "booster", "antennaDome", "antennaLowProfile", "antennaPanel"] as const;
export const DETAIL_CAMERA_WORDS = {
  cameraDome: "Fixed dome camera", cameraMiniDome: "Mini-dome camera", cameraIrBullet: "IR bullet camera",
  cameraFisheye180: "180° fisheye camera", cameraFisheye360: "360° fisheye camera",
  cameraTriple: "Three-head multisensor camera", cameraQuad: "Four-head multisensor camera",
  cameraLpr: "License plate recognition camera", cameraCorner: "Corner camera", cameraDoorStation: "Video door station",
} as const;
export const DETAIL_SPEAKER_WORDS = {
  speakerCeiling: "Ceiling speaker", speakerWall: "Wall-mount speaker", speakerCorridor: "Bi-directional corridor speaker",
  speakerPendant: "Pendant speaker", speakerColumn: "Column speaker", speakerClock: "IP speaker / clock intercom",
  speakerIp: "IP PoE speaker", speakerSub: "Subwoofer", speakerBeacon: "Visual strobe / beacon",
} as const;
type DetailCamera = keyof typeof DETAIL_CAMERA_WORDS;
type DetailSpeaker = keyof typeof DETAIL_SPEAKER_WORDS;
const DETAIL_CAMERAS = Object.keys(DETAIL_CAMERA_WORDS) as DetailCamera[];
const DETAIL_SPEAKERS = Object.keys(DETAIL_SPEAKER_WORDS) as DetailSpeaker[];
export const PLAN_SYMBOL_IDS = [...FIGURE_IDS, ...CAMERA_SYMBOLS, ...WORD_SYMBOLS, ...DETAIL_CAMERAS, ...DETAIL_SPEAKERS] as const;
export type PlanSymbolId = (typeof PLAN_SYMBOL_IDS)[number];

/** The plan symbol of each cellular kind (systems/cellular.ts). */
export const CELLULAR_SYMBOL: Readonly<Record<CellularKind, PlanSymbolId>> = { booster: "booster", dome: "antennaDome", lowProfile: "antennaLowProfile", panel: "antennaPanel" };
/**
 * A symbol, its side and its model: `camera`, `camera-ext`, `camera@CD53`,
 * `camera-ext@CD43-E`. The Line set reads the side (filled inside, outlined
 * outside); the EDC set colors by model, as EDC's Visio legends do.
 */
export type SymbolKey = PlanSymbolId | `${PlanSymbolId}-ext` | `${PlanSymbolId}@${string}` | `${PlanSymbolId}-ext@${string}` | `${PlanSymbolId}~${string}` | `${PlanSymbolId}-ext~${string}`;

/**
 * The letters a shop drawing sets at a symbol's corners, as Schneider's legend
 * (SE-011 SEC-A02) does: T1 at the top right, T2 at the bottom right. "W"
 * under a card reader is wireless, "X" beside a motion sensor is a request to
 * exit. Engineers' legends do the same (the Manalapan PA bid: "WP", "R", "H").
 * In the key they ride after a `~`: `cardReader~/K`, `intercom~V/M`.
 */
export type CornerMarks = { readonly t1: string; readonly t2: string };

/** The job's symbol set: EDC's colored Visio symbols (default, for aerials) or the Line set (for black-and-white plans). */
export type SymbolStyle = "edc" | "line";

/** Per-Block choices that override the job's set (Isaiah, 2026-10-20: a camera in Schneider's plain line, a strobe in EDC's colors). */
export type BlockSymbolStyles = Readonly<Record<string, SymbolStyle>>;

export function symbolStyleOf(document: { readonly lineSymbols?: true; readonly symbolStyles?: BlockSymbolStyles }, blockId?: string): SymbolStyle {
  const own = blockId ? document.symbolStyles?.[blockId] : undefined;
  return own ?? (document.lineSymbols ? "line" : "edc");
}

/** Symbols that draw filled inside and outlined outside. Furniture, doors and head-end boxes do not. */
const TWO_FILL = new Set<PlanSymbolId>(["camera", ...CAMERA_SYMBOLS, ...DETAIL_CAMERAS, ...DETAIL_SPEAKERS, "cardReader", "keypad", "contact", "rex", "motion", "alarmMotion", "alarmContact", "siren", "button", "lockdown", "intercom", "strobe", "speaker", "horn", "clock", "hub", "wap", "airSensor", "wirelessLock", "lock"]);

export function hasExterior(id: PlanSymbolId): boolean {
  return TWO_FILL.has(id);
}

export function symbolKey(id: PlanSymbolId, exterior: boolean, model = "", marks: CornerMarks = NO_MARKS): SymbolKey {
  const side = exterior && TWO_FILL.has(id) ? `${id}-ext` : id;
  const marked = marks.t1 || marks.t2 ? `${side}~${marks.t1}/${marks.t2}` : side;
  // A space in a model ("Control 126WT") is kept as "_" so the Legend prints it back.
  const clean = model.trim().replace(/\s+/g, "_").replace(/[^A-Za-z0-9._-]/g, "");
  return (clean ? `${marked}@${clean}` : marked) as SymbolKey;
}

export type SymbolParts = { readonly id: PlanSymbolId; readonly exterior: boolean; readonly model: string; readonly marks?: CornerMarks };

const NO_MARKS: CornerMarks = { t1: "", t2: "" };

export function parseSymbolKey(key: SymbolKey): SymbolParts {
  const [front = "", typed = ""] = key.split("@");
  const model = typed.replace(/_/g, " ");
  const [head = "", corner] = front.split("~");
  const [t1 = "", t2 = ""] = corner?.split("/") ?? [];
  const marks = corner === undefined ? {} : { marks: { t1, t2 } };
  return head.endsWith("-ext") ? { id: head.slice(0, -4) as PlanSymbolId, exterior: true, model, ...marks } : { id: head as PlanSymbolId, exterior: false, model, ...marks };
}

/** What each corner letter means, from Schneider's SE-011 legend: the Legend row spells it out. */
const MARK_WORDS: Readonly<Record<string, string>> = {
  N: "online", F: "offline", W: "wireless", M: "mullion", LR: "long range", K: "keypad",
  P: "panic", R: "door release", X: "request-to-exit", PS: "own power supply",
};
const LOCK_MARK_WORDS: Readonly<Record<string, string>> = { M: "magnetic", LR: "latch retraction", EM: "electrified mortise", ET: "electrified trim", S: "electric strike" };
const INTERCOM_MARK_WORDS: Readonly<Record<string, string>> = { A: "audio", V: "video", E: "area of refuge", M: "master station", S: "substation" };

/**
 * The corner letters for one symbol, read from the words on its Block and
 * Typical, after Schneider's legend. A kind Plot draws as its own symbol (a
 * keypad, a REX, a panic button) gets the letter Schneider marks it with.
 */
export function cornerMarks(id: PlanSymbolId, words: string): CornerMarks {
  const has = (re: RegExp): boolean => re.test(words);
  switch (id) {
    case "cardReader":
    case "keypad":
      return {
        t1: has(/\bonline\b/i) ? "N" : has(/\boffline\b/i) ? "F" : "",
        t2: id === "keypad" ? "K" : has(/long[- ]range/i) ? "LR" : has(/mullion/i) ? "M" : has(/wireless/i) ? "W" : "",
      };
    case "wirelessLock":
      // EDC's own wireless lock needs no "W"; Schneider's online or offline letter still says how it talks.
      return { t1: has(/\bonline\b/i) ? "N" : has(/\boffline\b/i) ? "F" : "", t2: "" };
    case "pim":
    case "gateway":
      // A wireless lock gateway with its own 12 VDC supply beside it (Lock Power "at door"): the plan shows the supply,
      // which needs a 120 VAC outlet there (blind test 3 job 02 round 3, bug 1: no plan drew it).
      return { t1: "", t2: has(/\bown power supply\b/i) ? "PS" : "" };
    case "button":
      return { t1: "", t2: has(/door release|remote release/i) ? "R" : "" };
    case "lockdown":
      return { t1: "", t2: "P" };
    case "rex":
      return { t1: "", t2: "X" };
    case "motion":
      return { t1: "", t2: has(/long[- ]range/i) ? "LR" : "" };
    case "lock":
      return {
        t1: "",
        t2: has(/latch[- ]retraction/i) ? "LR" : has(/mortise/i) ? "EM" : has(/\btrim\b/i) ? "ET" : has(/strike/i) ? "S" : has(/mag(netic)?[- ]?lock|\bmag\b|magnetic/i) ? "M" : "",
      };
    case "intercom":
      return {
        t1: has(/refuge/i) ? "E" : has(/video/i) ? "V" : has(/audio/i) ? "A" : "",
        t2: has(/master/i) ? "M" : has(/sub[- ]?station/i) ? "S" : "",
      };
    default:
      return NO_MARKS;
  }
}

/** The key a set tells apart: the Line set ignores the model. */
export function styleKey(key: SymbolKey, style: SymbolStyle): SymbolKey {
  if (style !== "line") return key;
  // A head-end box keeps its letters in the Line set too: the plan prints "AMP" and "PA", so the Legend row
  // must not fall back to "EQ" (Kent Place, look pass 2).
  const { id, model } = parseSymbolKey(key);
  if (BOXED.has(id) && /^[A-Z]{2,4}$/.test(model)) return key;
  return key.split("@")[0] as SymbolKey;
}

/** Kinds drawn as a box with 2 to 4 capitals in it, in both sets. */
const BOXED = new Set<PlanSymbolId>(["equipment", "switch", "alarmPanel", "booster", "alarmContact"]);

/** The Legend's words for each symbol. */
export const SYMBOL_WORDS: Readonly<Record<PlanSymbolId, string>> = {
  ...DETAIL_CAMERA_WORDS, ...DETAIL_SPEAKER_WORDS,
  camera: "Fixed camera", cameraBullet: "Bullet camera", horn: "Horn", wirelessLock: "Wireless lock", pim: "Wireless panel interface", cameraPtz: "PTZ camera", cameraDual: "Dual-head camera", camera180: "180° multisensor camera",
  camera270: "270° multisensor camera", camera360: "360° camera", cardReader: "Card reader", door: "Door", contact: "Door contact",
  motion: "Motion sensor", button: "Push button", acp: "Access control panel", intercom: "Intercom", switch: "Network switch",
  wap: "Wireless access point", chair: "Chair", table: "Table", sofa: "Sofa", speaker: "Speaker", equipment: "Equipment",
  keypad: "Keypad", rex: "Request-to-exit sensor", lockdown: "Lockdown button", strobe: "Strobe", clock: "Clock", hub: "Alarm hub",
  buttonBox: "Button box", lensPanel: "LENS cabinet", sign: "Signboard", clockIp: "IP clock", clockWired: "Wired clock", clockTwo: "Two-sided clock",
  clockGuard: "Gym clock", clockDigital: "Digital clock", clockMaster: "Master clock", repeater: "Clock repeater",
  gateway: "Gateway", airSensor: "Air quality sensor", dataOutlet: "Data outlet",
  alarmPanel: "Alarm panel", siren: "Siren strobe", alarmContact: "Alarm door contact", alarmMotion: "Alarm motion sensor", alarmGlass: "Glass break detector",
  deskStation: "Intercom desk station", viewingStation: "Video viewing station", lock: "Electronic lock",
  handhole: "Ground hand-hole, by GC",
  cameraPole: "Camera pole",
  illuminator: "IR illuminator",
  booster: CELLULAR_WORDS.booster, antennaDome: CELLULAR_WORDS.dome, antennaLowProfile: CELLULAR_WORDS.lowProfile, antennaPanel: CELLULAR_WORDS.panel,
};

export function symbolWords(key: SymbolKey): string {
  const { id, exterior, model, marks } = parseSymbolKey(key);
  const meaning = id === "intercom" ? INTERCOM_MARK_WORDS : id === "lock" ? LOCK_MARK_WORDS : MARK_WORDS;
  // A lockdown figure marked P is an alarm panic button (Verkada BR33), not a LENS lockdown button (job 46 gap 1).
  // A door contact figure lettered with a code is a monitor point (isMonitorPointTypical): "Monitor point, interior (MP)".
  const base = id === "lockdown" && (marks?.t1 === "P" || marks?.t2 === "P") ? "Panic button" : id === "alarmContact" && model ? "Monitor point" : SYMBOL_WORDS[id];
  const marked = [marks?.t1, marks?.t2].flatMap((mark) => (mark && meaning[mark] && !base.toLowerCase().includes(meaning[mark]!) ? [meaning[mark]!] : []));
  const side = TWO_FILL.has(id) ? `${base}, ${exterior ? "exterior" : "interior"}` : base;
  const words = marked.length ? `${side}, ${marked.join(", ")}` : side;
  // The booster's box letters are its Block's code, already in the Legend's code column: "Cell signal amplifier", not "(BDA)".
  return model && id !== "booster" ? `${words} (${model})` : words;
}

/** The camera schedule's In/Out rule: the Typical's words, or an outdoor cable (A7). */
const OUTDOOR = /outdoor|exterior|pole|parking|weather/i;

export function typicalIsOutdoor(typical: Typical | null | undefined): boolean {
  if (!typical) return false;
  const spec = typical.wiring;
  const words = `${typical.title ?? ""} ${typical.subtitle ?? ""} ${typical.cableLabelRule ?? ""} ${spec?.title ?? ""}`;
  const exteriorView = spec?.context.kind === "ceiling" && (spec.context.views ?? []).some((view) => view.exterior);
  return OUTDOOR.test(words) || exteriorView || (spec?.cables ?? []).some((cable) => cable.code === "A7");
}

const FORM_SYMBOL: Partial<Record<CameraForm, PlanSymbolId>> = { ptz: "cameraPtz", dualLens: "cameraDual", fisheye: "camera360", bullet: "cameraBullet" };

function productForm(product: string): { form: CameraForm; what: string } | null {
  const hit = Object.values(CAMERAS).find((item) => `${item.maker} ${item.model}` === product.trim());
  return hit?.form ? { form: hit.form, what: hit.what } : null;
}

/** The camera kind from its product (catalog form, lens), else the Typical's words. */
function cameraDetail(words: string): DetailCamera | undefined {
  if (/\b(lpr|anpr)\b|license[- ]plate/i.test(words)) return "cameraLpr";
  if (/video intercom|door station/i.test(words)) return "cameraDoorStation";
  if (/anti[- ]ligature|corner (camera|wedge)/i.test(words)) return "cameraCorner";
  if (/mini[- ]?dome/i.test(words)) return "cameraMiniDome";
  if (/fish[- ]?eye/i.test(words)) return /180/.test(words) ? "cameraFisheye180" : "cameraFisheye360";
  if (/(?:3|three)[- ]head/i.test(words)) return "cameraTriple";
  if (/(?:4|four)[- ]head|\bCH63-E\b/i.test(words)) return "cameraQuad";
  if (/\bir\b/i.test(words) && /bullet/i.test(words)) return "cameraIrBullet";
  if (/fixed[- ]dome/i.test(words)) return "cameraDome";
}

function speakerDetail(words: string): DetailSpeaker | undefined {
  if (/\bNQ-S1810WBC\b/i.test(words) || (/clock/i.test(words) && /speaker|intercom/i.test(words))) return "speakerClock";
  if (/subwoofer/i.test(words)) return "speakerSub";
  if (/bi[- ]?directional|corridor speaker/i.test(words)) return "speakerCorridor";
  if (/pendant/i.test(words)) return "speakerPendant";
  if (/line[- ]array|column speaker/i.test(words)) return "speakerColumn";
  if (/wall[- ]mount|wall baffle|box speaker/i.test(words)) return "speakerWall";
  if (/ceiling speaker/i.test(words)) return "speakerCeiling";
  if (/\b(ip|poe)\b/i.test(words) && /speaker/i.test(words)) return "speakerIp";
}

export function cameraSymbol(typical: Typical | null, blockName = ""): PlanSymbolId {
  const camera = typical ? typicalCamera(typical) : null;
  const words = `${blockName} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}`;
  const detail = cameraDetail(words);
  if (detail) return detail;
  if (camera) {
    const lens = lensForProduct(camera.product);
    const known = productForm(camera.product);
    const formSymbol = known ? FORM_SYMBOL[known.form] : undefined;
    if (formSymbol) return formSymbol;
    if (lens?.layout === "fisheye") return "camera360";
    // A 270° panorama (Pelco's Optera 270) reads as the 270 symbol, as a three-head camera does.
    if (lens?.layout === "panorama") return lens.hfovDeg === 360 ? "camera360" : lens.hfovDeg === 270 ? "camera270" : "camera180";
    if (lens?.layout === "heads") return lens.sensors === 2 ? "cameraDual" : lens.sensors === 3 ? "camera270" : "camera360";
    if (known?.form === "panoramic") return /360/.test(known.what) ? "camera360" : "camera180";
  }
  if (/\bptz\b|pan[- ]tilt/i.test(words)) return "cameraPtz";
  if (/bullet/i.test(words)) return "cameraBullet";
  if (/fish ?eye|360/i.test(words)) return "camera360";
  if (/270/.test(words)) return "camera270";
  if (/180|panoram/i.test(words)) return "camera180";
  if (/dual|two[- ]head|2[- ]head/i.test(words)) return "cameraDual";
  if (/multi/i.test(words)) return "camera360";
  return "camera";
}

/** A generic figure narrowed by the words on its Block and Typical. */
function refine(figure: FigureId, words: string): PlanSymbolId {
  if (figure === "button" || figure === "motion") {
    if (/panic|lockdown|duress|hold[- ]?up/i.test(words)) return "lockdown";
    if (/\brex\b|request[- ]to[- ]exit/i.test(words) && !/card reader door/i.test(words)) return "rex";
  }
  if ((figure === "cardReader" || figure === "door") && /wireless (lock|reader)|wireless lockset|\bNDE|\bLE[BM]?\b/i.test(words)) return "wirelessLock";
  // A battery lock on a lock Block is a wireless lock, never an "electrified mortise / trim" (Avon gap 12).
  if (figure === "lock" && /wireless|battery|\bNDE|\bLE[BM]?\w*\b|\bAD-?[234]00\b/i.test(words)) return "wirelessLock";
  if (figure === "cardReader" && /keypad|pin ?pad/i.test(words)) return "keypad";
  if ((figure === "equipment" || figure === "wap") && /\bPIM|panel interface/i.test(words)) return "pim";
  if (figure === "speaker" || figure === "equipment") {
    // A call switch drawn alone on the speaker Block (V39, V40) is a momentary push button (AtlasIED VPB-1A, Bogen
    // NQ-E7020), not a speaker (blind test set 9 job 02 round 5 bug 1).
    if (/\bcall switch\b/i.test(words) && !/speaker|horn/i.test(words.replace(/^\S+\s/, ""))) return "button";
    if (/clock/i.test(words)) return "clock";
    if (/strobe|beacon/i.test(words) && !/speaker|horn/i.test(words)) return "strobe";
  }
  if (figure === "equipment" || figure === "wap") {
    if (/air quality|vape|environmental/i.test(words)) return "airSensor";
    if (/gateway|cellular/i.test(words)) return "gateway";
    if (/\bhub\b/i.test(words)) return "hub";
  }
  return figure;
}

type Doc = { readonly typicals?: readonly Typical[]; readonly stencil: { readonly blocks: readonly Block[]; readonly categories?: readonly Category[] } };

/** "OSDP card reader (e.g. HID Signo, Verkada AD34)", "Card reader, SE-011 terminal strip (OSDP, +24 VDC)": words, not a model. */
const GENERIC_PRODUCT = /[,()]|\be\.g\./i;

/** The model the EDC set colors by:the camera, the reader or the speaker in the Typical ("CD53"). */
function modelOf(typical: Typical | null, id: PlanSymbolId): string {
  if (!typical) return "";
  const camera = id.startsWith("camera") ? typicalCamera(typical) : null;
  // The model, not the order SKU: "CR63-512E-HW" (512 GB on board) is a CR63-E, as the lens table reads it.
  if (camera) { const product = modelOfStorageSku(camera.product); return product.split(" ").slice(1).join(" ") || product; }
  const kinds: Partial<Record<PlanSymbolId, readonly string[]>> = { cardReader: ["cardReader"], keypad: ["cardReader"], speaker: ["speaker", "horn"], horn: ["speaker", "horn"], airSensor: ["other"] };
  const want = id.startsWith("speaker") ? kinds.speaker : kinds[id];
  const part = want ? typical.wiring?.parts.find((item) => want.includes(item.kind)) : undefined;
  const product = part?.productId ?? "";
  // A product that is a description names no model: the Legend printed
  // "Card reader, interior (cardreadere.g.HIDSignoVerkadaAD34)" (Schneider fidelity audit).
  if (GENERIC_PRODUCT.test(product)) return "";
  return product.split(" ").slice(1).join(" ") || product;
}

const marksFor = cornerMarks;

/**
 * An alarm Typical whose detector is a glass break: I34 and I35, a copy of one, or one whose cable rule or part says so
 * (GB-xx-yy, "Glass Break Detector"). Security legends draw it apart from the motion sensor: a box lettered GB beside
 * the circled MS (Begich MS E001, Coffman, blind test set 9 job 03 legend p2), or a round detector on its base
 * (Galaxy office floors, Package 2 Rev 4 p4, blind test set 6 job 03). KAL-612 fixes 151 item 4.
 */
export function isGlassBreakTypical(typical: Typical | null | undefined): boolean {
  if (!typical || typical.kind !== "alarm") return false;
  if (/^lib-alarm-i3[45]$/.test(typical.library?.id ?? "") || /^GB-/i.test(typical.cableLabelRule.trim())) return true;
  return (typical.wiring?.parts ?? []).some((part) => /glass ?break/i.test(part.label ?? ""));
}

/**
 * An alarm Typical that watches a relay, not a door: a monitor point (I36, I37, I49, a copy of one, or one tagged
 * MP-xx-yy). It takes the door contact figure, but a security legend gives each relay its own code (Coffman E001 for
 * Ptarmigan ES: BO boiler fail relay, PL phase loss relay, beside DC door contact), so its symbol prints its Block's code,
 * not DPC. Blind test set 10 job 04 round 3 gap 7: a boiler relay read as a door contact on B02 (KAL-612 fix 170).
 */
export function isMonitorPointTypical(typical: Typical | null | undefined): boolean {
  if (!typical || typical.kind !== "alarm") return false;
  return /^lib-alarm-i(36|37|49)$/.test(typical.library?.id ?? "") || /^MP-/i.test(typical.cableLabelRule.trim());
}

/** The symbol one Device draws on the plan and in the Legend. */
export function deviceSymbol(document: Doc, device: Device, block: Block): SymbolKey {
  const typical = deviceTypical(document, device);
  const ownSupply = lockPowerValue(deviceField(device, "lockPower")) === "At door" && isGatewaySpec(typical?.wiring) ? " own power supply" : "";
  const said = `${block.name} ${typical?.title ?? ""} ${typical?.subtitle ?? ""}${ownSupply}`;
  // A booster's amplifier and antennas draw their own symbols, never the clock repeater or the Wi-Fi gateway their
  // figure would (job 169 gap 5: "Clock Repeater" for a wall panel, "Gateway" for the BDA).
  const cell = block.figure === "camera" ? null : cellularKind(document, { blockId: block.id, typical: device.typical } as Device);
  // An IR illuminator's Typical draws the illuminator on a camera or equipment Block too: the tester's IR Block was on
  // the equipment figure in Category Cameras (blind test 11 job 04, KAL-612 fixes 173 item 2).
  const lamp = isIlluminatorTypical(typical) && (block.figure === "camera" || block.figure === "equipment");
  const narrowed = lamp ? "illuminator" : cell ? CELLULAR_SYMBOL[cell] : block.figure === "camera" ? cameraSymbol(typical, block.name) : block.figure === "intercom" && /video intercom|door station/i.test(said) ? "cameraDoorStation" : refine(block.figure, `${block.name} ${typical?.subtitle ?? ""}`);
  // A glass break on a motion Block draws as a glass break: Plot's own hint put I34's Block on the motion figure.
  const refined = narrowed === "alarmMotion" && isGlassBreakTypical(typical) ? "alarmGlass" : narrowed;
  // A horn throws sound one way: its own symbol shows which (look pass 2: "horns show no aim").
  const id: PlanSymbolId = block.figure === "speaker"
    ? (isHornDevice(document, device) || /paging horn/i.test(said) ? "horn" : speakerDetail(said) ?? refined)
    : block.figure === "strobe" && /beacon/i.test(said) ? "speakerBeacon" : refined;
  const sounds = id === "speaker" || id === "horn" || (id.startsWith("speaker") && id !== "speakerBeacon");
  // A head-end box prints its Block's code in the EDC set ("AMP", "IDF").
  // His own symbol words win (River Edge gap 3: "Existing ACP" printed AMP).
  const named = block.symbol ?? (/^[A-Z]{2,4}$/.test(block.name.trim()) ? block.name.trim() : "");
  // A monitor point on the door contact figure prints its own Block's code too ("MP"), never DPC (fix 170).
  // One named in words ("building alarm", prefix MP) prints its tag's letters, else MP: it drew DPC until `block edit
  // --symbol MP` (blind test set 10 job 03 round 4, B1; fix 171).
  const monitor = id === "alarmContact" && isMonitorPointTypical(typical);
  const code = id === "equipment" || id === "switch" || id === "alarmPanel" || id === "booster" ? named : monitor ? named || (/^([A-Z]{2,4})-/.exec(device.name.trim())?.[1] ?? "MP") : "";
  // A speaker or horn the plan puts outside ("Exterior, Entrance 2") is an exterior one, though its Typical serves
  // both (Fort Lee gap 6: the SPT15A at the entrance read "Speaker, interior").
  // A horn made for outdoors (the SPT15A) reads exterior with no Location word (Fort Lee gap 6).
  const outside = typicalIsOutdoor(typical) || (sounds && (/\b(exterior|outdoor|outside)\b/i.test(device.fields?.location ?? "") || soundsOutdoor(document, device)));
  // A speaker's typed Model is the speaker hung there, as on the BOM: seven models on one SPK Typical are seven Legend
  // rows, named as the maker sells them (A6TWHT is an A6T), and an all-weather cabinet is exterior (Saddle River 12).
  const typed = sounds ? deviceField(device, "model").trim() : "";
  // Schneider's "K" marks a card reader that has keys. A Block that is a keypad itself (an alarm keypad) draws the
  // keypad symbol and needs no letter beside it (look passes 5 and 6: a loose "K" by each Mountainside keypad).
  const cornerMarks = (symbol: PlanSymbolId, words: string): CornerMarks => {
    const marks = marksFor(symbol, words);
    return block.figure === "keypad" ? { ...marks, t2: "" } : marks;
  };
  if (typed) {
    const known = productNamedIn(typed, (product) => product.system === "paging");
    return symbolKey(id, outside || Boolean(known?.outdoor), known?.model ?? typed, cornerMarks(id, said));
  }
  // A camera's typed Model is the camera hung there, as the BOM buys it: 13 CF81-E typed on the CF83-E Block's
  // Typical printed "360° camera, interior (CF83-E)" (Kent Place, Nov 10 content check). An order SKU reads as its model.
  const typedCamera = id.startsWith("camera") ? modelOfStorageSku(deviceField(device, "model").trim()) : "";
  return symbolKey(id, outside, code || typedCamera || modelOf(typical, id), cornerMarks(id, said));
}

/** A Device whose own sounding part is a horn (SPT15A, BDT30A), not a ceiling or wall speaker: the Legend calls it a horn. */
export function isHornDevice(document: Doc, device: Device): boolean {
  const parts = deviceTypical(document, device)?.wiring?.parts ?? [];
  return parts.find((part) => (part.kind === "speaker" || part.kind === "horn") && part.role !== "remote" && !part.byOthers)?.kind === "horn";
}

/** The Device's own speaker or horn is a paging product made for outdoors (the catalog's `outdoor`). */
function soundsOutdoor(document: Doc, device: Device): boolean {
  const parts = deviceTypical(document, device)?.wiring?.parts ?? [];
  const own = parts.find((part) => (part.kind === "speaker" || part.kind === "horn") && part.role !== "remote" && !part.byOthers);
  return Boolean(own?.productId && productNamedIn(own.productId, (product) => product.system === "paging")?.outdoor);
}

/**
 * How far the symbol turns, clockwise: his Rotation, else a camera's view
 * heading, so the lens points where the cone does. The tag never turns.
 */
export function symbolTurnDeg(device: Device, block: Block | undefined): number {
  if (device.rotationDeg !== undefined) return device.rotationDeg;
  return block?.figure === "camera" ? Math.round(device.view?.headingDeg ?? 0) % 360 : 0;
}

export type SymbolHost = Doc & { readonly lineSymbols?: true; readonly symbolStyles?: BlockSymbolStyles };

/** Everything a renderer needs for one Device's symbol: the key, its turn and the job's set. */
export function drawnSymbol(host: SymbolHost, device: Device): { key: SymbolKey; turnDeg: number; style: SymbolStyle } | null {
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  if (!block) return null;
  return { key: deviceSymbol(host, device, block), turnDeg: symbolTurnDeg(device, block), style: symbolStyleOf(host, block.id) };
}
