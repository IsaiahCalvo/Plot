// Plot's types for Survey's railFootFlip.js (copied byte for byte; see README.md).
export declare const RAIL_FOOT_FLIP_MS: number;
export declare const RAIL_FOOT_FLIP_EASE: string;
export declare function measureRailFlipBoxes(root: ParentNode | null | undefined): Map<string, DOMRect>;
export declare function railFootFlipFrames(from: DOMRect | undefined, to: DOMRect | undefined): Keyframe[] | null;
export declare function keepFlipStartOnScreen(frames: Keyframe[] | null, to: DOMRect | undefined, minLeft?: number): Keyframe[] | null;
