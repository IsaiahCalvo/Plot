// Plot's types for the parts of Survey's annotationSize.js that Plot uses (copied byte for byte; see README.md).
/** The size at a place on the slider, 0 to 1: halves under 10 with `decimals` 1, whole numbers with 0. */
export declare function sizeSliderValueAt(fraction: number, min?: number, max?: number, decimals?: number): number;
/** Where a size sits on the slider, 0 to 1, or null for no value. */
export declare function sizeSliderFractionOf(value: unknown, min?: number, max?: number): number | null;
/** The round numbers inside the slider's range, each with its place, at even gaps. */
export declare function sizeSliderMarks(min?: number, max?: number): { value: number; fraction: number }[];
