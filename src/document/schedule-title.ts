import { canvasPt, CONTENT_LEFT_PT, PAGE_DRAWING_SCALE, sheetIn, titleBaselineIn, TYPE } from "./paper-tokens.ts";

/**
 * One title for every schedule table in the set (UI audit 2). Schneider sets
 * every schedule's title the same way, bold over the table's left edge (guide
 * `README.md`, `tokens.json` pages.schedules.common.titleAt), on G01, H01, the
 * I, K and N schedules and the Drawing List alike. Plot's schedules printed
 * theirs at five sizes (8.5 to 12 pt on Arch D); now they share one size and
 * one baseline, so facing pages read alike.
 *
 * - SCHEDULE_TITLE_PT: one point over the largest schedule body (10 pt, set
 *   schedules up to 13 columns), so it reads as a title over every table.
 * - SCHEDULE_TITLE_BASELINE_IN: the title's baseline under the drawing area's
 *   top, in Viewport inches; the table starts SCHEDULE_TABLE_TOP_IN down.
 */
/** 2026-10-04, 11x17 sizes: Schneider's schedule title, bold at the body size, 8.24 pt on 11x17, 6 pt under the frame's top; the table 18 pt under it. Canvas points and sheet inches (`paper-tokens.ts`). */
export const SCHEDULE_TITLE_PT = canvasPt(TYPE.tableGH);
export const SCHEDULE_TITLE_BASELINE_IN = titleBaselineIn(TYPE.tableGH);
export const SCHEDULE_TABLE_TOP_IN = sheetIn(18);

/** The same title for a drawing laid out in 11x17 inches and points (`PAGE_DRAWING_SCALE`): the panel tables, the Enclosure Schedule. */
export const SCHEDULE_TITLE_PT11 = TYPE.tableGH;
export const SCHEDULE_TITLE_BASELINE_IN11 = SCHEDULE_TITLE_BASELINE_IN / PAGE_DRAWING_SCALE;
export const SCHEDULE_TABLE_TOP_IN11 = SCHEDULE_TABLE_TOP_IN / PAGE_DRAWING_SCALE;
/** The one left edge every schedule page's tables and titles start on (`CONTENT_LEFT_PT`, UI audit 4), in a page drawing's 11x17 inches. */
export const SCHEDULE_LEFT_IN11 = sheetIn(CONTENT_LEFT_PT) / PAGE_DRAWING_SCALE;
