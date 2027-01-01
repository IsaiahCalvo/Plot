/**
 * How a Device's status prints its symbol (device-status.ts): screened (the
 * CAD halftone look for existing work, in gray so this contract's colored
 * symbols stand apart) and dashed (demolition, an old spot).
 */
export type FigureLook = { readonly screen?: boolean; readonly dashed?: boolean };
