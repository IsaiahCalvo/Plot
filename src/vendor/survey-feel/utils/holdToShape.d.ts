// Plot's types for Survey's holdToShape.js (copied byte for byte; see README.md).
type XY = { x: number; y: number };

/** `angle`: a rect or ellipse turned about its middle, in degrees. */
export type StrokeFit =
  | { kind: "line" | "rect" | "ellipse"; start: XY; end: XY; angle?: number }
  | { kind: "arrow"; start: XY; end: XY; wings: [XY, XY]; angle?: undefined }
  | { kind: "triangle" | "polygon"; vertices: XY[]; angle?: undefined };

export declare const SMART_INK_HOLD_MS: number;
/** Calls `onRest` once the pen rests; it returns whether the stroke read as a shape. */
export declare function createHoldWatch(onRest: () => boolean): { move(x: number, y: number): void; stop(): void };
/** `scale`: screen px per unit of the points. */
export declare function fitStroke(points: readonly XY[], options?: { lineOnly?: boolean; scale?: number }): StrokeFit | null;
