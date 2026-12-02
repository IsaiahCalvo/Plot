import { gaugeText, type CableType } from "./cable-types.ts";
import type { Device } from "./device.ts";
import { GROUND_FLOOR, ROOF_FLOOR } from "./floor-label.ts";
import { cameraOptics, cameraPoleOf, deviceTypical } from "./view-cone-resolve.ts";
import type { Typical } from "./typicals.ts";

/**
 * The cable a pole camera needs past its route on the plan (blind test set 2, job 06 gap 6: Plot's 1,252 ft of CAT6
 * against EDC's 3,000 ft measured the plan only). A plan shows the trench, not the climb or the coils:
 *
 * - **Up the pole:** the camera's mount height, the height its Camera Schedule prints (a typed Mount Height wins).
 *   EDC's Hillsdale design draws its pole cameras at 10 ft and its building cameras at 20 ft (P1 to P3, A1 and A2).
 * - **Down and up out of the trench:** 2 ft at each end. NEC Table 300.5 asks 24 in of cover over direct-burial cable,
 *   and the agent's GC note on that job asked a trench 24 in deep.
 * - **A loop in the pole's hand-hole:** 10 ft, the slack Plot already leaves at the closet end (SLACK_FT; BICSI's 3 m
 *   in the telecom room). Campus outside-plant specs ask far more for backbone cable (University of North Dakota
 *   27 10 10, 3.01.H: 50 ft in each hand-hole); the owner's call is logged in docs/research/rule-evidence-audit.md.
 */
export const BURIAL_FT = 2;
export const POLE_LOOP_FT = 10;
/** A pole camera with no height at all: a 20 ft pole top, the height a camera pole detail is drawn to (camera-typical.ts). */
const DEFAULT_POLE_FT = 20;
const FT_PER_M = 3.28084;

/** True when the Typical draws its camera on a pole (its mounting view is a pole elevation). */
export function isPoleTypical(typical: Pick<Typical, "wiring"> | null | undefined): boolean {
  const context = typical?.wiring?.context as { readonly views?: readonly { readonly mount?: string }[] } | undefined;
  return context?.views?.some((view) => view.mount === "pole") === true;
}

type Host = Parameters<typeof cameraOptics>[0];

type SheetsHost = { readonly sections?: readonly { readonly sheets: readonly { readonly id: string; readonly building?: string; readonly buildingFloor: number }[] }[] };

/**
 * A pole that stands on a roof deck or a parking deck, not on grade: its plan's floor is the roof, or a floor above the
 * building's grade floor (the Ground Floor when the building has one, else floor 1), or a level below grade. Its conduit
 * runs exposed on the slab: no trench and no hand-hole (KAL-612 fixes 100, blind test set 6 job 01 bug 2). EDC's Battery
 * Parking Garage roof plan (SE-115) mounts its cameras "to existing light poles, conduit for cabling to be
 * interconnected", and its pole-mount detail runs 3/4" flexible Sealtight to the camera; the set draws no hand-hole.
 */
export function poleOnStructure(host: SheetsHost, device: Pick<Device, "placement">): boolean {
  const at = device.placement;
  if (at.kind !== "placed") return false;
  const sheets = (host.sections ?? []).flatMap((section) => section.sheets);
  const sheet = sheets.find((one) => one.id === at.sheetId);
  if (!sheet) return false;
  const floor = sheet.buildingFloor;
  if (floor === ROOF_FLOOR || floor < GROUND_FLOOR) return true;
  const building = (sheet.building ?? "").trim().toLowerCase();
  const hasGround = sheets.some((one) => (one.building ?? "").trim().toLowerCase() === building && one.buildingFloor === GROUND_FLOOR);
  return floor > (hasGround ? GROUND_FLOOR : 1);
}

/** Feet to add to a pole camera's Ethernet run for the pole, the trench and the loop, or 0 when it is on no pole. */
export function poleAllowanceFt(host: Host, device: Device, type: Pick<CableType, "description" | "application">): number {
  // Ethernet only (max-run.ts isEthernet, kept apart so the Cable Schedule need not load the limit checks).
  if (!/^CAT (5e|6|6A|6E)$/.test(gaugeText(type)) || !/ethernet|data/i.test(type.application)) return 0;
  const typical = deviceTypical(host, device);
  // A camera beside a camera pole Device climbs that pole too, whatever its Typical draws (Red Bank, set 5 job 01 round 3).
  if (!isPoleTypical(typical) && !cameraPoleOf(host, device)) return 0;
  // A pole on a roof or parking deck climbs from the slab: no trench to leave and no hand-hole to loop in.
  const site = poleOnStructure(host as SheetsHost, device) ? 0 : 2 * BURIAL_FT + POLE_LOOP_FT;
  // Rounded to a hundredth first: 240 in through meters and back is 20.000000001 ft, not 21.
  return Math.ceil(Math.round((poleHeightFt(host, device, typical) + site) * 100) / 100);
}

function poleHeightFt(host: Host, device: Device, typical: Typical | null): number {
  const optics = cameraOptics(host, device);
  if (optics.kind === "lens" && optics.heightM) return optics.heightM * FT_PER_M;
  const camera = typical?.wiring?.parts.find((part) => part.kind === "camera");
  const heightIn = (camera?.mount as { readonly heightIn?: number } | undefined)?.heightIn;
  return typeof heightIn === "number" && heightIn > 0 ? heightIn / 12 : DEFAULT_POLE_FT;
}

/** The Pathway words once the pole is added (the climb, the trench and the loop): "Home run to MDF, plus 35 ft at the pole". */
export function withPoleWords(pathway: string, feet: number): string {
  // "(not counted)" stays last: it says the backbone leg before it is left out (route-estimate.ts).
  const tail = / \(not counted\)$/.exec(pathway);
  const head = tail ? pathway.slice(0, tail.index) : pathway;
  const words = head ? `${head}, plus ${feet} ft at the pole` : `Plus ${feet} ft at the pole`;
  return tail ? `${words}${tail[0]}` : words;
}
