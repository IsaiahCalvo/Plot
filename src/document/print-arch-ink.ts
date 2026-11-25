/**
 * The architecture's ink on the issued PDF. Schneider's floor-plan sets (4 of
 * 4) print every line of the building gray and thin, so the Devices, bubbles
 * and notes are the only black on the sheet. Plot does the same with what he
 * draws himself: walls, doors, windows, swings, room outlines, room tags and
 * door numbers. Annotation (arrows, callouts, text, dimensions, clouds) stays
 * in its own ink.
 */

/** Line gray: Schneider's #BABABA. */
export const ARCH_LINE_INK = "#bababa";
/** A Solid wall's faces: a step darker than its #BABABA poche, so the wall keeps an edge as the desk draws it. */
export const ARCH_SOLID_EDGE_INK = "#8c8c8c";
/** Paper inches: 0.5 pt on Arch D (Schneider's 0.24 pt on 11x17, times 2.12). */
export const ARCH_LINE_IN = 0.5 / 72;
/** A door's swing, a window's panes: a little lighter than the wall's face. */
export const ARCH_LIGHT_LINE_IN = 0.35 / 72;
/** Words gray: Schneider's #999, a step darker than the lines so the small type still reads. */
export const ARCH_TEXT_INK = "#999999";
/**
 * Room name and number, regular: 10 pt on Arch D, so it still reads at the 4.5 pt the issue check asks of a drawing
 * field on an 11x17 set (set-check.ts MIN_TEXT_PT; LANL CSM200 212.1D). Schneider's 7 to 8 pt failed that check once
 * a set went out half size: every `paging room` name printed at 3.67 pt (blind test set 3 job 04, bug 1).
 */
export const ARCH_ROOM_PT = 10;
/** The square feet under a room's name, a step smaller. */
export const ARCH_AREA_PT = 7;
