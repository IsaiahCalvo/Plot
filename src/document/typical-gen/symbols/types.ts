/** A path segment in paper inches: move, line, cubic curve, close. */
export type PathSeg = ["M", number, number] | ["L", number, number] | ["C", number, number, number, number, number, number] | ["Z"];

/** One piece of a symbol asset, relative to the symbol's origin, paper inches. */
/** Vector only: typicals never carry raster pictures (a test checks the SVG). */
export type SymbolPrim = { t: "path"; segs: PathSeg[]; /** stroke width in points, 0 = no stroke */ w: number; fill?: string; dash?: number[]; /** stroke colour when not black (a pale line traced from a gray raster) */ stroke?: string };

/**
 * A symbol lifted from Schneider's vector PDF: the exact paths, an origin at
 * (0, 0), and named anchor points (wire ends, text spots) in paper inches.
 */
export interface SymbolAsset {
  source: string;
  anchors: Record<string, [number, number]>;
  prims: SymbolPrim[];
}
