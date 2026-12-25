/**
 * Paint what is being drawn, and the prompt over the tools, as they stand now. The desk hands this in each
 * time it binds. Finishing by key (Enter on a Polygon) ends the draw outside the desk's own press handling:
 * its ticks and "Set the next point" stayed on screen until the mouse moved.
 */
export const draftPaint: { now: (() => void) | null } = { now: null };
