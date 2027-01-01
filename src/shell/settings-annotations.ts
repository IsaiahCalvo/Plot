import { DEFAULT_SNAP_KINDS_OFF } from "../document/snap-curves.ts";
import { PLAN_SNAP_KIND } from "../document/snap.ts";
import { SHIFT_STEP_CHOICES, SHIFT_STEP_DEG } from "../document/geom.ts";
import { minimapOn, toggleMinimap } from "../sheet/minimap.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { setSnap } from "./contracts.ts";
import { keyInWords, platformKeys, SHIFT_TEXT } from "./keymap.ts";
import { button, choiceRow, group, row, switchRow } from "./settings-rows.ts";

/**
 * Settings > Annotations (KAL-1001 E8, E17, E18, E20): Survey's rows and words first (Snapping, Snap to the
 * drawing, Shift snap angle, Units), then the ones only Plot has. Each is the same setting the Snap menu and
 * the tools read (tool-settings.ts), so a change here shows there and the other way round.
 *
 * Survey's "Fit text boxes to their text" is left out: a Plot text box always fits its text and has no size of
 * its own to keep (document/draw.ts fitTextGeom).
 */

function planSnapOn(): boolean {
  return !(toolSettings().snapKindsOff ?? DEFAULT_SNAP_KINDS_OFF).includes(PLAN_SNAP_KIND);
}

export function annotationsHtml(): string {
  const settings = toolSettings();
  return (
    group(
      "Drawing",
      [
        switchRow("snapping", "Snapping", settings.snapOff !== true, `Lines up marks with nearby annotations, pulls line ends onto other ends, and stops turns at right angles. ${keyInWords("snap", 1)} also turns it on and off. ${platformKeys("Hold Alt while dragging to skip it once.")}`),
        switchRow("snap-drawing", "Snap to the drawing", planSnapOn(), "Pulls marks onto the lines and corners in the PDF itself."),
        choiceRow("snap-angle", `${SHIFT_TEXT} snap angle`, SHIFT_STEP_CHOICES.map((deg) => ({ value: String(deg), label: `${deg}°`, says: `${deg} degrees` })), String(settings.shiftStepDeg ?? SHIFT_STEP_DEG), "Hold Shift to keep lines, polygon sides and turns on these steps."),
        choiceRow("units", "Units", [{ value: "imperial", label: "Imperial" }, { value: "metric", label: "Metric" }], settings.units ?? "imperial", "Where Set scale starts: feet and 1/8\" = 1'-0\", or meters and 1:100. Scales you have set stay as they are."),
      ].join(""),
    ) +
    group(
      "Tools",
      [
        switchRow("minimap", "Minimap", minimapOn(), "A small map of the whole Page."),
        row("Saved tools", button("Open", 'data-settings-act="tool-sets"'), "Your saved colors and line weights for each tool.", { action: true }),
        row("Keyboard shortcuts", button("Open", 'data-settings-act="shortcuts"'), "Every key Plot knows.", { action: true }),
      ].join(""),
    )
  );
}

/** A switch in this section was pressed: true when it was one of these. */
export function turnAnnotationSwitch(id: string): boolean {
  const settings = toolSettings();
  if (id === "snapping") {
    setSnap.peek()?.(settings.snapOff === true);
  } else if (id === "snap-drawing") {
    const off = new Set(settings.snapKindsOff ?? DEFAULT_SNAP_KINDS_OFF);
    if (!off.delete(PLAN_SNAP_KIND)) off.add(PLAN_SNAP_KIND);
    setToolSettings({ ...settings, snapKindsOff: [...off] });
  } else if (id === "minimap") {
    toggleMinimap();
  } else {
    return false;
  }
  return true;
}

export function pickAnnotationChoice(id: string, value: string): boolean {
  if (id === "snap-angle") {
    const { shiftStepDeg: _was, ...rest } = toolSettings();
    const deg = Number(value);
    setToolSettings(deg === SHIFT_STEP_DEG || !SHIFT_STEP_CHOICES.includes(deg) ? rest : { ...rest, shiftStepDeg: deg });
    return true;
  }
  if (id === "units") {
    const { units: _was, ...rest } = toolSettings();
    setToolSettings(value === "metric" ? { ...rest, units: "metric" } : rest);
    return true;
  }
  return false;
}
