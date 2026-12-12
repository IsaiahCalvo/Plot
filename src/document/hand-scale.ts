import { CANVAS_TO_11X17 } from "./paper-tokens.ts";

/**
 * The scales of a layout he draws himself (BUILD-PLAN slice 18), in inches
 * to the foot on 11 x 17, the paper Plot's scale words are true on. The
 * canvas is Arch D, 24/11 larger, as every Plot page is laid out.
 */
export const HAND_SCALES = ["1/2", "3/4", "1", "1-1/2", "3"] as const;
export type HandScale = (typeof HAND_SCALES)[number];
const PER_FOOT: Record<HandScale, number> = { "1/2": 0.5, "3/4": 0.75, "1": 1, "1-1/2": 1.5, "3": 3 };

/** Canvas inches per real inch. */
export const scaleOf = (scale: HandScale): number => PER_FOOT[scale] / 12 / CANVAS_TO_11X17;

/** The scale as the rest of Plot writes it: 1 1/2" = 1'-0", not 1-1/2" (UI audit 8). */
export const handScaleWords = (scale: HandScale): string => `${scale.replace("-", " ")}" = 1'-0"`;
