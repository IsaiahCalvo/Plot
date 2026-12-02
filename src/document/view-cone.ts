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

/**
 * How dark each purpose's zone reads with the DORI bands on: the share of the
 * Camera views color over the paper. One tone per purpose on every cone, so the
 * Legend's key holds for a set whose cones are drawn for different purposes.
 * Observe is the plain cone's own 0.16.
 */
export const DORI_TONE: Readonly<Record<ViewPurpose, number>> = { detect: 0.1, observe: 0.16, recognize: 0.26, identify: 0.38 };

/** The alpha one more layer needs to bring a zone already at tone `under` up to `tone`. */
export function toneOver(tone: number, under: number): number {
  return Math.max(0, 1 - (1 - tone) / (1 - under));
}

/** A cone's fill and each band's own layer, farthest band first: stacked, each zone reads at its purpose's tone. */
export function doriAlphas(own: ViewPurpose, bandsNearestFirst: readonly ViewPurpose[]): { cone: number; bands: number[] } {
  let under = DORI_TONE[own];
  const bands = [...bandsNearestFirst].reverse().map((purpose) => {
    const alpha = toneOver(DORI_TONE[purpose], under);
    under = DORI_TONE[purpose];
    return alpha;
  });
  return { cone: DORI_TONE[own], bands };
}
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
  /**
   * A multisensor's heads aimed one by one (YMCA Camp Mason 6: the survey aims each CH53-E sensor on its own):
   * each head's turn from the camera's heading, one per head. Kept relative, so turning the camera or its plan
   * turns every head with it. Absent: the heads spread evenly round the heading. Verkada's CH53-E sheet pans
   * each head +/- 180 degrees, so any aim is one the camera can take.
   */
  readonly headOffsetsDeg?: readonly number[];
};

export type DeviceViewPatch = {
  readonly headingDeg?: number | null;
  /** The View angle in degrees, between the lens's tele and wide ends; null goes back to the widest. */
  readonly zoomDeg?: number | null;
  readonly purpose?: ViewPurpose | null;
  /** Typed reach in feet; null goes back to the lens's reach. */
  readonly reachFt?: number | null;
  /** Each head's own heading, compass degrees like headingDeg, one per head; null spreads them evenly again. */
  readonly headsDeg?: readonly number[] | null;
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
  const out: { headingDeg?: number; zoomDeg?: number; purpose?: ViewPurpose; reachFt?: number; headOffsetsDeg?: number[] } = {};
  if (typeof raw.headingDeg === "number" && Number.isFinite(raw.headingDeg)) out.headingDeg = normalizeHeading(raw.headingDeg);
  if (typeof raw.zoomDeg === "number" && Number.isFinite(raw.zoomDeg) && raw.zoomDeg > 0 && raw.zoomDeg <= 360) out.zoomDeg = raw.zoomDeg;
  if (isViewPurpose(raw.purpose)) out.purpose = raw.purpose;
  if (typeof raw.reachFt === "number" && Number.isFinite(raw.reachFt) && raw.reachFt > 0) out.reachFt = raw.reachFt;
  if (Array.isArray(raw.headOffsetsDeg) && raw.headOffsetsDeg.length > 1 && raw.headOffsetsDeg.every((d) => typeof d === "number" && Number.isFinite(d))) out.headOffsetsDeg = raw.headOffsetsDeg.map((d) => normalizeHeading(d as number));
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A view with a patch applied; a null clears that setting. Undefined when nothing is left. */
export function patchDeviceView(view: DeviceView | undefined, patch: DeviceViewPatch): DeviceView | undefined {
  const next: { headingDeg?: number; zoomDeg?: number; purpose?: ViewPurpose; reachFt?: number; headOffsetsDeg?: readonly number[] } = { ...(view ?? {}) };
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
  if (patch.headsDeg === null) delete next.headOffsetsDeg;
  else if (patch.headsDeg !== undefined) {
    if (patch.headsDeg.length < 2 || !patch.headsDeg.every(Number.isFinite)) throw new Error("Type a heading in degrees for each head");
    // The first head is the camera's heading; the rest keep their turn from it.
    const heading = normalizeHeading(patch.headsDeg[0]!);
    next.headingDeg = Math.round(heading * 100) / 100;
    next.headOffsetsDeg = patch.headsDeg.map((deg) => Math.round(normalizeHeading(deg - next.headingDeg!) * 100) / 100);
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

/**
 * Where each head of the camera looks, compass degrees: one for a single lens, each multisensor head on its
 * own aim when he set one (headOffsetsDeg, as many as the lens has heads), else spread evenly round the heading.
 */
export function headHeadingsDeg(lens: CameraLens, view: DeviceView | undefined): number[] {
  const heading = view?.headingDeg ?? DEFAULT_HEADING_DEG;
  const count = lens.layout === "heads" ? Math.max(1, lens.sensors ?? 1) : 1;
  const own = view?.headOffsetsDeg;
  const offsets = own && own.length === count ? own : Array.from({ length: count }, (_, k) => (360 * k) / count);
  return offsets.map((offset) => normalizeHeading(heading + offset));
}

/** The angle the camera is set to: the stored zoom held inside the lens range, else the widest. */
export function viewAngleDeg(lens: CameraLens, view: DeviceView | undefined): number {
  const { wide, tele } = lensRange(lens);
  if (lens.layout === "panorama" || lens.layout === "fisheye") return wide;
  const want = view?.zoomDeg ?? wide;
  return Math.min(wide, Math.max(tele, want));
}


/**
 * Why the drawn angle is not the one he typed, in plain words, or null when it is (blind test 8 job 04 bug 5: a 270°
 * view drew about 90° and the reply said nothing). `assumed`: the lens is Plot's stand-in for a camera it has no figures for.
 */
export function viewAngleNote(lens: CameraLens, view: DeviceView | undefined, assumed = false): string | null {
  const want = view?.zoomDeg;
  if (want === undefined) return null;
  const drawn = viewAngleDeg(lens, view);
  if (Math.abs(drawn - want) < 0.5) return null;
  const n = (deg: number) => `${Math.round(deg * 10) / 10}°`;
  if (assumed) return `Plot has no lens figures for this camera, so it draws a ${n(drawn)} stand-in, not the ${n(want)} you typed. Set the camera's Model to one Plot knows, or give it a Typical with that camera, and its own view draws.`;
  const { wide, tele } = lensRange(lens);
  if (lens.layout === "panorama" || lens.layout === "fisheye") return `This camera sees a fixed ${n(wide)}, so Plot draws ${n(wide)}, not the ${n(want)} you typed.`;
  const each = lens.layout === "heads" ? " a head" : "";
  const more = lens.layout === "heads" && want > wide ? " To cover more, aim its heads apart with --heads or --outward." : "";
  return `This lens sees ${n(tele)} to ${n(wide)}${each}, so Plot draws ${n(drawn)}, not the ${n(want)} you typed.${more}`;
}
