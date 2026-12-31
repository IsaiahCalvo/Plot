// Plot's types for Survey's motion.js (copied byte for byte; see README.md).
export declare const MOTION_MS: Readonly<Record<string, number>>;
export declare function prefersReducedMotion(win?: Window): boolean;
export declare function isWebKit(): boolean;
/** Safari starts a glide's clock before its first picture is up: this holds it there until it is. */
export declare function fromFirstFrame(animation: Animation): Animation;
