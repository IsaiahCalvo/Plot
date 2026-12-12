import type { CableType } from "./cable-types.ts";
import { cableSpecText, TBD_TEXT, typicalSlotText, type TypicalSlot } from "./device-links.ts";
import { deviceField, MIN_TAG_PT, type Device } from "./device.ts";
import { isFuture, isRemoved, isWork } from "./device-status.ts";
import { bubbleWordWidthIn } from "./print-tag-font.ts";
import type { TagStyle } from "./typical-actions.ts";
import { typicalHasForm } from "./typical-drawing.ts";
import { findTypical, type Typical } from "./typicals.ts";
import { isDoorPartHost, readerDoorOf } from "./door-parts.ts";
import { isHeadEnd } from "./closet-homes.ts";
import { plainZoneList } from "./zone-words.ts";

/**
 * The split bubble (Schneider's "Device Labeling"): a circle cut across the
 * middle, its lower half cut again. Name on top, cable bottom-left, typical
 * bottom-right, all three one size in Arial Narrow. Every bubble on a Sheet is
 * one size, the size most of its tags need; a longer tag grows its own ring a
 * little, then sets its words smaller (Schneider fidelity, round 3; UI audit
 * 22). The desk and the issued PDF read
 * the same numbers from here.
 */

export type BubbleText = {
  readonly name: string;
  readonly cable: string;
  readonly typical: string;
  /** A long tag's words, set smaller than the Sheet's type so its bubble keeps the Sheet's size. */
  readonly sizePt?: number;
  /**
   * A Device to remove has no cable and no Typical: its ring prints only its
   * tag, centered, with no cross line and no "-- | --" halves (River Edge gap 7).
   */
  readonly nameOnly?: true;
  /**
   * One half is empty on every such tag in the job: the code it does carry
   * prints alone across the lower half, with no half line and no "--"
   * (loneHalfOf). The other half's word is "".
   */
  readonly lone?: "cable" | "typical";
  /**
   * The half line moved off center, in inches (right is positive), so a long
   * code takes the room a short one beside it leaves ("A1,(2)U1 | V3").
   */
  readonly split?: number;
  /**
   * A word still too long at the smallest type prints narrower, to this share
   * of its own length, so no word ever runs past its cell (look gap 3).
   */
  readonly squeeze?: { readonly name?: number; readonly cable?: number; readonly typical?: number };
};

export type BubbleHost = {
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly cableTypes?: readonly CableType[];
  readonly tagStyle?: TagStyle;
};

/**
 * The ring and cut lines on paper, in inches: 1.15 pt, as heavy as the
 * heaviest symbol line, as Schneider's are (1/40 of a 41 pt bubble).
 * A bubble's leader prints at the same weight.
 */
export const BUBBLE_STROKE_IN = 0.016;
/**
 * The smallest bubble as a multiple of its type: Schneider's 27 pt ring round
 * the default 6.19 pt tag on 11x17 (tokens.json, B02's bubble), 27.53 pt to
 * the ring's outside. It was 4, so a Sheet of short tags (the site plan) drew
 * 24.2 pt bubbles (UI audit 21).
 */
export const BUBBLE_MIN_DIAMETER_RATIO = 4.45;
/**
 * Schneider's bubble words read heavier than plain Arial Narrow: each glyph
 * is also stroked this many points wide in its own ink, a medium weight.
 */
export const BUBBLE_WORD_STROKE_PT = 0.3;
/** Helvetica's cap height, the share of the size a word stands above its baseline. */
const CAP = 0.72;
/** The name's center above the cross line and the codes' below it, as a share of the radius. */
const NAME_ROW = 0.37;
const CODE_ROW = 0.4;

export function bubbleTextOf(host: BubbleHost, device: Device): BubbleText {
  // An Existing or Remove Device gets no cable and no Typical from EDC (bughunt 25).
  // A later phase's Device keeps its whole tag: it is planned work, only not in this contract.
  // An Existing paging Device the new system ties into says which zone it rides and its tap ("SPK-1-01 | ZN7 | 1W"),
  // so the plan shows the zoning it keeps; the "--" halves told nothing on 447 Watchung speakers (S29-1).
  if (!isWork(device) && !isFuture(device)) {
    const zone = isRemoved(device) ? "" : zoneBubbleText(device);
    if (zone) return { name: device.name, cable: zone, typical: tapBubbleText(device) };
    return { name: device.name, cable: "", typical: "", nameOnly: true };
  }
  const cable = compactCableText(cableSpecText(device.cable, host.cableTypes ?? []), host.cableTypes ?? []);
  const typical = bubbleTypicalText(device.typical, host.typicals ?? []);
  // Nothing to say under the name: the ring prints the tag alone, with no cross
  // line and no "-- | --" halves, which read as unfinished on six issued sets
  // (Nov 9 look pass, gap 4). One empty half keeps Schneider's "--", so the
  // other code stays on its own side ("CEL-01 | -- | O1", Galaxy SEC-B03B).
  if (!cable && !typical) return { name: device.name, cable: "", typical: "", nameOnly: true };
  return { name: device.name, cable, typical };
}

/**
 * A paging Device's zone in a bubble half: "ZN7" for "7 Pink", the Zone Schedule's ZN and its number; words
 * with no number print as typed. An amplifier's several zones ("1, 2") print "ZN1,2". Empty: no zone.
 */
export function zoneBubbleText(device: Device): string {
  const zone = plainZoneList(deviceField(device, "zone")).trim();
  if (!zone) return "";
  const numbers = zone.split(",").map((one) => /^\s*(\d+)/.exec(one)?.[1]).filter((n): n is string => !!n);
  return numbers.length ? `ZN${numbers.join(",")}` : zone;
}

/** A speaker's own tap in a bubble half: "1W", "1/2W"; empty when none is typed. */
export function tapBubbleText(device: Device): string {
  const tap = deviceField(device, "tap").trim().replace(/\s*w(atts?)?$/i, "");
  return tap ? `${tap}W` : "";
}

/** Most codes a bubble prints, as the longest library defaults do ("A1,U1,U3", "L,D1,E1"). */
const MAX_BUBBLE_CODES = 3;
/** A door's own conductors: reader, REX, contact, lock (L1 to L5), its power and trigger pairs (D, E). */
const DOOR_PART = /^(\(\d+\))?(L\d|E\d|D\d)$/;

/**
 * A long cable list in a bubble (bughunt 2, finding 14): A9's intercom takes
 * "A1,L2,L3,L4,E1,E2", and every bubble on the Sheet grew to fit it. The
 * bubble prints the door's parts as its composite, as a reader's bubble says
 * L ("A1,L"); the Device Schedule and the cable schedule keep every code.
 * A list that is still long keeps its first code and counts the rest ("N1+3"),
 * the same form a three-code list takes when it does not fit (decisions audit 3).
 */
export function compactCableText(text: string, types: readonly CableType[]): string {
  const codes = text.split(",").filter(Boolean);
  if (codes.length <= MAX_BUBBLE_CODES) return text;
  const door = codes.filter((code) => DOOR_PART.test(code));
  const composite = door.some((code) => code.endsWith("L5")) ? "LW" : "L";
  const has = (code: string) => types.some((type) => type.code === code);
  const out = door.length >= 2 && door.some((code) => /L\d$/.test(code)) && has(composite) ? [...codes.filter((code) => !DOOR_PART.test(code)), composite] : codes;
  const unique = [...new Set(out)];
  if (unique.length <= MAX_BUBBLE_CODES) return unique.join(",");
  // Counted the one way the Sheet's bubbles count ("A1+2", countedCodes): first code, then how many more.
  return `${unique[0]}+${unique.length - 1}`;
}

/** What an empty half of a bubble prints, as Schneider's do ("D-2-03 | -- | C2"). */
export const EMPTY_HALF_TEXT = "--";

/** The words a bubble draws: a half with nothing in it says "--", never blank. */
export function bubbleWordsOf(host: BubbleHost, device: Device): BubbleText {
  const text = bubbleTextOf(host, device);
  if (text.nameOnly) return text;
  const lone = loneHalfOf(host);
  if (lone === "cable" && halfEmpty(text.typical)) return { name: text.name, cable: text.cable, typical: "", lone };
  if (lone === "typical" && halfEmpty(text.cable)) return { name: text.name, cable: "", typical: text.typical, lone };
  return { name: text.name, cable: text.cable || EMPTY_HALF_TEXT, typical: text.typical || EMPTY_HALF_TEXT };
}

/** A half with nothing in it: no code, or the "--" a Device set to take no cable already carries (Avon's wireless locks, South Amboy's 91). */
function halfEmpty(word: string): boolean {
  return !word || word === EMPTY_HALF_TEXT;
}

const loneCache = new WeakMap<readonly Device[], { typicals: unknown; cableTypes: unknown; lone: "cable" | "typical" | null }>();

/**
 * Which code a one-code tag carries in this job, or null when it keeps "--".
 * Schneider prints "--" in an empty half, and on its sets that is the odd tag
 * out. On EDC's jobs it was most of the plan: 447 of Watchung's 498 speakers
 * read "ZN7 | --", 91 of Hillsdale's 132 "-- | A1" (Nov 9 second look pass,
 * item 3). In all 28 rebuilt jobs the empty half is the same one on every
 * such tag, so the code can stand alone under the name and still say what it
 * is: the Legend's Device Labeling box names it. A job that leaves the cable
 * out on some tags and the Typical out on others keeps "--", so each code
 * stays on its own side.
 */
export function loneHalfOf(host: BubbleHost): "cable" | "typical" | null {
  const hit = loneCache.get(host.devices);
  if (hit && hit.typicals === host.typicals && hit.cableTypes === host.cableTypes) return hit.lone;
  let noCable = false;
  let noTypical = false;
  for (const device of host.devices) {
    if (device.placement.kind !== "placed") continue;
    const text = bubbleTextOf(host, device);
    if (text.nameOnly) continue;
    if (halfEmpty(text.cable)) noCable = true;
    if (halfEmpty(text.typical)) noTypical = true;
    if (noCable && noTypical) break;
  }
  const lone = noCable === noTypical ? null : noCable ? "typical" : "cable";
  loneCache.set(host.devices, { typicals: host.typicals, cableTypes: host.cableTypes, lone });
  return lone;
}

/**
 * Whether a Device prints a tag on a plan. Schneider tags each door once, at
 * its reader ("D-4-06 | L | A1"); the door's contact, REX and lock print as
 * bare symbols, since the reader's Typical draws them and its cable reaches
 * them. Head-end gear (an ACP, a switch, an NVR) prints as its boxed symbol
 * with no bubble; the riser and the closet's wall layout name it (SE-011
 * SEC-B06, SEC-B11). Gear whose symbol carries no letters keeps a name-only
 * bubble (readsItsLetters). Plot used to print "See CR-1-03" and "See G02" in a
 * bubble for these, which no Schneider set does (Isaiah, 2026-11-03).
 * A part or panel with a cable or a Typical of its own keeps its bubble, and
 * so does head-end gear whose tag he set by hand: a tag he put somewhere
 * always prints (South Amboy's MDF, look pass 2).
 * `bubbles` is bubblesOn(host), passed in when a caller asks for many Devices.
 */
export function tagsOnPlan(host: BubbleHost, device: Device, bubbles: boolean = bubblesOn(host)): boolean {
  // A tagged camera found to be existing gave its tag to the Removed box (removed-tags.ts): none on the plan.
  if (device.removedTag && device.status === "existing") return false;
  const text = bubbleTextOf(host, device);
  if (text.cable || text.typical) return true;
  if (isDoorPartHost(host) && readerDoorOf(host, device)) return false;
  if (!isWork(device)) return true;
  if (device.tagAt) return true;
  if (bubbles && "stencil" in host && isHeadEnd(host as Parameters<typeof isHeadEnd>[0], device)) return !readsItsLetters(host as Parameters<typeof isHeadEnd>[0], device);
  return true;
}

/** Figures drawn as a box with the gear's letters in it ("ACP", "SW", "AMP", "BP"). */
const LETTER_BOXES: ReadonlySet<string> = new Set(["acp", "switch", "equipment", "alarmPanel"]);

/**
 * Head-end gear whose symbol names it. A LENS cabinet or a master clock draws
 * a picture with no letters, so with no bubble nothing on the plan said which
 * Device it was (CPC High Point's EXP-1-01 to 03, look pass 5): it keeps a
 * name-only bubble.
 */
function readsItsLetters(host: Parameters<typeof isHeadEnd>[0], device: Device): boolean {
  const block = host.stencil.blocks.find((item) => item.id === device.blockId);
  return !block || LETTER_BOXES.has(block.figure);
}

/**
 * The typical half: its code, or TBD while that Typical has no drawing to
 * issue yet (a kind with no typical form); its column prints "Typical to be issued".
 */
export function bubbleTypicalText(slot: TypicalSlot | null | undefined, typicals: readonly Typical[]): string {
  const text = typicalSlotText(slot, typicals);
  if (slot?.kind !== "ref") return text;
  const typical = findTypical(typicals, slot.typicalId);
  return typical && !typicalHasForm(typical) ? TBD_TEXT : text;
}

/** Auto turns the bubble on once any Device has a Typical or a Cable (typicals decision 8). */
export function bubblesOn(host: BubbleHost): boolean {
  if (host.tagStyle === "bubble") return true;
  if (host.tagStyle === "name") return false;
  return host.devices.some((device) => {
    const text = bubbleTextOf(host, device);
    return text.cable !== "" || text.typical !== "";
  });
}

/** The air a word keeps from the ring and the cut lines, in inches: Schneider's words all but touch the ring. */
function airIn(sizePt: number): number {
  return (sizePt / 72) * 0.04;
}

/** The clear paper a word keeps from the cut lines: the stroked words would touch them otherwise. */
function lineAirIn(sizePt: number): number {
  return (sizePt / 72) * 0.08;
}

/** How far right of the half line a code may run at radius `r`: the ring's chord at its row's bottom. */
function codeReachIn(r: number, sizePt: number, extra = 0): number {
  const bottom = r * CODE_ROW + ((sizePt / 72) * CAP) / 2;
  const inner = r - airIn(sizePt) - extra;
  return bottom < inner ? Math.sqrt(inner * inner - bottom * bottom) : 0;
}

/**
 * The extra clear paper a long tag's smaller words keep inside the ring: half
 * the ring's line and half the words' own stroke, so no letter touches or
 * crosses the ring (bughunt 5, finding 9). Tags at the Sheet's type keep
 * Schneider's all-but-touching fit.
 */
const RING_CLEAR_IN = BUBBLE_STROKE_IN / 2 + BUBBLE_WORD_STROKE_PT / 144;

/** The length each word may run inside a bubble of radius `r` at `sizePt`: the name's row and one code's quarter. */
function wordRoomIn(r: number, sizePt: number, clear: boolean, nameOnly: boolean): { name: number; code: number; lone: number } {
  const extra = clear ? RING_CLEAR_IN : 0;
  const inner = r - airIn(sizePt) - extra;
  const half = ((sizePt / 72) * CAP) / 2;
  // A lone name sits on the ring's middle; a split bubble's name sits above the cross line.
  const top = nameOnly ? half : r * NAME_ROW + half;
  const name = top < inner ? 2 * Math.sqrt(inner * inner - top * top) : 0;
  const reach = codeReachIn(r, sizePt, extra);
  return { name, code: Math.max(0, reach - lineAirIn(sizePt)), lone: 2 * reach };
}

/** The furthest the half line moves off center, as a share of a code's room. */
const SPLIT_MOST = 0.75;

/**
 * How far the half line moves (inches, right positive) so a code too long for
 * its quarter takes the room the other code does not use. 0 when both fit, or
 * neither has room to give.
 */
function splitIn(text: BubbleText, room: number, sizePt: number): number {
  if (text.nameOnly || text.lone) return 0;
  const cable = bubbleWordWidthIn(text.cable, sizePt) - room;
  const typical = bubbleWordWidthIn(text.typical, sizePt) - room;
  const most = room * SPLIT_MOST;
  // The line lands midway between the two words when both then fit, so the long code is not set
  // edge to edge beside a short one with air to spare ("A1,L" on Somerset, fourth look pass).
  const share = (long: number, spare: number): number => Math.min(spare >= long ? (long + spare) / 2 : spare, most);
  if (cable > 0 && typical < 0) return share(cable, -typical);
  if (typical > 0 && cable < 0) return -share(typical, -cable);
  return 0;
}

/**
 * Whether every word fits its part of a bubble of radius `r` inches, all at
 * `sizePt`. `clear` keeps the words off the ring's line, for a long tag set smaller.
 */
export function bubbleWordsFit(text: BubbleText, r: number, sizePt: number, clear = false): boolean {
  const room = wordRoomIn(r, sizePt, clear, Boolean(text.nameOnly));
  if (text.nameOnly) return bubbleWordWidthIn(text.name, sizePt) <= room.name;
  const half = ((sizePt / 72) * CAP) / 2;
  // The name above the cross line and the codes below it: clear of it.
  if (r * NAME_ROW - half < lineAirIn(sizePt) || r * CODE_ROW - half < lineAirIn(sizePt)) return false;
  if (bubbleWordWidthIn(text.name, sizePt) > room.name) return false;
  if (text.lone) return bubbleWordWidthIn(text[text.lone], sizePt) <= room.lone;
  // Each code in its part: clear of the half line (moved over for a long code) and inside the ring.
  const split = splitIn(text, room.code, sizePt);
  return bubbleWordWidthIn(text.cable, sizePt) <= room.code + split + 1e-9 && bubbleWordWidthIn(text.typical, sizePt) <= room.code - split + 1e-9;
}

/**
 * How large a job's bubbles print. Schneider draws one ring size through a
 * whole set and has two: 27.1 pt on an open plan (SE-011, Columbia Site O; up
 * to 62 bubbles a sheet) and 20.2 to 20.7 pt on a crowded one (Project Galaxy
 * at 3/64", 132 bubbles on SEC-B03B; 550 Madison, 86 on SEC-B04). It never
 * drops a tag to make room. System Surveyor does the same with one "Element
 * Icon Size" slider for the whole survey. Measured Nov 9 2026 with PyMuPDF
 * over every plan in references/schneider (180 pages).
 */
export type TagFit = "regular" | "compact";
/** Schneider's crowded-plan ring beside its usual one: 20.2 of 27.1 pt. */
export const COMPACT_BUBBLE = 0.75;

/**
 * The diameter every bubble in a job shares, in paper inches, for a Tags size
 * of `sizePt`: BUBBLE_MIN_DIAMETER_RATIO times the type, or three quarters of
 * that on a crowded job. The ring is the constant, as Schneider's is: SE-011
 * sets "D-3-11" at 6.29 pt in it, Galaxy "B1B-40" at 3.54 pt and 550 Madison
 * "DC-01-07A" at 3.22 pt. It used to grow with the Sheet's tags, so a paging
 * plan's "SPK-1-100" drew 38 pt rings beside the security plan's 28 pt (Kent
 * Place B02, Nov 9 look pass, gap 1).
 */
export function bubbleDiameterIn(sizePt: number, fit: TagFit = "regular"): number {
  const whole = (sizePt / 72) * BUBBLE_MIN_DIAMETER_RATIO;
  // The crowded ring never goes under the one the floor's type fills: its words would print under 4.5 pt on 11x17.
  const small = Math.max(COMPACT_BUBBLE, Math.min(1, BUBBLE_WORD_FLOOR_PT / sizePt));
  return Math.round(whole * (fit === "compact" ? small : 1) * 1000) / 1000;
}

/**
 * The smallest a bubble's words go: 4.5 pt on 11x17 (1/8 in on Arch D), the
 * Los Alamos CAD manual's floor for plotted text (CSM200 212.1D). Schneider's
 * crowded plans go to 3.2 pt (550 Madison); Plot's sets do not (handoff
 * beat-schneider.md, item 3). A word too long at the floor is pressed
 * narrower, never set smaller.
 */
export const BUBBLE_WORD_FLOOR_PT = MIN_TAG_PT;

/** How small a long tag's words may go under a Tags size of `sizePt`. */
export function longTagFloorPt(sizePt: number): number {
  return Math.min(sizePt, BUBBLE_WORD_FLOOR_PT);
}

/** The share of a Sheet's tags that must fit before its words stop shrinking. */
const SHEET_FIT_SHARE = 0.9;

/**
 * The one size a Sheet's bubble words print at: the Tags size, or the largest
 * size under it at which nine tags in ten fit the ring whole. One long tag
 * does not shrink the Sheet; it alone goes smaller (bubbleWordsIn). Tags of
 * mixed sizes on one plan read as a mistake (River Edge, Specialty Steel).
 */
export function sheetWordPt(texts: readonly BubbleText[], diameterIn: number, sizePt: number): number {
  if (texts.length === 0) return sizePt;
  const r = diameterIn / 2;
  // One tag in ten may be long, and on a small Sheet always one.
  const need = Math.max(1, texts.length - Math.max(1, Math.floor(texts.length * (1 - SHEET_FIT_SHARE))));
  const floor = longTagFloorPt(sizePt);
  for (let pt = sizePt; pt > floor; pt -= 0.25) {
    let fits = 0;
    for (const text of texts) if (fitsAt(text, r, pt, sizePt)) fits += 1;
    if (fits >= need) return pt;
  }
  return floor;
}

/**
 * A tag fits whole or counted ("A1+2"), its words off the ring's line. The ring
 * no longer grows to suit the words, so they keep clear of it at every size.
 */
function fitsAt(text: BubbleText, r: number, pt: number, sizePt: number): boolean {
  void sizePt;
  return bubbleWordsFit(text, r, pt, true) || bubbleWordsFit(counted(text), r, pt, true) || bubbleWordsFit(countedAll(text), r, pt, true);
}

function counted(text: BubbleText): BubbleText {
  return { ...text, cable: countedCodes(text.cable), typical: countedCodes(text.typical) };
}

/** Codes in one half past two keep their first and count the rest: "A1,U1,U3" prints "A1+2". */
function countedCodes(list: string): string {
  const codes = list.split(",").filter(Boolean);
  return codes.length > 2 ? `${codes[0]}+${codes.length - 1}` : list;
}

/**
 * A list that names a count keeps its first code and counts the other cables:
 * "A1,(2)U1" prints "A1+2", "A1,(5)U1H" prints "A1+5". Two codes and a count
 * are too long for a quarter of the ring at any size worth reading (Saddle
 * River, Fort Lee, Specialty Steel: fourth and fifth look passes).
 */
function countedCables(list: string): string {
  const codes = list.split(",").filter(Boolean);
  if (codes.length < 2 || !codes.some((code) => /^\(\d+\)/.test(code))) return countedCodes(list);
  const count = (code: string): number => Number(/^\((\d+)\)/.exec(code)?.[1] ?? 1);
  const first = codes[0]!.replace(/^\(\d+\)/, "");
  const rest = codes.slice(1).reduce((sum, code) => sum + count(code), 0) + count(codes[0]!) - 1;
  return `${first}+${rest}`;
}

/** Whether a cable list prints counted ("A1+2") in a bubble: over two codes, or two with a count. The Legend then says what the count is. */
export function countsCables(list: string): boolean {
  const codes = list.split(",").filter(Boolean);
  return codes.length > 2 || (codes.length === 2 && codes.some((code) => /^\(\d+\)/.test(code)));
}

function countedAll(text: BubbleText): BubbleText {
  return { ...text, cable: countedCables(text.cable), typical: countedCables(text.typical) };
}

/** The narrowest a word is pressed before its type goes smaller instead. */
const SQUEEZE_MIN = 0.8;

/**
 * The words one bubble prints in the job's ring. Schneider's bubbles are one
 * size with the words filling them. `sheetPt` is the Sheet's word size
 * (sheetWordPt). A tag that does not fit at it prints its code lists counted
 * ("A1+2"; the schedules keep every code), then its three words smaller, and
 * at the floor a word still too long is pressed narrower to its cell's width,
 * so nothing ever crosses a line ("A1,(2)F1", "L1+2": Nov 9 look pass, gap 3).
 */
export function bubbleWordsIn(text: BubbleText, diameterIn: number, sizePt: number, sheetPt: number = sizePt): BubbleText {
  const r = diameterIn / 2;
  const sized = (words: BubbleText, pt: number): BubbleText => {
    const split = words.split ?? splitIn(words, wordRoomIn(r, pt, true, Boolean(words.nameOnly)).code, pt);
    const out = split ? { ...words, split } : words;
    return pt === sizePt ? out : { ...out, sizePt: pt };
  };
  if (bubbleWordsFit(text, r, sheetPt, true)) return sized(text, sheetPt);
  const some = counted(text);
  if (bubbleWordsFit(some, r, sheetPt, true)) return sized(some, sheetPt);
  const short = countedAll(text);
  if (bubbleWordsFit(short, r, sheetPt, true)) return sized(short, sheetPt);
  // Pressed narrower at the Sheet's size first, so its words stay as tall as its neighbours'.
  const floor = longTagFloorPt(sizePt);
  for (let pt = sheetPt; pt > floor; pt -= 0.25) {
    const pressed = pressedAt(short, r, pt, true, false);
    if (pressed) return sized(pressed, pt);
  }
  return sized(pressedAt(short, r, floor, true, true)!, floor);
}

/** `text` with each word too long for its cell pressed to the cell's width; null when one needs more than SQUEEZE_MIN, unless `force`. */
function pressedAt(text: BubbleText, r: number, pt: number, clear: boolean, force: boolean): BubbleText | null {
  const room = wordRoomIn(r, pt, clear, Boolean(text.nameOnly));
  let tight = false;
  const press = (word: string, most: number): number | undefined => {
    const width = bubbleWordWidthIn(word, pt);
    if (width <= most || width <= 0) return undefined;
    if (most / width < SQUEEZE_MIN) tight = true;
    // At the floor (`force`) a word is pressed as far as its cell needs: it never crosses the ring.
    return force ? most / width : Math.max(SQUEEZE_MIN, most / width);
  };
  const name = press(text.name, room.name);
  const split = splitIn(text, room.code, pt);
  const cable = text.nameOnly ? undefined : press(text.cable, text.lone ? room.lone : room.code + split);
  const typical = text.nameOnly ? undefined : press(text.typical, text.lone ? room.lone : room.code - split);
  if (tight && !force) return null;
  if (!name && !cable && !typical) return text;
  return { ...text, ...(split ? { split } : {}), squeeze: { ...(name ? { name } : {}), ...(cable ? { cable } : {}), ...(typical ? { typical } : {}) } };
}

export type BubbleLayout = {
  readonly diameterIn: number;
  /** Word centers from the bubble's center, in inches, and each word's size. */
  readonly name: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly cable: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly typical: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  /** Where the half line stands, from the bubble's center; null when the bubble has none (a lone code, a lone name). */
  readonly halfLineDx: number | null;
};

/** All three words one size, as Schneider sets them; each code centered in its part's room. */
export function bubbleLayout(diameterIn: number, sizePt: number, nameOnly = false, shape: Pick<BubbleText, "lone" | "split"> = {}): BubbleLayout {
  const r = diameterIn / 2;
  const col = (lineAirIn(sizePt) + codeReachIn(r, sizePt)) / 2;
  const split = shape.lone ? 0 : (shape.split ?? 0);
  return {
    diameterIn,
    name: { dx: 0, dy: nameOnly ? 0 : -r * NAME_ROW, sizePt },
    cable: { dx: shape.lone ? 0 : -col + split / 2, dy: r * CODE_ROW, sizePt },
    typical: { dx: shape.lone ? 0 : col + split / 2, dy: r * CODE_ROW, sizePt },
    halfLineDx: nameOnly || shape.lone ? null : split,
  };
}

/**
 * The bubble as SVG for the desk, in a viewBox of layout px where the tag's
 * type is 10 px (the unit `.device-label` scales). Colors come from
 * `currentColor` and the paper token, so a pick turns it blue like a plain tag.
 * Each word is held to its printed length (`textLength`), so the desk shows
 * the narrow face the PDF prints whatever fonts the browser has.
 */
export function bubbleSvg(text: BubbleText, diameterIn: number, sizePt: number): { svg: string; px: number } {
  const unit = 10 / (sizePt / 72);
  const r2 = (value: number): number => Math.round(value * 100) / 100;
  const px = r2(diameterIn * unit);
  const layout = bubbleLayout(diameterIn, text.sizePt ?? sizePt, Boolean(text.nameOnly), text);
  const c = px / 2;
  const r = c - (BUBBLE_STROKE_IN * unit) / 2;
  const word = (value: string, at: BubbleLayout["name"], cls: string, press = 1): string => {
    if (!value) return "";
    const size = r2((at.sizePt / sizePt) * 10);
    const x = r2(c + at.dx * unit);
    const y = r2(c + at.dy * unit + size * 0.36);
    const length = r2(bubbleWordWidthIn(value, at.sizePt) * press * unit);
    // Fill only on screen: a stroke laid over the fill doubles each letter's
    // edge wherever the browser hints or smooths the fill and not the stroke
    // (Isaiah, Nov 3: "shadow or double text" at every zoom). The PDF keeps
    // its BUBBLE_WORD_STROKE_PT, where both are the same outline.
    return `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="middle" textLength="${length}" lengthAdjust="spacingAndGlyphs">${escapeXml(value)}</text>`;
  };
  const w = r2(BUBBLE_STROKE_IN * unit);
  // The half line runs from the cross line down to the ring, wherever it stands.
  const hx = layout.halfLineDx === null ? null : layout.halfLineDx * unit;
  const halfLine = hx === null ? "" : `M${r2(c + hx)} ${c}V${r2(c + Math.sqrt(Math.max(0, r * r - hx * hx)))}`;
  const svg =
    `<svg class="tag-bubble" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" style="--ring-w:${w}px" aria-hidden="true">` +
    `<circle cx="${c}" cy="${c}" r="${r2(r)}" stroke-width="${w}"/>` +
    (text.nameOnly ? "" : `<path d="M${c - r} ${c}H${c + r}${halfLine}" stroke-width="${w}"/>`) +
    word(text.name, layout.name, "tb-name", text.squeeze?.name) +
    word(text.cable, layout.cable, "tb-cable", text.squeeze?.cable) +
    word(text.typical, layout.typical, "tb-typical", text.squeeze?.typical) +
    `</svg>`;
  return { svg, px };
}

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
