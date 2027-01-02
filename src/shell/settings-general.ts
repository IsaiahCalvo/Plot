import { minimapOn, toggleMinimap } from "../sheet/minimap.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { readAppearance, savedAppearance, setAppearance } from "./appearance.ts";
import { mouseWheelDoes, setMouseWheelDoes } from "../sheet/wheel.ts";
import { isPhone } from "./home-phone.ts";
import { platformKeys } from "./keymap.ts";
import { button, choiceRow, part, row, switchRow } from "./settings-rows.ts";
import { readStartAt, writeStartAt } from "./start-screen.ts";

/** Settings > General (KAL-1088): the looks, the units, where Plot opens, and the keys. All kept on this device. */
const APPEARANCES = [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "Match system" }] as const;
const UNITS = [{ value: "imperial", label: "Imperial" }, { value: "metric", label: "Metric" }] as const;
const START = [{ value: "last", label: "Last job" }, { value: "home", label: "Home" }] as const;
const WHEEL = [{ value: "scroll", label: "Scrolls" }, { value: "zoom", label: "Zooms" }] as const;
const WHEEL_LINE = {
  // In a Viewport the wheel zooms the plan either way, as in AutoCAD.
  scroll: "Ctrl and the wheel zooms. Inside a Viewport, the wheel alone does.",
  zoom: "Shift and the wheel scrolls. A trackpad still scrolls with two fingers.",
} as const;
const labelOf = (list: readonly { value: string; label: string }[], value: string): string => list.find((one) => one.value === value)?.label ?? "";
const units = (): string => toolSettings().units ?? "imperial";

export function generalHtml(): string {
  return part(
    choiceRow("appearance", APPEARANCES, savedAppearance())
    + choiceRow("units", UNITS, units(), "Where Set scale starts: 1/8\" = 1'-0\", or 1:100. Scales you have set stay.")
    + choiceRow("start", START, readStartAt())
    + (isPhone() ? "" : choiceRow("wheel", WHEEL, mouseWheelDoes(), platformKeys(WHEEL_LINE[mouseWheelDoes()])))
    + switchRow("minimap", minimapOn(), "A small map of the whole Page, over the drawing."),
  ) + (isPhone() ? "" : part(row({ id: "shortcuts", line: "See and change the keys.", control: button("Open", 'data-settings-act="shortcuts"', { label: "Open Keyboard shortcuts" }) })));
}

export function generalValue(id: string): string {
  if (id === "appearance") return labelOf(APPEARANCES, savedAppearance());
  if (id === "units") return labelOf(UNITS, units());
  if (id === "start") return labelOf(START, readStartAt());
  if (id === "wheel") return labelOf(WHEEL, mouseWheelDoes());
  return id === "minimap" ? (minimapOn() ? "On" : "Off") : "";
}

/** True when it was one of these. */
export function pickGeneral(id: string, value: string): boolean {
  if (id === "appearance") setAppearance(readAppearance(value));
  else if (id === "start") writeStartAt(value === "last" ? "last" : "home");
  else if (id === "wheel") setMouseWheelDoes(value === "zoom" ? "zoom" : "scroll");
  else if (id === "units") {
    const { units: _was, ...rest } = toolSettings();
    setToolSettings(value === "metric" ? { ...rest, units: "metric" } : rest);
  } else return false;
  return true;
}

export function turnGeneral(id: string): boolean {
  if (id !== "minimap") return false;
  toggleMinimap();
  return true;
}
