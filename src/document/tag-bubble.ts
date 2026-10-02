import type { CableType } from "./cable-types.ts";
import { cableSpecText, TBD_TEXT, typicalSlotText, type TypicalSlot } from "./device-links.ts";
import type { Device } from "./device.ts";
import { tagWidthIn } from "./print-tag-font.ts";
import type { TagStyle } from "./typical-actions.ts";
import { typicalHasForm } from "./typical-drawing.ts";
import { findTypical, type Typical } from "./typicals.ts";

/**
 * The split bubble (Schneider's "Device Labeling"): a circle cut across the
 * middle, its lower half cut again. Name on top, cable bottom-left, typical
 * bottom-right. Every bubble on a Sheet is one size, the size the longest
 * words need. The desk and the issued PDF read the same numbers from here.
 */

export type BubbleText = { readonly name: string; readonly cable: string; readonly typical: string };

export type BubbleHost = {
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly cableTypes?: readonly CableType[];
  readonly tagStyle?: TagStyle;
};

/** The lower halves' type, a step smaller than the name. */
export const BUBBLE_LOWER_RATIO = 0.85;
/** Where each word's center sits, as a share of the radius from the circle's center. */
export const BUBBLE_ROW = 0.44;
export const BUBBLE_COL = 0.44;
/** The bubble's line weight on paper, in inches (about 0.6 pt). */
export const BUBBLE_STROKE_IN = 0.008;

export function bubbleTextOf(host: BubbleHost, device: Device): BubbleText {
  return {
    name: device.name,
    cable: cableSpecText(device.cable, host.cableTypes ?? []),
    typical: bubbleTypicalText(device.typical, host.typicals ?? []),
  };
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

/**
 * The diameter every bubble on a Sheet shares, in paper inches, for tags of
 * `sizePt`: the name must fit the upper half's chord, each lower word its
 * quarter, and the circle never gets smaller than three lines of type.
 */
export function bubbleDiameterIn(texts: readonly BubbleText[], sizePt: number): number {
  const sizeIn = sizePt / 72;
  const lowerPt = sizePt * BUBBLE_LOWER_RATIO;
  let radius = sizeIn * 1.35;
  for (const text of texts) {
    // The name sits above the cross line, where the chord is narrower than the circle.
    radius = Math.max(radius, tagWidthIn(text.name, sizePt) / 1.45);
    radius = Math.max(radius, tagWidthIn(text.cable, lowerPt) / 0.8, tagWidthIn(text.typical, lowerPt) / 0.8);
  }
  return Math.round(radius * 2 * 1000) / 1000;
}

export type BubbleLayout = {
  readonly diameterIn: number;
  /** Word centers from the bubble's center, in inches, and each word's size. */
  readonly name: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly cable: { readonly dx: number; readonly dy: number; readonly sizePt: number };
  readonly typical: { readonly dx: number; readonly dy: number; readonly sizePt: number };
};

export function bubbleLayout(diameterIn: number, sizePt: number): BubbleLayout {
  const r = diameterIn / 2;
  const lowerPt = sizePt * BUBBLE_LOWER_RATIO;
  return {
    diameterIn,
    name: { dx: 0, dy: -r * BUBBLE_ROW, sizePt },
    cable: { dx: -r * BUBBLE_COL, dy: r * BUBBLE_ROW, sizePt: lowerPt },
    typical: { dx: r * BUBBLE_COL, dy: r * BUBBLE_ROW, sizePt: lowerPt },
  };
}

/**
 * The bubble as SVG for the desk, in a viewBox of layout px where the tag's
 * type is 10 px (the unit `.device-label` scales). Colors come from
 * `currentColor` and the paper token, so a pick turns it blue like a plain tag.
 */
export function bubbleSvg(text: BubbleText, diameterIn: number, sizePt: number): { svg: string; px: number } {
  const unit = 10 / (sizePt / 72);
  const px = Math.round(diameterIn * unit * 100) / 100;
  const layout = bubbleLayout(diameterIn, sizePt);
  const c = px / 2;
  const r = c - (BUBBLE_STROKE_IN * unit) / 2;
  const word = (value: string, at: BubbleLayout["name"], cls: string): string => {
    if (!value) return "";
    const size = Math.round((at.sizePt / sizePt) * 10 * 100) / 100;
    const x = Math.round((c + at.dx * unit) * 100) / 100;
    const y = Math.round((c + at.dy * unit + size * 0.36) * 100) / 100;
    return `<text class="${cls}" x="${x}" y="${y}" font-size="${size}" text-anchor="middle">${escapeXml(value)}</text>`;
  };
  const w = Math.round(BUBBLE_STROKE_IN * unit * 100) / 100;
  const svg =
    `<svg class="tag-bubble" viewBox="0 0 ${px} ${px}" width="${px}" height="${px}" aria-hidden="true">` +
    `<circle cx="${c}" cy="${c}" r="${Math.round(r * 100) / 100}" stroke-width="${w}"/>` +
    `<path d="M${c - r} ${c}H${c + r}M${c} ${c}V${c + r}" stroke-width="${w}"/>` +
    word(text.name, layout.name, "tb-name") +
    word(text.cable, layout.cable, "tb-cable") +
    word(text.typical, layout.typical, "tb-typical") +
    `</svg>`;
  return { svg, px };
}

function escapeXml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
