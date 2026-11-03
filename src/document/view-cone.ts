import { lensRange, type CameraLens } from "./typical-gen/camera-lens.ts";

/**
 * A camera's view cone on the plan (docs/spec/v2/view-cones.md). Pure
 * geometry: lens + the Device's view settings + the plan's scale give a
 * polygon in the Viewport's paper inches, apex at the Device.
 *
 * The cone's length is how far the camera still puts enough pixels on a
 * target for the chosen purpose (i-PRO's and every planner's rule):
 * reach = horizontal pixels / (pixels per meter x 2 x tan(angle / 2)).
 */

/**
 * IEC 62676-4 DORI pixel densities, pixels per meter at the target. The one
 * table to change if EDC wants other numbers.
 */
export const DORI_PURPOSES = [
  { id: "detect", label: "Detect", pxPerM: 25 },
  { id: "observe", label: "Observe", pxPerM: 62 },
  { id: "recognize", label: "Recognize", pxPerM: 125 },
  { id: "identify", label: "Identify", pxPerM: 250 },
] as const;

export type ViewPurpose = (typeof DORI_PURPOSES)[number]["id"];
export const DEFAULT_PURPOSE: ViewPurpose = "observe";
/** Compass degrees on the sheet: 0 points up the page, 90 right, clockwise. */
export const DEFAULT_HEADING_DEG = 0;

/** What one camera Device keeps, all optional. Absent means the defaults. */
export type DeviceView = {
  readonly headingDeg?: number;
  /** The View angle: the horizontal angle within the lens range. Absent means the widest. */
  readonly zoomDeg?: number;
  readonly purpose?: ViewPurpose;
  /**
   * Reach he typed, feet on the floor: the cone stops there even when the lens reaches farther
   * (Noor-Ul-Iman 6: a CM42's Observe reach filled the building). Absent: the lens's reach.
   */
  readonly reachFt?: number;
};

export type DeviceViewPatch = {
  readonly headingDeg?: number | null;
  /** The View angle in degrees, between the lens's tele and wide ends; null goes back to the widest. */
  readonly zoomDeg?: number | null;
  readonly purpose?: ViewPurpose | null;
  /** Typed reach in feet; null goes back to the lens's reach. */
  readonly reachFt?: number | null;
};

export function isViewPurpose(value: unknown): value is ViewPurpose {
  return typeof value === "string" && DORI_PURPOSES.some((item) => item.id === value);
}

export function purposeOf(id: ViewPurpose | undefined): (typeof DORI_PURPOSES)[number] {
  return DORI_PURPOSES.find((item) => item.id === (id ?? DEFAULT_PURPOSE)) ?? DORI_PURPOSES[1];
}

/** Any angle into 0 up to 360. */
export function normalizeHeading(deg: number): number {
  const out = ((deg % 360) + 360) % 360;
  return Math.abs(out - 360) < 1e-9 ? 0 : out;
}

/** A stored view, read leniently: bad values drop out so an old or hand-edited PLT still opens. */
export function parseDeviceView(value: unknown): DeviceView | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const out: { headingDeg?: number; zoomDeg?: number; purpose?: ViewPurpose; reachFt?: number } = {};
  if (typeof raw.headingDeg === "number" && Number.isFinite(raw.headingDeg)) out.headingDeg = normalizeHeading(raw.headingDeg);
  if (typeof raw.zoomDeg === "number" && Number.isFinite(raw.zoomDeg) && raw.zoomDeg > 0 && raw.zoomDeg <= 360) out.zoomDeg = raw.zoomDeg;
  if (isViewPurpose(raw.purpose)) out.purpose = raw.purpose;
  if (typeof raw.reachFt === "number" && Number.isFinite(raw.reachFt) && raw.reachFt > 0) out.reachFt = raw.reachFt;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A view with a patch applied; a null clears that setting. Undefined when nothing is left. */
export function patchDeviceView(view: DeviceView | undefined, patch: DeviceViewPatch): DeviceView | undefined {
  const next: { headingDeg?: number; zoomDeg?: number; purpose?: ViewPurpose; reachFt?: number } = { ...(view ?? {}) };
  if (patch.headingDeg === null) delete next.headingDeg;
  else if (patch.headingDeg !== undefined) {
    if (!Number.isFinite(patch.headingDeg)) throw new Error("Type a heading in degrees");
    next.headingDeg = Math.round(normalizeHeading(patch.headingDeg) * 100) / 100;
  }
  if (patch.zoomDeg === null) delete next.zoomDeg;
  else if (patch.zoomDeg !== undefined) {
    if (!(patch.zoomDeg > 0 && patch.zoomDeg <= 360)) throw new Error("Type a view angle in degrees");
    next.zoomDeg = patch.zoomDeg;
  }
  if (patch.purpose === null) delete next.purpose;
  else if (patch.purpose !== undefined) {
    if (!isViewPurpose(patch.purpose)) throw new Error("Pick Detect, Observe, Recognize or Identify");
    next.purpose = patch.purpose;
  }
  if (patch.reachFt === null) delete next.reachFt;
  else if (patch.reachFt !== undefined) {
    if (!(patch.reachFt > 0 && patch.reachFt <= 2000)) throw new Error("Type a reach in feet, more than 0");
    next.reachFt = Math.round(patch.reachFt * 10) / 10;
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/** The angle the camera is set to: the stored zoom held inside the lens range, else the widest. */
export function viewAngleDeg(lens: CameraLens, view: DeviceView | undefined): number {
  const { wide, tele } = lensRange(lens);
  if (lens.layout === "panorama" || lens.layout === "fisheye") return wide;
  const want = view?.zoomDeg ?? wide;
  return Math.min(wide, Math.max(tele, want));
}

