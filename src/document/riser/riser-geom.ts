/**
 * Schneider's riser, measured. SE-011 SEC-C01 (Rock Center Hotel) is drawn
 * on ANSI B; its drawing area runs 1068 pt across and 756 pt down from the
 * frame's top left (54, 18). Every size here is in those points ("u"), and
 * `unitsFor` scales them to the Sheet's Viewport, so the riser reads the same
 * on Arch D as Schneider's does on its own paper: 5 pt Arial becomes about
 * 11 pt, a 0.25 pt line about 0.55 pt.
 */

export const SCHNEIDER_W = 1068;
export const SCHNEIDER_H = 756;

/** Sizes in u, from SE-011 C01 (and checked on Columbia, Galaxy and 550 Madison). */
export const U = {
  textPt: 5.04,
  supPt: 3.24,
  linePitch: 6,
  lineW: 0.25,
  boxW: 0.24,
  closetW: 0.72,
  closetDash: [10.8, 6.48] as const,
  tickRx: 1.7,
  tickRy: 3.4,
  /** A junction dot's radius, where a closet's feed joins a trunk running on up and down. */
  dotR: 1.4,
  bend: 7.7,
  /** Floor lines run 18 u in from each side; the floor's name sits 5 u above its line, flush right. */
  floorInset: 18,
  floorText: 5,
  /** One column (a closet and its groups), as C01 draws the MDF's: 700 u wide. */
  col: {
    span: 700,
    labelRight: 127,
    slash: 5.4,
    tickLeft: 175.2,
    trunkLeft: 186.4,
    trunkStep: 12,
    boxX: 234,
    boxW: 198,
    trunkRight: 500.9,
    tickRight: 513,
    labelLeft: 559,
  },
  /** A group: two lines of 5 pt, the branch 1 u above the first baseline. */
  rowGap: 8,
  rowMaxPitch: 22,
  rowFoot: 16,
  rowHead: 30,
  /** The code label's hook off the tick: up 3.4 u and over 2.2 u. */
  hookUp: 3.4,
  hookOver: 2.2,
  codeGap: 6.7,
  /** A closet box: its top 17 u under the band's top (C01's MDF and Tele Rooms alike), its name 8.9 u under it. */
  closetTop: 17,
  closetFoot: 14.4,
  closetMinH: 61,
  closetLabel: 8.9,
  closetPad: 10,
  stackX: 55.4,
  stackTop: 13.7,
  stackTopHead: 36.2,
  stackGap: 13.7,
  itemW: 25.2,
  itemH: 17.8,
  headX: 144,
  headTop: 8.8,
  headPitch: 29.4,
  headH: 18.2,
  headBend: 111.6,
  headTick: 127.4,
  feedTick: 29.5,
  /** A band never gets shorter than this, close to Schneider's 126 pt (tokens.json pages.riser.floorBand) with room for the head: a Sheet holds six floors, as C01 does. */
  bandMin: 118,
  /** Continuation notes over a trunk's end: three lines, from 2.6 u under the frame. */
  noteTop: 2.6,
} as const;

export type Units = {
  /** Inches per u. */
  readonly k: number;
  readonly w: number;
  readonly h: number;
  /** Sheet-space inches for u. */
  readonly x: (u: number) => number;
  readonly pt: (u: number) => number;
};

/**
 * `zoom` draws every u that much bigger: a riser of one closet and a few groups is drawn larger
 * (riser-pages.ts `fitZoom`), so it fills more of its Sheet and reads from farther off.
 */
export function unitsFor(w: number, h: number, zoom = 1): Units {
  const k = Math.min(w / SCHNEIDER_W, h / SCHNEIDER_H) * zoom;
  return { k, w, h, x: (u: number) => u * k, pt: (u: number) => u * k * 72 };
}

/** A backbone's lane runs this far right of its closet's box (u). */
export const BACKBONE_LANE_GAP = 12;
