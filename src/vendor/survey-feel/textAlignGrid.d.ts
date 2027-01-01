// Plot's types for the parts of Survey's textAlignGrid.js that Plot uses (copied byte for byte; see README.md).
type Side = "left" | "center" | "right";
type Row = "top" | "middle" | "bottom";
export declare const TEXT_ALIGN_NO_ROOM_HINT: string;
/** "Top left", "Middle center", "Bottom right". */
export declare function textAlignLabel(textAlign: Side, verticalAlign: Row): string;
/** "Text alignment, top left", or "..., mixed". */
export declare function textAlignButtonLabel(textAlign: Side | null, verticalAlign: Row | null, mixed?: boolean): string;
export declare const TEXT_ALIGN_CELLS: readonly { readonly textAlign: Side; readonly verticalAlign: Row; readonly label: string }[];
export declare function textAlignCellIndex(textAlign: Side | null, verticalAlign: Row | null): number;
export declare function textAlignRowIsLive(row: Row, facts: { readonly verticalAlign: Row | null; readonly canMoveUpDown?: boolean }): boolean;
/** The spot a key moves to, or null for a key that is not the card's. */
export declare function textAlignKeyMove(key: string, index: number, isLive?: (row: Row) => boolean): number | null;
export declare function hasTextAlignRoom(box: { readonly outerHeight: number; readonly textHeight: number; readonly pad?: number }): boolean;
export declare const TEXT_ALIGN_GLYPH_SIZE: number;
export declare const TEXT_ALIGN_GLYPH_STOPS: readonly number[];
