// Plot's types for Survey's eraserLook.js (copied byte for byte; see README.md).
export declare const ERASER_TRAIL_EDGE: string;
export declare const ERASER_TRAIL_OPACITY: number;
export declare const ERASER_TRAIL_EDGE_PX: number;
/** The CSS cursor: the cross with an eraser beside it. */
export declare const ERASER_LOOK_CURSOR: string;
/** A smoothed SVG path through the drag's points. */
export declare function smoothTrailPath(points: readonly { x: number; y: number }[]): string;
/** The band's width and its white middle's, in page units. */
export declare function trailWidths(pageRadius: number, displayScale: number): { outer: number; inner: number };
