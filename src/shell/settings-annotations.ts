import { SHIFT_STEP_CHOICES, SHIFT_STEP_DEG } from "../document/geom.ts";
import { DEFAULT_SNAP_KINDS_OFF } from "../document/snap-curves.ts";
import { PLAN_SNAP_KIND } from "../document/snap.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { setSnap } from "./contracts.ts";
import { isPhone } from "./home-phone.ts";
import { keyInWords, platformKeys } from "./keymap.ts";
import { button, choiceRow, part, row, switchRow } from "./settings-rows.ts";

/**
 * Settings > Annotations (KAL-1001 E8, E17, E18; KAL-1088): Survey's rows and words, then Plot's own Saved tools. Each
 * is the same setting the Snap menu and the tools read (tool-settings.ts), so a change here shows there and the other
 * way round. Survey's "Draw with" and "Fit text boxes to their text" are left out: Plot has no phone drawing, and its
 * text boxes always fit their text.
 */
const snapping = (): boolean => toolSettings().snapOff !== true;
const planSnap = (): boolean => !(toolSettings().snapKindsOff ?? DEFAULT_SNAP_KINDS_OFF).includes(PLAN_SNAP_KIND);
const angle = (): number => toolSettings().shiftStepDeg ?? SHIFT_STEP_DEG;
const holds = (): boolean => toolSettings().holdToShapeOff !== true;

/** Saved tools open over the drawing, so with no job open there is no row; the search says where they are. */
export const savedToolsHere = (): boolean => jobOpen();
export const SAVED_TOOLS_WHERE = "Saved tools on the tool bar of an open job.";

let jobOpen: () => boolean = () => true;
export function installAnnotations(open: (() => boolean) | undefined): void {
  if (open) jobOpen = open;
}

export function annotationsHtml(): string {
  const phone = isPhone();
  const keys = phone ? "" : ` ${keyInWords("snap", 1)} turns all snapping on and off too. ${platformKeys("Hold Alt to skip it once.")}`;
  const on = snapping();
  return part(
    switchRow("snapping", on, `Lines marks up with the ones beside them.${keys}`)
    + switchRow("snap-drawing", planSnap() && on, on ? "Pulls marks onto the lines and corners in the PDF." : "Works while Snap to other marks is on.", { off: !on })
    + (phone ? "" : choiceRow("shift-angle", SHIFT_STEP_CHOICES.map((deg) => ({ value: String(deg), label: `${deg}°`, says: `${deg} degrees` })), String(angle()), "Hold Shift to keep a line on these steps.")),
    { title: "Drawing" },
  )
  + part(switchRow("hold-to-shape", holds(), "Draw a shape and hold still: the sketch turns into a clean one."), { title: "Pen and touch" })
  + (jobOpen() ? part(row({ id: "saved-tools", line: "Your saved colors and line weights for each tool.", control: button("Open", 'data-settings-act="tool-sets"', { label: "Open Saved tools" }) }), { title: "Tools" }) : "");
}

export function annotationValue(id: string): string {
  if (id === "snapping") return snapping() ? "On" : "Off";
  if (id === "snap-drawing") return planSnap() && snapping() ? "On" : "Off";
  if (id === "hold-to-shape") return holds() ? "On" : "Off";
  return id === "shift-angle" ? `${angle()}°` : "";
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
  } else if (id === "hold-to-shape") {
    const { holdToShapeOff: was, ...rest } = settings;
    setToolSettings(was ? rest : { ...rest, holdToShapeOff: true });
  } else return false;
  return true;
}

export function pickAnnotationChoice(id: string, value: string): boolean {
  if (id !== "shift-angle") return false;
  const { shiftStepDeg: _was, ...rest } = toolSettings();
  const deg = Number(value);
  setToolSettings(deg === SHIFT_STEP_DEG || !SHIFT_STEP_CHOICES.includes(deg) ? rest : { ...rest, shiftStepDeg: deg });
  return true;
}
