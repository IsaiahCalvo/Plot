// Plot's types for the parts of Survey's thinLines.js that Plot uses (copied byte for byte; see README.md).
export declare const THIN_LINE_LEVELS: readonly { readonly id: string; readonly label: string }[];
export declare function loadThinLines(): string;
export declare function applyThinLines(level: string): void;
export declare function ensureThinLinesFilters(doc?: Document, ratio?: number): unknown;
export declare function setThinLines(level: string): string;
