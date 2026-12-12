import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import type { CameraSpot } from "./camera-area.ts";
import { modelView } from "./camera-area.ts";
import type { ConePoint } from "./view-cone-geometry.ts";
import { DORI_PURPOSES, purposeOf, type ViewPurpose } from "./view-cone.ts";
import { aimOptics } from "./view-cone-resolve.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { lensForModel, modelOfStorageSku } from "./typical-gen/camera-lens.ts";

/**
 * Planning cameras for an area, as a hint (blind test 5 job 01, Red Bank Marine Park, round 2 gap 1: `camera coverage`
 * measured only at Observe, said "at least 19 multisensors" for a park, never offered a dome and named no spots).
 *
 * Levels are IEC 62676-4's, the ones makers print as DORI (view-cone.ts DORI_PURPOSES): Detect 25 px/m, Observe 62,
 * Recognize 125, Identify 250. The default for an open outdoor area is Detect. EDC's own Red Bank layout (RB MARINE PARK
 * Layout 7/30/2025: 9 CD62-E domes, 4 CH52-E multisensors over the park and two lots, about 274,000 sq ft) sees about
 * 37% of that at Observe (4 x 14,200 + 9 x 4,900 sq ft) and about 2.4 times it at Detect (4 x 97,000 + 9 x 30,600):
 * EDC covers a park at Detect, with overlap, and leaves Observe and closer to the entries. Indoors the plan's cones stay
 * at Observe, as they are drawn (docs/research/rule-evidence-audit.md).
 */

/** What each level lets you see, in plain words (IEC 62676-4's definitions). */
export const LEVEL_WORDS: Readonly<Record<ViewPurpose, string>> = {
  detect: "see that someone is there",
  observe: "see what a person is doing",
  recognize: "know a person you have met",
  identify: "pick out a stranger's face",
};

/** "detect", "Detect" or "DORI detect" to the level, or null. */
export function levelOf(text: string): ViewPurpose | null {
  const key = text.trim().toLowerCase();
  return DORI_PURPOSES.find((one) => one.id === key || one.label.toLowerCase() === key)?.id ?? null;
}

/** The catalog row for "Verkada CH63-E", "CH63-E" or a storage SKU. */
function catalogCamera(product: string): (typeof CAMERAS)[string] | undefined {
  const model = modelOfStorageSku(product.trim().split(/\s+/).pop() ?? "");
  return CAMERAS[model] ?? CAMERAS[product.trim()];
}

/** True when the maker sells the camera for outdoors (the catalog's exterior mark, from each data sheet). */
export function isOutdoorCamera(product: string): boolean {
  return catalogCamera(product.replace(/\s*\(.*\)$/, ""))?.exterior === true;
}

/**
 * The level an area is measured at when you name none: Detect when every camera measured is an outdoor model (an open
 * outdoor area), else Observe, the level the plan's cones are drawn at.
 */
export function defaultLevel(products: readonly string[]): { level: ViewPurpose; why: string } {
  if (products.length > 0 && products.every(isOutdoorCamera)) return { level: "detect", why: "Detect, the level for an open outdoor area: every camera here is an outdoor model" };
  return { level: "observe", why: "Observe, the level the plan's cones are drawn at" };
}

/** A dome and a multisensor of each maker, for a job that has no camera of that kind yet (outdoor models). */
const LIBRARY: Readonly<Record<string, { dome: string; multi: string }>> = {
  Verkada: { dome: "Verkada CD63-E", multi: "Verkada CH63-E" },
  Axis: { dome: "Axis P3265-LVE", multi: "Axis P3727-PLE" },
  "i-PRO": { dome: "i-PRO WV-S25500-V3LN", multi: "i-PRO WV-S8574L" },
  Hanwha: { dome: "Hanwha QNV-C8083R", multi: "Hanwha PNM-C16083RVQ" },
};

/** Mount heights for a library camera: a dome on a building wall, a multisensor on a pole (the bid's fiber box at 20 ft). */
const DOME_FT = 12;
const MULTI_FT = 20;

export type CameraKind = {
  readonly product: string;
  readonly heightFt: number | null;
  readonly reachFt: number;
  readonly sqFtEach: number;
  /** How far round it sees, degrees: 360 for a multisensor's heads or a fisheye. */
  readonly sweepDeg: number;
  readonly onJob: boolean;
};

/** True when the camera's views make a disc (a multisensor, a 360 panorama, a fisheye). */
const isDisc = (kind: Pick<CameraKind, "sweepDeg">): boolean => kind.sweepDeg >= 300;

function kindOf(product: string, heightFt: number | null, level: ViewPurpose, onJob: boolean): CameraKind | null {
  const view = modelView(product, heightFt, level);
  if (!view || !(view.sqFt > 0)) return null;
  const lens = lensForModel(product)!;
  const sweepDeg = lens.layout === "fisheye" ? 360 : Math.min(360, view.angleDeg * view.heads);
  return { product: view.product, heightFt, reachFt: view.reachFt, sqFtEach: view.sqFt, sweepDeg, onJob };
}

/**
 * Each camera kind on the job (its first placed camera's mount height), the model you named, and a dome and a
 * multisensor from the library when the job has none of that kind, each at the level.
 */
export function cameraKinds(host: Parameters<typeof aimOptics>[0] & { readonly devices: readonly Device[] }, level: ViewPurpose, extra: { model: string; heightFt: number | null } | null): CameraKind[] {
  const seen = new Map<string, number | null>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || !isWork(device)) continue;
    const optics = aimOptics(host, device);
    if (optics.kind !== "lens" || optics.assumed || seen.has(optics.product)) continue;
    seen.set(optics.product, optics.heightM !== null ? Math.round(optics.heightM * 3.28084) : null);
  }
  const kinds: CameraKind[] = [];
  for (const [product, ft] of seen) {
    const one = kindOf(product, ft, level, true);
    if (one) kinds.push(one);
  }
  if (extra && !kinds.some((one) => sameCamera(one.product, extra.model))) {
    const one = kindOf(extra.model, extra.heightFt, level, false);
    if (one) kinds.push(one);
  }
  const maker = [...seen.keys()].map((product) => catalogCamera(product)?.maker).find((name) => name && LIBRARY[name]) ?? "Verkada";
  const pair = LIBRARY[maker]!;
  if (!kinds.some((one) => !isDisc(one))) {
    const one = kindOf(pair.dome, DOME_FT, level, false);
    if (one) kinds.push(one);
  }
  if (!kinds.some(isDisc)) {
    const one = kindOf(pair.multi, MULTI_FT, level, false);
    if (one) kinds.push(one);
  }
  return kinds;
}

/** "CH63-E" and "Verkada CH63-E" are one camera. */
export function sameCamera(a: string, b: string): boolean {
  const [x, y] = [a, b].map((one) => one.trim().toUpperCase());
  return x === y || x!.endsWith(` ${y}`) || y!.endsWith(` ${x}`);
}

export type PlannedSpot = { readonly at: ConePoint; readonly seesSqFt: number };

/** Most spots Plot suggests. */
const MOST_SPOTS = 25;

/**
 * Spots for multisensors over the parts no camera sees, the one that sees the most new floor first, while each still
 * sees more than a dome would. What is left over goes to domes. `perFt`: Viewport inches a foot.
 */
export function planSpots(missed: readonly ConePoint[], sampleSqFt: number, perFt: number, disc: CameraKind, domeSqFt: number): { spots: PlannedSpot[]; restSqFt: number; left: ConePoint[] } {
  const r = disc.reachFt * perFt;
  let left = [...missed];
  const spots: PlannedSpot[] = [];
  const stride = Math.max(1, Math.floor(missed.length / 300));
  while (left.length > 0 && spots.length < MOST_SPOTS) {
    let best: ConePoint | null = null;
    let gain = 0;
    for (let i = 0; i < left.length; i += stride) {
      const c = left[i]!;
      let n = 0;
      for (const p of left) if (Math.hypot(p.xIn - c.xIn, p.yIn - c.yIn) <= r) n += 1;
      if (n > gain) [gain, best] = [n, c];
    }
    if (!best || gain * sampleSqFt < Math.max(domeSqFt, 1)) break;
    const at = best;
    spots.push({ at: { xIn: Math.round(at.xIn * 100) / 100, yIn: Math.round(at.yIn * 100) / 100 }, seesSqFt: Math.round(gain * sampleSqFt) });
    left = left.filter((p) => Math.hypot(p.xIn - at.xIn, p.yIn - at.yIn) > r);
  }
  return { spots, restSqFt: Math.round(left.length * sampleSqFt), left };
}

/** "Detect (see that someone is there)". */
export function levelName(level: ViewPurpose): string {
  return `${purposeOf(level).label} (${LEVEL_WORDS[level]})`;
}

export type { CameraSpot };
