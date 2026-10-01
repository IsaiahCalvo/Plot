/**
 * A Schneider column lifted by construction (scripts/typical-gen/lift-scene.py):
 * every path and word of the PDF column in paper inches from its top-left,
 * in page paint order. Device rasters are left out and become `art` boxes the
 * generator fills with crisp vector art; revision clouds and deltas are left out.
 */

/** Path: SVG path data (M, L, C, Z) in inches, stroke width in points (0 = fill only), fill color or "". */
export type ScenePath = ["p", string, number, string, SceneExtra?];

/**
 * Word run at its PDF origin: x, y (baseline start, inches), text, size (pt),
 * face ("arial", "arial|b", "calibri|i", "verdana"...), rotation (deg, clockwise),
 * advance width measured on the PDF (inches).
 */
export type SceneText = ["t", number, number, string, number, string, number, number, SceneExtra?];

export interface SceneExtra {
  /** Stroke color when not black. */
  sc?: string;
  dash?: number[];
  /** Even-odd fill. */
  eo?: 1;
  /** Role: "title", "frame" (sheet border and dividers), "device:<part>" (vector device art), or a test tag. */
  tag?: string;
  /** The words come from the typical's data: [source, line]. See scene-typical.ts `bound`. */
  bind?: [string, number];
}

/** Where art box n is painted (Schneider's raster sat here in paint order). */
export type SceneArtRef = ["a", number];

export type SceneItem = ScenePath | SceneText | SceneArtRef;

/** Where a device's art goes: Schneider's outline box (ink bounds of his raster, or his vector device). */
export interface SceneArt {
  /** Part id in the TypicalSpec whose product art fills the box. */
  part: string;
  /** x, y, w, h, inches. */
  box: [number, number, number, number];
  /** Turn of the art from its stored pose (cameras hang from their base; recessed mounts stand flange down), degrees clockwise. */
  rot: number;
  /** Edge of the box the art keeps to when its proportions differ (the mounting face). */
  hug: "top" | "bottom" | "left" | "right" | "center";
  /** Schneider drew a raster here (always replaced) or vector line work (kept unless the device is swapped). */
  from: "raster" | "vector";
  /** The maker drawing to use for Schneider's own product when its stored pose is not his (a side view in place of a front view). */
  use?: string;
  tag?: string;
}

export interface Scene {
  id: string;
  source: string;
  /** Column width and height, inches. */
  size: [number, number];
  /** Title anchor (start of its first line, baseline), inches. */
  title: [number, number] | null;
  art: SceneArt[];
  items: SceneItem[];
}
