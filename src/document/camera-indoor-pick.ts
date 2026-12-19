import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { cameraHangsOutdoor } from "./camera-counts.ts";
import type { FrontHost } from "./front-data.ts";
import { typicalIsOutdoor } from "./plan-symbols.ts";
import { CAMERAS } from "./typical-gen/camera-catalog.ts";
import { lensForModel, modelOfStorageSku } from "./typical-gen/camera-lens.ts";
import { builtinTypicalsLibrary } from "./typicals-builtin.ts";
import type { Typical } from "./typicals.ts";
import { aimOptics, typicalCamera } from "./view-cone-resolve.ts";

/**
 * Which camera a coverage hint offers for an indoor place (KAL-612 blind test 7, fixes 122). The hints named the job's
 * first camera of a kind, whatever it hung on: at St. Joseph Elementary and Middle (job 03, round 3 gaps 1 and 2) every
 * corridor and stair row asked for the 6 MP outdoor IR dome (CM2, on exterior walls) and every crossing for the 15 MP
 * multisensor the job hangs outside (CM6), where the bid hangs its CM1 indoor dome on ceilings and puts CM5 (3-sensor) and
 * CM3 (dual head) at corridor crossings (T101, T401 camera legend: interior cameras on the ceiling, exterior on the wall).
 * At St. Joseph High School (job 04, round 3) the corridor `or` named the 10 MP dual head (CM4, exterior wall only), where
 * the job's CM3 hangs on the ceiling.
 *
 * Each camera model scores how surely it hangs inside, lowest first:
 * - 0: the job already hangs one inside (its Location, then its Typical, as the Camera Schedule's In/Out reads it);
 * - 1: one of the job's own Typicals hangs it inside (the spec's camera types the job brought in);
 * - 2: Plot's library hangs it inside, or its maker sells it for indoors only;
 * - 3: none of these.
 * A model the job hangs outside scores half a point more: it is the job's outdoor camera.
 */

type Host = Parameters<typeof aimOptics>[0] & { readonly devices: readonly Device[]; readonly typicals?: readonly Typical[] };

/** "Avigilon 4.0C-H6A-D1" and "4.0C-H6A-D1" are one model. */
const modelKey = (product: string): string => modelOfStorageSku(product.trim().split(/\s+/).pop() ?? "").toUpperCase();

let libraryIndoor: ReadonlySet<string> | null = null;
/** The camera models a library Typical hangs inside. */
function libraryIndoorModels(): ReadonlySet<string> {
  if (!libraryIndoor) {
    const found = new Set<string>();
    for (const typical of builtinTypicalsLibrary().typicals) {
      const camera = typicalCamera(typical);
      if (camera && !typicalIsOutdoor(typical)) found.add(modelKey(camera.product));
    }
    libraryIndoor = found;
  }
  return libraryIndoor;
}

/** Each camera model the job hangs, and whether it hangs one inside and one outside. */
function hungOnJob(host: Host): Map<string, { inside: boolean; outside: boolean }> {
  const hung = new Map<string, { inside: boolean; outside: boolean }>();
  for (const device of host.devices) {
    if (device.placement.kind !== "placed" || !isWork(device)) continue;
    const optics = aimOptics(host, device);
    if (optics.kind !== "lens" || optics.assumed) continue;
    const key = modelKey(optics.product);
    const seen = hung.get(key) ?? { inside: false, outside: false };
    if (cameraHangsOutdoor(host as unknown as FrontHost, device)) seen.outside = true;
    else seen.inside = true;
    hung.set(key, seen);
  }
  return hung;
}

/** The job's own Typicals that hang a camera inside, by model, with the camera's full name. */
function jobIndoorTypicals(host: Host): Map<string, string> {
  const found = new Map<string, string>();
  for (const typical of host.typicals ?? []) {
    const camera = typicalCamera(typical);
    if (camera && !typicalIsOutdoor(typical) && !found.has(modelKey(camera.product))) found.set(modelKey(camera.product), camera.product);
  }
  return found;
}

/** A scorer for camera models on this job: lower hangs inside more surely (see the top of this file). */
export function indoorScorer(host: Host): (product: string) => number {
  const hung = hungOnJob(host);
  const typicals = jobIndoorTypicals(host);
  return (product) => {
    const key = modelKey(product);
    const onJob = hung.get(key);
    const catalog = CAMERAS[modelOfStorageSku(product.trim().split(/\s+/).pop() ?? "")];
    const base = onJob?.inside ? 0 : typicals.has(key) ? 1 : libraryIndoorModels().has(key) || catalog?.exterior === false ? 2 : 3;
    return base + (onJob?.outside ? 0.5 : 0);
  };
}

/** Camera forms a hint never offers for a corridor, stair or room: an elevator cab's corner camera and a PTZ. */
const NOT_A_ROOM_CAMERA = new Set(["corner", "ptz"]);

/**
 * The dome to offer for an indoor place: of the job's own single-view cameras (`onJob`, in the order the job hangs them),
 * the one it hangs inside, else (when it hangs only outdoor ones) one a Typical of the job hangs inside. Null when the job
 * hangs none of these, so the caller keeps its own pick.
 */
export function indoorDome(host: Host, onJob: readonly string[]): string | null {
  const score = indoorScorer(host);
  const form = (product: string) => CAMERAS[modelOfStorageSku(product.trim().split(/\s+/).pop() ?? "")]?.form ?? "dome";
  const fits = onJob.filter((product) => !NOT_A_ROOM_CAMERA.has(form(product)) && score(product) < 2);
  const placed = fits.sort((a, b) => score(a) - score(b))[0];
  if (placed) return placed;
  // A job that hangs no single-view camera yet keeps the plain word "dome" (fixes 107).
  if (onJob.length === 0) return null;
  const typicals = [...jobIndoorTypicals(host).values()].filter((product) => {
    const lens = lensForModel(product);
    return lens?.layout === "single" && !NOT_A_ROOM_CAMERA.has(form(product));
  });
  return typicals[0] ?? null;
}

/**
 * The fisheye to offer beside the dome, or null: one the job hangs inside, else one a Typical of the job hangs inside.
 * A job with no fisheye gets none, as Schneider's office floors hang domes at their stairs and ways in.
 */
export function indoorFisheye(host: Host): string | null {
  const score = indoorScorer(host);
  const isFisheye = (product: string) => lensForModel(product)?.layout === "fisheye";
  const hung = host.devices.flatMap((device) => {
    if (device.placement.kind !== "placed" || !isWork(device)) return [];
    const optics = aimOptics(host, device);
    return optics.kind === "lens" && !optics.assumed && isFisheye(optics.product) ? [optics.product] : [];
  });
  const pool = [...new Set([...hung, ...jobIndoorTypicals(host).values()])].filter((product) => isFisheye(product) && score(product) < 2);
  return pool.sort((a, b) => score(a) - score(b))[0] ?? null;
}

/** A wide view camera's lens: one fixed lens this wide or wider, in degrees across (Axis M3085-V: 102°, datasheet T10180059). */
export const WIDE_VIEW_DEG = 100;

/**
 * The wide view camera to offer over a servery's counters and at a coffee bar (KAL-612 set 7 fixes 125): a camera of the
 * job's, other than its room dome, with one fixed lens WIDE_VIEW_DEG or wider, that it hangs inside or holds on an indoor
 * Typical. Schneider's Galaxy level 10 (blind test 7 job 01, SEC-B02E p.7, schedule p.27 to p.28) hangs 8 M3085-V over
 * Servery North's counters and 2 over the coffee bar, beside its P3245-LV domes (a varifocal lens, so never a wide view
 * here). Null for none: the dome stays the camera named.
 */
export function indoorWideView(host: Host, dome: string): string | null {
  const score = indoorScorer(host);
  const wide = (product: string) => {
    const lens = lensForModel(product);
    return lens?.layout === "single" && typeof lens.hfovDeg === "number" && lens.hfovDeg >= WIDE_VIEW_DEG;
  };
  const hung = host.devices.flatMap((device) => {
    if (device.placement.kind !== "placed" || !isWork(device)) return [];
    const optics = aimOptics(host, device);
    return optics.kind === "lens" && !optics.assumed ? [optics.product] : [];
  });
  const pool = [...new Set([...hung, ...jobIndoorTypicals(host).values()])].filter((product) => modelKey(product) !== modelKey(dome) && wide(product) && score(product) < 2);
  return pool.sort((a, b) => score(a) - score(b))[0] ?? null;
}
