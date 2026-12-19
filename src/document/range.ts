import { normalizeHeading } from "./view-cone.ts";

/**
 * A Device's own coverage settings (docs/ui/build-v4/TOOLS-2.md), all
 * optional, saved in the PLT as `device.range`. Absent fields follow the
 * product or Typical (range-resolve.ts). Old jobs have none and open the same.
 */
export type RangeKind = "circle" | "beam";

export type DeviceRange = {
  readonly kind?: RangeKind;
  /** Reach in feet. 0 means "draw nothing". */
  readonly reachFt?: number;
  /** Beam width in degrees. */
  readonly angleDeg?: number;
  /** Which way a beam points: compass on the sheet, 0 up, 90 right. */
  readonly headingDeg?: number;
  /** The other radio this one is aimed at ("Aim at"), by Device id. */
  readonly linkTo?: string;
};

export type DeviceRangePatch = {
  readonly kind?: RangeKind | null;
  readonly reachFt?: number | null;
  readonly angleDeg?: number | null;
  readonly headingDeg?: number | null;
  readonly linkTo?: string | null;
};

/** The longest reach Plot takes: 100 miles. */
export const MAX_REACH_FT = 528_000;

export function isRangeKind(value: unknown): value is RangeKind {
  return value === "circle" || value === "beam";
}

function goodReach(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= MAX_REACH_FT;
}

function goodAngle(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 && value <= 360;
}

type Mutable = { kind?: RangeKind; reachFt?: number; angleDeg?: number; headingDeg?: number; linkTo?: string };

/** A stored range, read leniently: bad values drop out so a hand-edited PLT still opens. */
export function parseDeviceRange(value: unknown): DeviceRange | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return undefined;
  const raw = value as Record<string, unknown>;
  const out: Mutable = {};
  if (isRangeKind(raw.kind)) out.kind = raw.kind;
  if (goodReach(raw.reachFt)) out.reachFt = raw.reachFt;
  if (goodAngle(raw.angleDeg)) out.angleDeg = raw.angleDeg;
  if (typeof raw.headingDeg === "number" && Number.isFinite(raw.headingDeg)) out.headingDeg = normalizeHeading(raw.headingDeg);
  if (typeof raw.linkTo === "string" && raw.linkTo) out.linkTo = raw.linkTo;
  return Object.keys(out).length > 0 ? out : undefined;
}

/** A range with a patch applied; a null clears that setting. Undefined when nothing is left. */
export function patchDeviceRange(range: DeviceRange | undefined, patch: DeviceRangePatch): DeviceRange | undefined {
  const next: Mutable = { ...(range ?? {}) };
  if (patch.kind === null) delete next.kind;
  else if (patch.kind !== undefined) {
    if (!isRangeKind(patch.kind)) throw new Error("Pick Circle or Beam");
    next.kind = patch.kind;
  }
  if (patch.reachFt === null) delete next.reachFt;
  else if (patch.reachFt !== undefined) {
    if (!goodReach(patch.reachFt)) throw new Error("Type the reach in feet, like 60");
    next.reachFt = Math.round(patch.reachFt * 10) / 10;
  }
  if (patch.angleDeg === null) delete next.angleDeg;
  else if (patch.angleDeg !== undefined) {
    if (!goodAngle(patch.angleDeg)) throw new Error("Type a beam width in degrees, up to 360");
    next.angleDeg = Math.round(patch.angleDeg * 100) / 100;
  }
  if (patch.headingDeg === null) delete next.headingDeg;
  else if (patch.headingDeg !== undefined) {
    if (!Number.isFinite(patch.headingDeg)) throw new Error("Type a heading in degrees");
    next.headingDeg = Math.round(normalizeHeading(patch.headingDeg) * 100) / 100;
  }
  if (patch.linkTo === null || patch.linkTo === "") delete next.linkTo;
  else if (patch.linkTo !== undefined) next.linkTo = patch.linkTo;
  return Object.keys(next).length > 0 ? next : undefined;
}
