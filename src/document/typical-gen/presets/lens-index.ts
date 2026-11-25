import type { TypicalSpec } from "../types.ts";
import { LENS_X1, LENS_X2, LENS_X3, LENS_X4 } from "./lens-buttons.ts";
import { LENS_X5, LENS_X6, LENS_X13, LENS_X14 } from "./lens-strobes.ts";
import { LENS_X7, LENS_X8, LENS_X9, LENS_X15 } from "./lens-head.ts";
import { LENS_X10, LENS_X11, LENS_X12 } from "./lens-2.ts";

/**
 * EDC's LENS lockdown typicals, family X (2026-10-02): the twelve wiring
 * typicals of docs/reference/lens-design.md 7, T1 to T12 in order. No
 * Schneider set uses X, so an X tag reads as LENS only.
 *
 * X1 IP lockdown button · X2 wired Stopper on an IP-1522LR · X3 2-button box ·
 * X4 4-button box · X5 strobe on a head-end relay · X6 strobe on the expansion ·
 * X7 backup dialer · X8 ATS signboard integrator · X9 power supervision ·
 * X10 Stopper on LENS-2 · X11 strobe on LENS-2 · X12 PA tie-in (DNA-510) ·
 * X13 exterior strobe on a head-end relay · X14 interior strobe on the expansion (Rutgers Prep gap 8) ·
 * X15 one more ATS signboard on the system's integrator (blind test set 4, job 04).
 */
export const LENS_TYPICALS: readonly TypicalSpec[] = [LENS_X1, LENS_X2, LENS_X3, LENS_X4, LENS_X5, LENS_X6, LENS_X7, LENS_X8, LENS_X9, LENS_X10, LENS_X11, LENS_X12, LENS_X13, LENS_X14, LENS_X15];

export { LENS_X1, LENS_X2, LENS_X3, LENS_X4, LENS_X5, LENS_X6, LENS_X7, LENS_X8, LENS_X9, LENS_X10, LENS_X11, LENS_X12, LENS_X13, LENS_X14, LENS_X15 };
