import type { CableType } from "./cable-types.ts";
import { cableSpecText, TBD_TEXT, typicalSlotText, type TypicalSlot } from "./device-links.ts";
import { deviceField, type Device } from "./device.ts";
import { isFuture, isRemoved, isWork } from "./device-status.ts";
import { bubbleWordWidthIn } from "./print-tag-font.ts";
import type { TagStyle } from "./typical-actions.ts";
import { typicalHasForm } from "./typical-drawing.ts";
import { findTypical, type Typical } from "./typicals.ts";
import { isDoorPartHost, readerDoorOf } from "./door-parts.ts";
import { isHeadEnd } from "./closet-homes.ts";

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
  // An Existing or Remove Device gets no cable and no Typical from EDC: its halves print "--" (bughunt 25).
  // A later phase's Device keeps its whole tag: it is planned work, only not in this contract.
  // An Existing paging Device the new system ties into says which zone it rides and its tap ("SPK-1-01 | ZN7 | 1W"),
  // so the plan shows the zoning it keeps; the "--" halves told nothing on 447 Watchung speakers (S29-1).
  if (!isWork(device) && !isFuture(device)) {
    const zone = isRemoved(device) ? "" : zoneBubbleText(device);
    if (zone) return { name: device.name, cable: zone, typical: tapBubbleText(device) };
    return { name: device.name, cable: "", typical: "", ...(isRemoved(device) ? { nameOnly: true as const } : {}) };
  }
  return {
    name: device.name,
    cable: compactCableText(cableSpecText(device.cable, host.cableTypes ?? []), host.cableTypes ?? []),
    typical: bubbleTypicalText(device.typical, host.typicals ?? []),
  };
}

/**
 * A paging Device's zone in a bubble half: "ZN7" for "7 Pink", the Zone Schedule's ZN and its number; words
 * with no number print as typed. An amplifier's several zones ("1, 2") print "ZN1,2". Empty: no zone.
 */
export function zoneBubbleText(device: Device): string {
  const zone = deviceField(device, "zone").trim();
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
  return { name: text.name, cable: text.cable || EMPTY_HALF_TEXT, typical: text.typical || EMPTY_HALF_TEXT };
}

/**
 * Whether a Device prints a tag on a plan. Schneider tags each door once, at
 * its reader ("D-4-06 | L | A1"); the door's contact, REX and lock print as
 * bare symbols, since the reader's Typical draws them and its cable reaches
 * them. Head-end gear (an ACP, a switch, an NVR) prints as its boxed symbol
 * with no bubble; the riser and the closet's wall layout name it (SE-011
 * SEC-B06, SEC-B11). Plot used to print "See CR-1-03" and "See G02" in a
 * bubble for these, which no Schneider set does (Isaiah, 2026-11-03).
 * A part or panel with a cable or a Typical of its own keeps its bubble.
 * `bubbles` is bubblesOn(host), passed in when a caller asks for many Devices.
 */
export function tagsOnPlan(host: BubbleHost, device: Device, bubbles: boolean = bubblesOn(host)): boolean {
  const text = bubbleTextOf(host, device);
  if (text.cable || text.typical) return true;
  if (isDoorPartHost(host) && readerDoorOf(host, device)) return false;
  if (!isWork(device)) return true;
  if (bubbles && "stencil" in host && isHeadEnd(host as Parameters<typeof isHeadEnd>[0], device)) return false;
  return true;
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

/**
 * Whether every word fits its part of a bubble of radius `r` inches, all at
 * `sizePt`. `clear` keeps the words off the ring's line, for a long tag set smaller.
 */
export function bubbleWordsFit(text: BubbleText, r: number, sizePt: number, clear = false): boolean {
  const extra = clear ? RING_CLEAR_IN : 0;
  const air = airIn(sizePt) + extra;
  const inner = r - air;
  const half = ((sizePt / 72) * CAP) / 2;
  // The name above the cross line: clear of it, its top corners inside the ring.
  if (r * NAME_ROW - half < lineAirIn(sizePt) || r * CODE_ROW - half < lineAirIn(sizePt)) return false;
  const top = r * NAME_ROW + half;
  const nameHalf = bubbleWordWidthIn(text.name, sizePt) / 2;
  if (top >= inner || nameHalf * nameHalf + top * top > inner * inner) return false;
  // Each code in its quarter: clear of the half line and inside the ring.
  const room = codeReachIn(r, sizePt, extra) - lineAirIn(sizePt);
  return bubbleWordWidthIn(text.cable, sizePt) <= room && bubbleWordWidthIn(text.typical, sizePt) <= room;
}

/**
 * The diameter every bubble on a Sheet shares, in paper inches, for words of
 * `sizePt`: the smallest circle, never under BUBBLE_MIN_DIAMETER_RATIO times
 * the type, where the name fits above the cross line and each code its quarter.
 */
export function bubbleDiameterIn(texts: readonly BubbleText[], sizePt: number): number {
  const least = (sizePt / 72) * (BUBBLE_MIN_DIAMETER_RATIO / 2);
  // A list of three codes never sets the Sheet's size: it prints counted (bubbleWordsIn).
  const sized = texts.map((text) => ({ ...text, cable: countedCodes(text.cable), typical: countedCodes(text.typical) }));
  const radiusFor = (text: BubbleText, pt: number, from: number, clear = false): number => {
    let radius = from;
    while (!bubbleWordsFit(text, radius, pt, clear)) radius += 0.0025;
    return radius;
  };
  // The size most of the Sheet's tags need: one long tag (LENS-1-01, ST-E-1-01)
  // no longer grows every bubble, so short tags keep Schneider's quarter.
  const needs = sized.map((text) => radiusFor(text, sizePt, least)).sort((a, b) => a - b);
  let radius = needs.length > 0 ? needs[Math.floor(needs.length / 2)]! : least;
  // A longer tag prints its words smaller (bubbleWordsIn); only a tag too long even at the floor grows the bubble.
  // Words set smaller keep off the ring's line (RING_CLEAR_IN); a tag already at the Sheet's type does not shrink.
  const floor = longTagFloorPt(sizePt);
  for (const text of sized) {
    if (bubbleWordsFit(text, radius, sizePt)) continue;
    radius = radiusFor(text, floor, radius, floor < sizePt);
  }
  return Math.round(radius * 2 * 1000) / 1000;
}

/** How small a long tag's words may go: three quarters of the Sheet's type, never under the 3/32 in (6.75 pt) floor. */
export function longTagFloorPt(sizePt: number): number {
  return Math.min(sizePt, Math.max(sizePt * 0.75, 6.75));
}

/** Codes in one half past two keep their first and count the rest: "A1,U1,U3" prints "A1+2". */
function countedCodes(list: string): string {
  const codes = list.split(",").filter(Boolean);
  return codes.length > 2 ? `${codes[0]}+${codes.length - 1}` : list;
}

/**
 * How much larger than the Sheet's ring a long tag's own bubble may grow
 * before its words shrink (UI audit 22).
 */
export const LONG_TAG_GROW = 1.3;

/**
 * The diameter one bubble draws: the Sheet's, or for a tag whose words do not
 * fit it (even counted, "A1+2"), a ring of its own just large enough to keep
 * the Sheet's type, up to LONG_TAG_GROW times the Sheet's. Schneider keeps
 * every tag at 6.29 pt; past the cap the words shrink (bubbleWordsIn).
 */
export function bubbleOwnDiameterIn(text: BubbleText, diameterIn: number, sizePt: number): number {
  const r = diameterIn / 2;
  const counted = { ...text, cable: countedCodes(text.cable), typical: countedCodes(text.typical) };
  if (bubbleWordsFit(text, r, sizePt) || bubbleWordsFit(counted, r, sizePt)) return diameterIn;
  const most = r * LONG_TAG_GROW;
  let radius = r;
  while (radius < most && !bubbleWordsFit(counted, radius, sizePt)) radius += 0.0025;
  return Math.round(Math.min(radius, most) * 2 * 1000) / 1000;
}

/**
 * The words one bubble prints at the Sheet's shared size. Schneider's bubbles
 * are one size with the words filling them; one head end's "A1,U1,U3" grew
 * every bubble on a plan by two thirds (Schneider fidelity audit). A code list
 * that does not fit prints counted ("A1+2"); the schedules keep every code.
 */
export function bubbleWordsIn(text: BubbleText, diameterIn: number, sizePt: number): BubbleText {
  const r = diameterIn / 2;
  if (bubbleWordsFit(text, r, sizePt)) return text;
  const counted = { ...text, cable: countedCodes(text.cable), typical: countedCodes(text.typical) };
  if (bubbleWordsFit(counted, r, sizePt)) return counted;
  // A tag longer than most on the Sheet: its three words one size smaller, as large as fit.
  const floor = longTagFloorPt(sizePt);
  for (let pt = sizePt - 0.25; pt > floor; pt -= 0.25) {
    if (bubbleWordsFit(counted, r, pt, true)) return { ...counted, sizePt: pt };
  }
  return { ...counted, sizePt: floor };
}

export type BubbleLayout = {
  readonly diameterIn: number;
  /** Word centers from the bubble's center, in inches, and each word's size. */
  readonly name: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly cable: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly typical: { readonly dx: number; readonly dy: number; readonly sizePt: number };
};

/** All three words one size, as Schneider sets them; each code centered in its quarter's room. */
export function bubbleLayout(diameterIn: number, sizePt: number, nameOnly = false): BubbleLayout {
  const r = diameterIn / 2;
  const col = (lineAirIn(sizePt) + codeReachIn(r, sizePt)) / 2;
  return {
    diameterIn,
    name: { dx: 0, dy: nameOnly ? 0 : -r * NAME_ROW, sizePt },
    cable: { dx: -col, dy: r * CODE_ROW, sizePt },
    typical: { dx: col, dy: r * CODE_ROW, sizePt },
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
  const layout = bubbleLayout(diameterIn, text.sizePt ?? sizePt, Boolean(text.nameOnly));
  const c = px / 2;
  const r = c - (BUBBLE_STROKE_IN * unit) / 2;
  const word = (value: string, at: BubbleLayout["name"], cls: string): string => {
    if (!value) return "";
    const size = r2((at.sizePt / sizePt) * 10);
    const x = r2(c + at.dx * unit);
    const y = r2(c + at.dy * unit + size * 0.36);
    const length = r2(bubbleWordWidthIn(value, at.sizePt) * unit);
    // Fill only on screen: a stroke laid over the fill doubles each letter's
    // edge wherever the browser hints or smooths the fill and not the stroke
    // (Isaiah, Nov 3: "shadow or double text" at every zoom). The PDF keeps
    // its BUBBLE_WORD_STROKE_PT, where both are the same outline.
    return `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="middle" textLength="${length}" lengthAdjust="spacingAndGlyphs">${escapeXml(value)}</text>`;
  };
  const w = r2(BUBBLE_STROKE_IN * unit);
  const svg =
    `<svg class="tag-bubble" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" style="--ring-w:${w}px" aria-hidden="true">` +
    `<circle cx="${c}" cy="${c}" r="${r2(r)}" stroke-width="${w}"/>` +
    (text.nameOnly ? "" : `<path d="M${c - r} ${c}H${c + r}M${c} ${c}V${c + r}" stroke-width="${w}"/>`) +
    word(text.name, layout.name, "tb-name") +
    word(text.cable, layout.cable, "tb-cable") +
    word(text.typical, layout.typical, "tb-typical") +
    `</svg>`;
  return { svg, px };
}

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
