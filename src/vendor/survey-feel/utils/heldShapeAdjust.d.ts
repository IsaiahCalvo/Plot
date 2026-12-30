// Plot's types for Survey's heldShapeAdjust.js (copied byte for byte; see README.md).
import type { StrokeFit } from "./holdToShape.js";

type XY = { x: number; y: number };
export declare function adjustHeldShape(fit: StrokeFit, grab: XY, point: XY): StrokeFit;
export declare function turnHeldShapeOutline(points: XY[], fit: StrokeFit): XY[];
