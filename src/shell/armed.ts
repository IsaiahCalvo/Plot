/**
 * Small questions the light modules ask of the heavy ones, without importing
 * them (the grid and the Stencil pull pdf.js in, which the unit tests cannot
 * load). Each owner fills in its own answer when it loads.
 */
export const armed = {
  /** A Stencil tile or a library symbol rides the pointer (place-bar.ts). */
  placing: (): boolean => false,
  /** A closet tag rides the pointer (closet-insert.ts). */
  closetTag: (): boolean => false,
  /** Gives the open table's grid the keys; false while no grid is up (schedule-grid.ts). */
  focusGrid: (): boolean => false,
};
