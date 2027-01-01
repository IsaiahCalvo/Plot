// Plot's types for the parts of Survey's elasticEdges.js that Plot uses
// (copied byte for byte; see README.md).
export declare const ELASTIC_RUBBER_COEFFICIENT: number;
export declare const ELASTIC_ZOOM_OVER_MAX: number;
export declare const ELASTIC_ZOOM_UNDER_MIN: number;
export declare const ELASTIC_ZOOM_EASE_MS: number;

type RubberOptions = { coefficient?: number; overMax?: number; underMin?: number };

export declare function rubberScale(requestedScale: number, minScale: number, maxScale: number, options?: RubberOptions): number;
export declare function inverseRubberScale(shownScale: number, minScale: number, maxScale: number, options?: RubberOptions): number;
export declare function easeInOutSine(u: number): number;
export declare function prefersReducedMotion(): boolean;
