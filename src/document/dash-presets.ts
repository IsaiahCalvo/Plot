/**
 * The outline dash choices, in inches on paper (KAL-749). Solid, Dashed and Dash-dot are Plot's first three.
 * Hidden, Center, Phantom and Dotted are AutoCAD's acad.lin linetypes of those names, the same proportions
 * at 0.24 of their size so they sit beside Plot's Dashed (0.08 in): a Center line's long dash is
 * 0.3 in on paper. acad.lin:
 *   HIDDEN   .25, -.125
 *   CENTER   1.25, -.25, .25, -.25
 *   PHANTOM  1.25, -.25, .25, -.25, .25, -.25
 *   DOT      0, -.25
 * A 0 dash is a dot: the desk and the PDF both draw strokes with round caps, which turn it into a dot as wide
 * as the line. The pattern is stored as numbers on the stroke, so a lettered line (letter-line.ts) dashes each
 * of its runs the same way.
 *
 * Solid to Dash-dot are the ones Survey has, in its order (lineStyleOptions.js); Long dash is its 13 on, 6 off.
 */
export type DashPreset = { readonly key: string; readonly label: string; readonly dash: readonly number[] };

export const DASH_PRESETS: readonly DashPreset[] = [
  { key: "solid", label: "Solid", dash: [] },
  { key: "dash", label: "Dashed", dash: [0.08, 0.05] },
  { key: "dotted", label: "Dotted", dash: [0, 0.06] },
  { key: "longdash", label: "Long dash", dash: [13 / 72, 6 / 72] },
  { key: "dashdot", label: "Dash-dot", dash: [0.12, 0.04, 0.02, 0.04] },
  { key: "hidden", label: "Hidden", dash: [0.06, 0.03] },
  { key: "center", label: "Center", dash: [0.3, 0.06, 0.06, 0.06] },
  { key: "phantom", label: "Phantom", dash: [0.3, 0.06, 0.06, 0.06, 0.06, 0.06] },
];

/** A dash is kept at the size a 2 pt line takes, and grows with a thicker line when it is drawn, as in Survey (KAL-995): at one size, an 8 pt dashed line read as solid. */
const DASH_BASE_IN = 2 / 72;

export function drawnDash(stroke: { readonly dash: readonly number[]; readonly weightIn: number }): readonly number[] {
  const grow = stroke.weightIn / DASH_BASE_IN;
  return grow > 1.001 && stroke.dash.length > 0 ? stroke.dash.map((part) => part * grow) : stroke.dash;
}

/** The pattern to keep so a line this wide draws `dash`: a walk's dashes come already grown for their line. */
export function storedDash(dash: readonly number[], weightIn: number): readonly number[] {
  const grow = weightIn / DASH_BASE_IN;
  return grow > 1.001 ? dash.map((part) => part / grow) : dash;
}

/** The pattern a choice names, or null for a key Plot doesn't know. */
export function dashOfKey(key: string): readonly number[] | null {
  return DASH_PRESETS.find((preset) => preset.key === key.toLowerCase())?.dash ?? null;
}

/**
 * The choice a stored pattern reads as. An exact preset first; a pattern from elsewhere (a lifted page, an old
 * file) reads as the nearest kind by its shape: dots, then three or more dashes, then two, then one.
 */
export function dashKeyOf(dash: readonly number[]): string {
  if (dash.length === 0) return "solid";
  const exact = DASH_PRESETS.find((preset) => preset.dash.length === dash.length && preset.dash.every((v, i) => Math.abs(v - dash[i]!) < 1e-6));
  if (exact) return exact.key;
  if (dash.length === 2 && dash[0] === 0) return "dotted";
  if (dash.length >= 6) return "phantom";
  return dash.length >= 4 ? "dashdot" : "dash";
}
