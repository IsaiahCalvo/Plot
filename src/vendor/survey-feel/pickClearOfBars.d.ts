// Plot's types for Survey's pickClearOfBars.js (copied byte for byte; see README.md).
export type ClearBox = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number };

export declare const PICK_CLEAR_GAP: number;
export declare const PICK_CLEAR_WAIT_MS: number;
export declare function scrollToClear(box: ClearBox | null, area: ClearBox | null, gap?: number): { left: number; top: number };
export declare function boxRound(rects: readonly (ClearBox | null | undefined)[]): ClearBox | null;
