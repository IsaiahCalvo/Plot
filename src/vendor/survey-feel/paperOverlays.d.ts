// Plot's types for the parts of Survey's paperOverlays.js that Plot uses (copied byte for byte; see README.md).
export declare const PAPER_NONE: string;
export type PaperKind = { readonly id: string; readonly label: string };
export declare const PAPER_OVERLAY_GROUPS: readonly { readonly id: string; readonly label: string; readonly kinds: readonly PaperKind[] }[];
/** The CSS custom properties that draw a paper. */
export declare function paperOverlayVars(id: string): Record<string, string>;
export declare function getPaperOverlay(): string;
export declare function setPaperOverlay(id: string): string;
