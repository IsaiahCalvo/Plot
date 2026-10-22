import { DEFAULT_POLAR_DEG, POLAR_STEPS, trackingSettings, type ToolSettings } from "../document/tool-settings.ts";
import { setToolSettings, toolSettings } from "../sheet/tool-settings-client.ts";
import { showStatus } from "./contracts.ts";
import { keyText } from "./keymap.ts";

/**
 * F11 and F10, the Snap menu's two switches and its polar angle: his
 * settings, kept with his tool paint (a user file, not the .plt). main.ts
 * hands them to the desk when they change. The strip has one magnet, as
 * Rayon's has, so a switch says its new state on the status line (UI audit 25).
 */

function sayState(what: string, on: boolean, key: string, onMore = ""): void {
  showStatus.peek()?.(on ? `${what} is on${onMore}` : `${what} is off · ${key} turns it back on`);
}

function withTracking(settings: ToolSettings, next: { objectTrack: boolean; polarTrack: boolean; polarDeg: number; ortho: boolean }): ToolSettings {
  const { objectTrack: _o, polarTrack: _p, polarDeg: _d, ortho: _r, ...rest } = settings;
  return {
    ...rest,
    ...(next.ortho ? { ortho: true as const } : {}),
    ...(next.objectTrack ? {} : { objectTrack: false as const }),
    ...(next.polarTrack ? {} : { polarTrack: false as const }),
    ...(next.polarDeg !== DEFAULT_POLAR_DEG && POLAR_STEPS.includes(next.polarDeg) ? { polarDeg: next.polarDeg } : {}),
  };
}

export function toggleObjectTrack(): void {
  const settings = toolSettings();
  const now = trackingSettings(settings);
  setToolSettings(withTracking(settings, { ...now, objectTrack: !now.objectTrack }));
  sayState("Snap tracking", !now.objectTrack, keyText("object-track"));
}

export function togglePolarTrack(): void {
  const settings = toolSettings();
  const now = trackingSettings(settings);
  // AutoCAD: turning polar tracking on turns Ortho off.
  setToolSettings(withTracking(settings, { ...now, polarTrack: !now.polarTrack, ortho: now.polarTrack ? now.ortho : false }));
  sayState("Polar tracking", !now.polarTrack, keyText("polar-track"), `, every ${now.polarDeg}°`);
}

/** A polar angle from the menu; picking one turns polar tracking on. */
export function setPolarStep(deg: number): void {
  if (!POLAR_STEPS.includes(deg)) return;
  const settings = toolSettings();
  setToolSettings(withTracking(settings, { ...trackingSettings(settings), polarTrack: true, polarDeg: deg, ortho: false }));
}

/**
 * F8, AutoCAD's Ortho: the cursor goes only square to the plan while drawing and
 * moving, and Shift held flips it. Turning it on turns polar tracking off; an
 * object snap or a typed length still wins (AutoCAD, About Orthogonal Locking).
 */
export function toggleOrtho(): void {
  const settings = toolSettings();
  const now = trackingSettings(settings);
  setToolSettings(withTracking(settings, { ...now, ortho: !now.ortho, polarTrack: now.ortho && now.polarTrack }));
  sayState("Ortho", !now.ortho, keyText("ortho"));
}
