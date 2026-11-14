import type { Block, Device } from "./device.ts";
import { GENERIC_REACH, partRole, reachForProduct, type RadioReach, type RadioRole } from "./radio-range.ts";
import { along, rangeShape, type RangePoint } from "./range-geometry.ts";
import type { RangeKind } from "./range.ts";
import type { Sheet } from "./sheet.ts";
import type { Typical } from "./typicals.ts";
import { deviceTypical, sheetPlanScale } from "./view-cone-resolve.ts";

/**
 * A Device's coverage, found the way view cones are: Device -> its Typical ->
 * the key row that names a gateway or radio -> that product's reach
 * (radio-range.ts). The Device's own `range` overrides any of it.
 */

type Doc = {
  readonly typicals?: readonly Typical[];
  readonly stencil: { readonly blocks: readonly Block[] };
  /** The job's Devices, when given: a beam aimed at its paired radio stops at it. */
  readonly devices?: readonly Device[];
};

export type Coverage = {
  /** What the Typical makes it: a gateway, a radio, or "other" when only typed numbers give it a range. */
  readonly role: RadioRole | "other";
  /** "Maker PartNumber" of the row it came from, or "" when the row names no product. */
  readonly product: string;
  /** The product's figures, or Plot's starting ones. Null when only typed numbers exist. */
  readonly base: RadioReach | null;
  readonly kind: RangeKind;
  readonly reachFt: number;
  /** 360 for a circle. */
  readonly angleDeg: number;
  readonly headingDeg: number;
  /** He typed the reach or width himself. */
  readonly typed: boolean;
};

/** Gateway or radio row in a Typical, with its product, best known first. */
function typicalGear(typical: Typical): { role: RadioRole; product: string; base: RadioReach } | null {
  let found: { role: RadioRole; product: string; base: RadioReach } | null = null;
  for (const row of typical.parts) {
    const product = `${row.maker} ${row.partNumber}`.trim();
    const known = row.partNumber ? reachForProduct(product) : null;
    if (known) return { role: known.role, product, base: known };
    const role = partRole(row.description);
    if (!found && (role === "gateway" || role === "radio")) found = { role, product: row.partNumber ? product : "", base: GENERIC_REACH[role] };
  }
  // A key row with words only (library M4: no maker, no part) still names its product in the wiring:
  // the PIM400-485 reaches 200 ft, not Plot's 30 ft starting figure (Hillsdale GGW, gap 18).
  for (const part of typical.wiring?.parts ?? []) {
    const known = reachForProduct(part.productId);
    if (known && (!found || found.role === known.role)) return { role: known.role, product: part.productId.trim(), base: known };
  }
  if (found) return found;
  const role = partRole(typical.subtitle);
  return role === "gateway" || role === "radio" ? { role, product: "", base: GENERIC_REACH[role] } : null;
}

/** Whether a Device's Typical holds a wireless lock. */
export function isWirelessLock(document: Doc, device: Device): boolean {
  const typical = deviceTypical(document, device);
  return !!typical && (typical.parts.some((row) => partRole(row.description) === "lock") || partRole(typical.subtitle) === "lock");
}

export function deviceCoverage(document: Doc, device: Device): Coverage | null {
  const typical = deviceTypical(document, device);
  const gear = typical ? typicalGear(typical) : null;
  const own = device.range;
  if (!gear && !(own?.kind && own.reachFt !== undefined)) return null;
  const kind: RangeKind = own?.kind ?? gear?.base.kind ?? "circle";
  const reachFt = own?.reachFt ?? gear?.base.reachFt ?? 0;
  const angleDeg = kind === "circle" ? 360 : (own?.angleDeg ?? gear?.base.angleDeg ?? GENERIC_REACH.radio.angleDeg!);
  return {
    role: gear?.role ?? "other",
    product: gear?.product ?? "",
    base: gear?.base ?? null,
    kind,
    reachFt,
    angleDeg,
    headingDeg: own?.headingDeg ?? 0,
    typed: own?.reachFt !== undefined || own?.angleDeg !== undefined || own?.kind !== undefined,
  };
}

/** Paper inches per real foot on the Sheet's plan, or null with no scale. */
export function paperInPerFt(sheet: Sheet): number | null {
  const scale = sheetPlanScale(sheet);
  return scale && scale > 0 && Number.isFinite(scale) ? scale * 12 : null;
}

export type CoverageShape = {
  readonly coverage: Coverage;
  readonly polygon: readonly RangePoint[];
  readonly apex: RangePoint;
  /** On the arc, along the heading: where a beam's turn handle sits. */
  readonly tip: RangePoint;
};

/** A placed Device's coverage outline on its Sheet in Viewport paper inches; null with no scale, no reach, or not here. */
export function deviceCoverageShape(document: Doc, sheet: Sheet, device: Device): CoverageShape | null {
  if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) return null;
  const coverage = deviceCoverage(document, device);
  const perFt = paperInPerFt(sheet);
  if (!coverage || !perFt || !(coverage.reachFt > 0)) return null;
  const apex = { xIn: device.placement.xIn, yIn: device.placement.yIn };
  // A beam aimed at its paired radio stops there, not at the radio's full reach off the Sheet (Paramus gap 2).
  const peer = coverage.kind !== "circle" && device.range?.linkTo ? (document.devices ?? []).find((one: Device) => one.id === device.range!.linkTo) : undefined;
  const peerFt = peer ? feetBetween(sheet, device, peer) : null;
  const r = (peerFt !== null && peerFt > 0 ? Math.min(coverage.reachFt, peerFt) : coverage.reachFt) * perFt;
  const { dx, dy } = along(coverage.headingDeg);
  return { coverage, apex, polygon: rangeShape(apex, coverage.headingDeg, coverage.angleDeg, r), tip: { xIn: apex.xIn + dx * r, yIn: apex.yIn + dy * r } };
}

/** Real feet between two placed Devices on one scaled Sheet, or null. */
export function feetBetween(sheet: Sheet, a: Device, b: Device): number | null {
  const perFt = paperInPerFt(sheet);
  if (!perFt || a.placement.kind !== "placed" || b.placement.kind !== "placed") return null;
  if (a.placement.sheetId !== sheet.id || b.placement.sheetId !== sheet.id) return null;
  return Math.hypot(a.placement.xIn - b.placement.xIn, a.placement.yIn - b.placement.yIn) / perFt;
}
