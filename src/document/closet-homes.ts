import { isDcSignalTypical } from "./dc-signal.ts";
import { closetSpotOnCut, closetSpotOnStack } from "./closet-spot-cuts.ts";
import { closetPlanOf, sameBuilding, type Closet, type ClosetPlan, type ClosetSource, type RiserSystem } from "./closets.ts";
import { closetSpotOn, closetTagPoint, type Closet as LinkCloset } from "./links/types.ts";
import { deviceById, devicesNamedLoosely } from "./device-index.ts";
import { deviceField, findBlock, findCategory, findSeries, NO_HOME_CLOSET, onOwnGateway, poeMasterStation, type Device, type Stencil } from "./device.ts";
import type { Sheet } from "./sheet.ts";
import { findTypical, type Typical, type TypicalKind } from "./typicals.ts";
import { isOffJob } from "./device-status.ts";
import { isRadioDevice } from "./radio-words.ts";
import { findingRecorderClosetsOf } from "./closet-network.ts";
import { jobKeyLessPlotPages } from "./job-key.ts";
import { sharedAnswer } from "./set-schedules/device-reads.ts";

/**
 * Where each Device's cable runs (riser decision 4) and which system it
 * belongs to (decision 7: IP left, access control right).
 */

type SheetLists = readonly { readonly sheets: readonly Sheet[] }[];
const sheetsById = new WeakMap<SheetLists, ReadonlyMap<string, Sheet>>();

/** A Sheet by its id. The list by id is kept per job: homing asks for each Device's Sheet, thousands of times on a big job (KAL-973). */
function sheetIn(sections: SheetLists | undefined, id: string): Sheet | undefined {
  if (!sections) return undefined;
  let byId = sheetsById.get(sections);
  if (!byId) {
    const made = new Map<string, Sheet>();
    for (const section of sections) for (const sheet of section.sheets) if (!made.has(sheet.id)) made.set(sheet.id, sheet);
    sheetsById.set(sections, (byId = made));
  }
  return byId.get(id);
}

export type HomeHost = ClosetSource & {
  /* Closets: model-linking's lists and Project.riser, via ClosetSource. */
  readonly devices: readonly Device[];
  readonly stencil: Stencil;
  readonly typicals: readonly Typical[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
};

export type HomeReason = "override" | "floor" | "nearest" | "main";
export type DeviceHomeInfo = { readonly closet: Closet; readonly reason: HomeReason };

/** The building a Device is in: its plan Sheet's. Unplaced Devices sit in the first building. */
export function deviceBuilding(host: Pick<HomeHost, "sections">, device: Device): string {
  if (device.placement.kind !== "placed") return "";
  // A part of the plan that shows another Building (floor-areas.ts) names it on the Device.
  if (device.building?.trim()) return device.building.trim();
  const sheetId = device.placement.sheetId;
  for (const section of host.sections) {
    const sheet = section.sheets.find((item) => item.id === sheetId);
    if (!sheet) continue;
    const named = (sheet.building ?? "").trim();
    if (named || !sheet.ownSite) return sheet.building ?? "";
    // An own-site Sheet left blank is the building of the closets spotted on it: with each school's IDF typed its
    // building and the Sheets blank, every Device homed to the first school's IDF (Elmwood Park, hub job 132 re-check).
    const closets = ((host as { readonly closets?: readonly LinkCloset[] }).closets ?? []).filter((closet) => closetSpotOn(closet, sheetId));
    const buildings = [...new Set(closets.map((closet) => (closet.building ?? "").trim()).filter(Boolean))];
    return buildings.length === 1 ? buildings[0]! : sheet.building ?? "";
  }
  return "";
}

/** A Device's site: its plan's building, else that own-site plan's site words (a job built before own-site Sheets named a building). */
export function deviceSite(host: Pick<HomeHost, "sections">, device: Device): string {
  const building = deviceBuilding(host, device).trim();
  if (building || device.placement.kind !== "placed") return building;
  const sheetId = device.placement.sheetId;
  const sheet = sheetIn(host.sections, sheetId);
  return sheet?.ownSite ? sheet.titleBlock.site.trim() : "";
}

/** The Closet a floor's rule or the nearest-closet rule gives (decision 4, levels 1 and 3). */
export function floorHome(plan: ClosetPlan, building: string, floor: number): DeviceHomeInfo | null {
  const rule = plan.floorRules.find((item) => sameBuilding(item.building, building) && item.buildingFloor === floor);
  const ruled = rule ? plan.closets.find((closet) => closet.id === rule.closetId) : undefined;
  if (ruled) return { closet: ruled, reason: "floor" };
  // A pole enclosure takes only the Devices sent to it: building radios on a floor with no closet homed to the
  // nearest pole, and the riser drew the pole linked to itself (Bedminster, hub job 141 gap 2). Poles stay in only
  // when the job has no other closet.
  const rooms = plan.closets.some((closet) => !closet.pole) ? plan.closets.filter((closet) => !closet.pole) : plan.closets;
  const here = rooms.filter((closet) => sameBuilding(closet.building, building));
  const below = here.filter((closet) => closet.buildingFloor <= floor).sort((a, b) => b.buildingFloor - a.buildingFloor || mainFirst(plan, a, b));
  const above = here.filter((closet) => closet.buildingFloor > floor).sort((a, b) => a.buildingFloor - b.buildingFloor || mainFirst(plan, a, b));
  const near = below[0] ?? above[0];
  if (near) return { closet: near, reason: "nearest" };
  // Auto homing stays in the Device's Building (KAL-672): Orange's speakers went to Bethany's MDF (blind test 04),
  // Ag Ed's to the Main Building (05). A Building with no closet of its own leaves its Devices unhomed, and Issue
  // says so; a closet with no Building typed still takes them.
  const open = building.trim() ? rooms.filter((closet) => !closet.building.trim() || sameBuilding(closet.building, building)) : rooms;
  const main = open.find((closet) => closet.id === plan.mainId) ?? open[0];
  return main ? { closet: main, reason: "main" } : null;
}

function mainFirst(plan: ClosetPlan, a: Closet, b: Closet): number {
  return Number(b.id === plan.mainId) - Number(a.id === plan.mainId) || plan.closets.indexOf(a) - plan.closets.indexOf(b);
}

/**
 * The Device out on the plan that a Device's Switch field names: the pole's Gridless Sentry
 * whose PoE ports feed its cameras (Camden gap 6). Closet gear (a closet's switch drawn on the
 * plan, the paging head end an AMP names) is a closet, not a home of its own.
 */
export function typedHomeDevice(host: { readonly devices: readonly Device[]; readonly stencil: Stencil; readonly closets?: readonly LinkCloset[]; readonly equipment?: readonly { readonly deviceId?: string; readonly closetId: string | null }[] }, device: Device): Device | null {
  const typed = device.patch.switch.trim().toLowerCase();
  if (!typed) return null;
  const named = devicesNamedLoosely(host.devices, typed).find((item) => item.id !== device.id);
  // Closet gear (a switch, a panel, the paging head end) and what it feeds stay on the closet: only field gear out on the plan is a home.
  if (!named || isHeadEnd(host, named) || isHeadEnd(host, device)) return null;
  const inCloset = (host.equipment ?? []).some((item) => item.deviceId === named.id && (host.closets ?? []).some((closet) => closet.id === item.closetId));
  // The far radio of a link is out at its gate or building, whatever closet its switch entry still names (blind test
  // set 9 job 04 round 2: Land all filed PTP-1-03 under TR3, and the gate camera on it read as TR1's).
  return inCloset && !farEndRadio(host as Parameters<typeof farEndRadio>[0], named) ? null : named;
}

/** A plan's typed homes by Device, made once per list: each Device's cable asked, and walked the list. */
const homesById = new WeakMap<ClosetPlan["homes"], Map<string, ClosetPlan["homes"][number]>>();

function homeOf(homes: ClosetPlan["homes"], deviceId: string): ClosetPlan["homes"][number] | undefined {
  let known = homesById.get(homes);
  if (!known) {
    known = new Map();
    for (const home of homes) if (!known.has(home.deviceId)) known.set(home.deviceId, home);
    homesById.set(homes, known);
  }
  return known.get(deviceId);
}

type HomeAnswer = { readonly closetId: string; readonly reason: HomeReason };

/** Every Device's home, worked out once per job: each schedule, the riser and the wall fields asked again for every Device, 34,000 times on one move of a 1,825-Device job (KAL-981). */
const sharedHomes = sharedAnswer((host: HomeHost): ReadonlyMap<string, HomeAnswer | null> => {
  const homes = new Map<string, HomeAnswer | null>();
  for (const device of host.devices) {
    const home = deviceHomeNow(host, device);
    homes.set(device.id, home && { closetId: home.closet.id, reason: home.reason });
  }
  return homes;
}, jobKeyLessPlotPages);

/** The Closet a Device runs to, and why. Null when the job has no Closets. */
export function deviceHome(host: HomeHost, device: Device): DeviceHomeInfo | null {
  // While a home is being worked out (its reach, its panel's landing, the recorder closets) the answer is a step on
  // the way, not the home; and a Device that is no part of the job, or a part-built host, has no shared answer.
  if (reaching || landing || !host.closets?.length || !host.devices || !host.typicals || !host.sections || findingRecorderClosetsOf(host) || deviceById(host.devices, device.id) !== device) return deviceHomeNow(host, device);
  const home = sharedHomes(host).get(device.id);
  if (!home) return null;
  const closet = closetById(closetPlanOf(host), home.closetId);
  return closet ? { closet, reason: home.reason } : null;
}

const closetsById = new WeakMap<ClosetPlan, ReadonlyMap<string, Closet>>();
function closetById(plan: ClosetPlan, id: string): Closet | undefined {
  let known = closetsById.get(plan);
  if (!known) closetsById.set(plan, (known = new Map([...plan.closets].reverse().map((closet) => [closet.id, closet]))));
  return known.get(id);
}

function deviceHomeNow(host: HomeHost, device: Device): DeviceHomeInfo | null {
  // Sent to no closet: it has no home run (River Edge gap 6).
  if (device.homeClosetId === NO_HOME_CLOSET) return null;
  // On its own Wi-Fi gateway at the Device: no closet, no riser group (Denville, hub job 55).
  if (onOwnGateway(device)) return null;
  // Its cable ends at a Device out on the plan (a pole's solar unit), never in a closet: no riser group, no patch panel port.
  if (typedHomeDevice(host as Parameters<typeof typedHomeDevice>[0], device)) return null;
  // The far end of a point-to-point radio link is powered at its own building and its data rides the link (job 151).
  if (farEndRadio(host, device)) return null;
  const plan = closetPlanOf(host);
  const own = homeOf(plan.homes, device.id);
  const overridden = own ? plan.closets.find((closet) => closet.id === own.closetId) : undefined;
  if (overridden) return { closet: overridden, reason: "override" };
  // A module Plot adds in a closet (an alarm expander's stand-in, "virtual:BE-2-07") hangs in the closet it carries.
  const carried = !own && device.id.startsWith("virtual:") && device.homeClosetId ? plan.closets.find((closet) => closet.id === device.homeClosetId) : undefined;
  if (carried) return { closet: carried, reason: "override" };
  const home = placedFloorHome(host, plan, device);
  return landedHome(host, plan, device, home) ?? reachHome(host, plan, device, home) ?? home;
}

/**
 * How Plot measures a Device's Ethernet run to a closet: its cable's limit in feet (null when no Ethernet limit holds
 * it) and the run's estimate to that closet (route-estimate.ts). A hook, so homing does not import the cable estimates.
 */
export type RunReach = { readonly limit: (host: object, device: Device) => number | null; readonly feet: (host: object, device: Device, closet: Closet) => number | null };
let runReach: RunReach | null = null;
let reaching = false;

/** Cable estimates tell homing how far an Ethernet run reaches; kept as a hook (see RunReach). */
export function setRunReach(reach: RunReach): void {
  runReach = reach;
}

/**
 * A nearer closet in the Device's own Building when the nearest-closet pick is past its Ethernet limit (295 ft): the
 * riser joins every closet of a building, so a closet a floor away often reaches where the floor's own does not.
 * St. Joseph High School (blind test set 7 job 04, round 4 gap 3): C-2-100 on the main floor went to TC-F at 515 ft
 * while TC-D, one floor down, measured 75 ft; the bid set's "CABLE TO TC-D" zone lines run those main floor cameras
 * down to TC-D, and rounds 3 and 4 sent them there by hand. TIA-568's 90 m permanent link is the limit (max-run.ts).
 * A pick within the limit, a floor rule, a typed closet or a drawn home run stays as it is. Null when nothing changes.
 */
export function reachHome(host: object, plan: ClosetPlan, device: PlacedLike, home: DeviceHomeInfo | null): DeviceHomeInfo | null {
  if (!runReach || reaching || !home || home.reason !== "nearest" || !device.id || device.placement.kind !== "placed") return null;
  const devices = (host as { readonly devices?: readonly Device[] }).devices;
  const whole = devices && deviceById(devices, device.id);
  if (!whole) return null;
  const sheetId = device.placement.sheetId;
  const sheet = sheetIn((host as Partial<Pick<HomeHost, "sections">>).sections, sheetId);
  if ((sheet?.pathways ?? []).some((item) => item.kind === "homeRun" && item.deviceIds.includes(whole.id))) return null;
  reaching = true;
  try {
    const limit = runReach.limit(host, whole);
    if (limit === null) return null;
    const feet = runReach.feet(host, whole, home.closet);
    if (feet === null || feet <= limit) return null;
    const building = (host as Partial<Pick<HomeHost, "sections">>).sections ? deviceBuilding(host as Pick<HomeHost, "sections">, whole) : "";
    const best = plan.closets
      .filter((closet) => closet.id !== home.closet.id && !closet.pole && sameBuilding(closet.building, building))
      .flatMap((closet) => {
        const far = runReach!.feet(host, whole, closet);
        return far !== null && far <= limit ? [{ closet, far }] : [];
      })
      .sort((a, b) => a.far - b.far)[0];
    return best ? { closet: best.closet, reason: "nearest" } : null;
  } finally {
    reaching = false;
  }
}

/** The closet a door lands in: the closet of the panel its port is on, told by the panel layouts (panel-layout/index.ts). */
type LandingCloset = (host: object, device: Device) => { readonly closetId: string; readonly panelClosets: ReadonlySet<string> } | null | undefined;
let landingClosetOf: LandingCloset | null = null;
let landing = false;

/** Panel layouts tell homing where each door lands; kept as a hook so homing does not import the panel layouts. */
export function setDoorLandingCloset(find: LandingCloset): void {
  landingClosetOf = find;
}

/**
 * A door Plot homes by itself runs to the closet of the panel it lands on (Mt Holly, KAL-699 gap 5). Nearest-closet
 * homing put 12 Holbein doors on Trove Location 1, whose two AC42s take 8: the panel layouts moved 4 to Location 2,
 * and the riser drew "(4) L on to Trove Location 2", new cable through a closet for wiring that is reused. EDC
 * wires each door to a closet whose own panels take it. A door he sent by hand, or by a floor rule, keeps that closet.
 * A closet with no panel of its own still sends its doors on over the backbone to the panel's closet (UI audit 16).
 */
export function landedHome(host: object, plan: ClosetPlan, device: PlacedLike, home: DeviceHomeInfo | null): DeviceHomeInfo | null {
  if (!landingClosetOf || (home && home.reason !== "nearest" && home.reason !== "main") || !device.id) return null;
  const outer = landing;
  landing = true;
  let landed: ReturnType<LandingCloset>;
  try {
    landed = landingClosetOf(host, device as Device);
  } finally {
    landing = outer;
  }
  const id = landed?.closetId;
  if (!id || id === home?.closet.id || (home && !landed!.panelClosets.has(home.closet.id))) return null;
  const closet = plan.closets.find((one) => one.id === id);
  if (!closet) return null;
  const building = (host as Partial<Pick<HomeHost, "sections">>).sections ? deviceBuilding(host as Pick<HomeHost, "sections">, device as Device) : "";
  if (building.trim() && closet.building.trim() && !sameBuilding(closet.building, building)) return null;
  return { closet, reason: "nearest" };
}

type PlanHost = {
  readonly closets?: readonly LinkCloset[];
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  /** The job's Devices, so a door's Panel field can name its panel. */
  readonly devices?: readonly Device[];
};
type PlacedLike = Pick<Device, "buildingFloor" | "placement"> & Partial<Pick<Device, "id" | "fields" | "homeClosetId">>;

/** The floor rule, else the closet nearest the Device on its own plan, else the floor's first closet. */
export function placedFloorHome(host: PlanHost, plan: ClosetPlan, device: PlacedLike, seen: ReadonlySet<string> = new Set()): DeviceHomeInfo | null {
  const home = floorHome(plan, deviceBuilding(host, device as Device), device.buildingFloor);
  if (home?.reason === "floor") return home;
  const site = siteShown(host, plan, device, seen);
  if (site) return site;
  if (home?.reason !== "nearest") return home;
  return nearestShown(host, plan, device, home.closet, seen) ?? home;
}

/** A site plan: named or titled for the site (plan-furniture.ts isSitePlanSheet, kept here to stay light). */
const isSitePlan = (sheet: Sheet): boolean => /\bsite\b/i.test(sheet.name) || /\bsite\b/i.test(sheet.titleBlock?.drawingTitle ?? "");

/**
 * A site plan shows the grounds and every building on it (bughunt 21, Left 3; made by Claude, Isaiah
 * may overrule). A Device on it runs to the nearest closet tag on that plan, whatever building the
 * closet is in (the guard shack's camera to the guard shack), after a door's Panel field. A site plan
 * with no closet tag keeps the floor's closet, as before.
 */
function siteShown(host: PlanHost, plan: ClosetPlan, device: PlacedLike, seen: ReadonlySet<string>): DeviceHomeInfo | null {
  if (device.placement.kind !== "placed") return null;
  const placed = device.placement;
  const sheet = sheetIn(host.sections, placed.sheetId);
  if (!sheet || !isSitePlan(sheet)) return null;
  const tagged: Shown[] = plan.closets.flatMap((closet) => {
    const at = closetPointOnSheet(host.closets?.find((raw) => raw.id === closet.id), sheet);
    return at?.tag ? [{ closet, at }] : [];
  });
  if (tagged.length === 0) return null;
  const byPanel = panelCloset(host, plan, device, seen);
  if (byPanel) return { closet: byPanel, reason: "nearest" };
  // A Device a plan area puts in a Building runs to that Building's own closet first, never over the backbone to a
  // nearer one in the next building (blind test 4 job 03: three Plastics Building cameras went to Building 8's and
  // the Main Building's closets; EDC's scope reads "Each camera is hardwired to a switch within the same building").
  const own = (device as Partial<Pick<Device, "building">>).building?.trim() ?? "";
  const mine = own ? tagged.filter((item) => sameBuilding(item.closet.building, own)) : [];
  const pool = mine.length ? mine : tagged;
  const cx = placed.xIn + placed.widthIn / 2;
  const cy = placed.yIn + placed.heightIn / 2;
  const far = (item: Shown) => Math.hypot(item.at.xIn - cx, item.at.yIn - cy);
  return { closet: [...pool].sort((a, b) => far(a) - far(b))[0]!.closet, reason: "nearest" };
}

const squash = (text: string): string => text.toLowerCase().replace(/[\s_-]+/g, "");

/** Whether words name this closet: "MDF B", "mdf-b", "MDF B (150)". */
function wordsName(raw: Pick<LinkCloset, "name" | "room">, label: string | undefined): boolean {
  const words = squash(label ?? "");
  const name = squash(raw.name);
  return !!words && (words === name || words === squash(`${raw.name} (${raw.room})`) || words.replace(/\(.*\)$/, "") === name);
}

/** Where a room closet shows on this Sheet: its tag, else the end of a home run that names it (Viewport inches). */
export function closetPointOnSheet(raw: LinkCloset | undefined, sheet: Sheet, outdoorToo = false): { xIn: number; yIn: number; tag?: true } | null {
  if (!raw || (raw.kind && raw.kind !== "room" && !(outdoorToo && raw.kind === "outdoor"))) return null;
  const spot = closetSpotOn(raw, sheet.id);
  if (spot) {
    const shape = sheet.shapes.find((item) => item.id === spot.shapeId);
    const at = closetTagPoint(shape);
    if (at) return { ...at, tag: true };
  }
  // A run that goes on off the Sheet (--beyond) ends at the page's edge, not at its closet: B06's run to 5W.TR, 190 ft
  // past its end, drew 5W.TR at that edge and took two cameras from 5E.TR's tag (blind test 6 job 03 bug 5).
  const run = (sheet.pathways ?? []).find((item) => item.kind === "homeRun" && item.points.length > 1 && !(item.beyondFt && item.beyondFt > 0) && wordsName(raw, item.toLabel));
  return run ? run.points.at(-1)! : null;
}

type Shown = { readonly closet: Closet; readonly at: { xIn: number; yIn: number; tag?: true } };

/**
 * Two closets on one floor (bughunt 16, then bughunt 22; made by Claude,
 * Isaiah may overrule). A Device runs to the closet its own Sheet shows, by
 * the closet's tag or a home run that names it. When the Sheet shows two or
 * more and at least one by its tag, the "TO" words of a home run the Device
 * is on pick first, then a door's Panel field (the panel's closet), then the
 * nearest closet on the Sheet, by its tag or a home run's end. A Sheet that shows none, or shows them only
 * by home runs' ends (the Sample School), keeps the floor's first closet, the
 * MDF first.
 */
function nearestShown(host: PlanHost, plan: ClosetPlan, device: PlacedLike, first: Closet, seen: ReadonlySet<string>): DeviceHomeInfo | null {
  if (device.placement.kind !== "placed") return null;
  const peers = plan.closets.filter((closet) => closet.buildingFloor === first.buildingFloor && sameBuilding(closet.building, first.building));
  if (peers.length < 2) return null;
  const placed = device.placement;
  const sheet = sheetIn(host.sections, placed.sheetId);
  if (!sheet) return null;
  const rawOf = (closet: Closet) => host.closets?.find((raw) => raw.id === closet.id);
  const sheets = host.sections.flatMap((section) => section.sheets);
  const shown: Shown[] = peers.flatMap((closet) => {
    const raw = rawOf(closet);
    // An outdoor enclosure on the floor counts too: the floor rule already picks among them, and with two on an open
    // garage deck every camera went to the first one (blind test 6 job 01 bug 1: 70 devices sent by hand).
    const here = closetPointOnSheet(raw, sheet, true);
    // One floor cut over two Sheets: a closet tagged on the other cut is on this plan too, at the same spot
    // on the page. South Amboy's IDF 1 tag on B02 took all 53 Devices there from the MDF tagged on B01 (Nov 9 audit).
    const across = !here && raw && (!raw.kind || raw.kind === "room") ? closetSpotOnCut(sheets, raw, sheet) : null;
    const at = here ?? (across ? { ...across, tag: true as const } : null);
    return at ? [{ closet, at }] : [];
  });
  // A floor with no closet of its own: the closets show where their tags sit on the stacked plan of their floor, so
  // each half of a floor runs to the closet under that half (blind test 6 job 02: every C2 Device, west and east, went
  // to C1W.TR, and 49 were sent to C1E.TR by hand).
  if (shown.length === 0 && sheet.buildingFloor !== first.buildingFloor) {
    for (const closet of peers) {
      const raw = rawOf(closet);
      const at = raw && (!raw.kind || raw.kind === "room" || raw.kind === "outdoor") ? closetSpotOnStack(sheets, raw, sheet) : null;
      if (at) shown.push({ closet, at: { ...at, tag: true as const } });
    }
  }
  if (shown.length === 0) return null;
  if (shown.length === 1) return { closet: shown[0]!.closet, reason: "nearest" };
  // Shown only by home runs' ends (no closet tag on the plan): the floor's first closet, as before.
  const tagged = shown.filter((item) => item.at.tag);
  if (tagged.length === 0) return null;
  const id = device.id;
  const run = id ? (sheet.pathways ?? []).find((item) => item.kind === "homeRun" && item.deviceIds.includes(id) && !!item.toLabel?.trim()) : undefined;
  const byRun = run ? peers.find((closet) => { const raw = rawOf(closet); return !!raw && wordsName(raw, run.toLabel); }) : undefined;
  if (byRun) return { closet: byRun, reason: "nearest" };
  const byPanel = panelCloset(host, plan, device, seen);
  if (byPanel && peers.some((closet) => closet.id === byPanel.id)) return { closet: byPanel, reason: "nearest" };
  const cx = placed.xIn + placed.widthIn / 2;
  const cy = placed.yIn + placed.heightIn / 2;
  const far = (item: Shown) => Math.hypot(item.at.xIn - cx, item.at.yIn - cy);
  // A closet shown by a home run's end counts where the run ends (bughunt 29): spotting IDF 1's tag on the
  // Sample School sent the MDF's own panel and main entry to IDF 1, the only tag on the Sheet.
  const near = [...shown].sort((a, b) => far(a) - far(b) || peers.indexOf(a.closet) - peers.indexOf(b.closet))[0]!;
  return { closet: near.closet, reason: "nearest" };
}

/** The closet of the panel a door's Panel field names: the panel's own pick, else where it sits. */
function panelCloset(host: PlanHost, plan: ClosetPlan, device: PlacedLike, seen: ReadonlySet<string>): Closet | null {
  const text = (device.fields?.panel ?? "").trim().toLowerCase();
  if (!text || !host.devices || !device.id || seen.has(device.id)) return null;
  const panel = devicesNamedLoosely(host.devices, text).find((item) => item.id !== device.id);
  if (!panel || panel.homeClosetId === NO_HOME_CLOSET) return null;
  // An ACP whose Panel field names its controller (a subpanel enclosure in an IDF) stays in its own closet.
  if ((device as Partial<Pick<Device, "blockId">>).blockId === "block-acp" && panel.blockId === "block-acp") return null;
  const own = panel.homeClosetId ? plan.closets.find((closet) => closet.id === panel.homeClosetId) : undefined;
  if (own) return own;
  return placedFloorHome(host, plan, panel, new Set([...seen, device.id]))?.closet ?? null;
}

const KIND_SYSTEM: Partial<Record<TypicalKind, RiserSystem>> = {
  door: "access",
  camera: "video",
  intercom: "intercom",
  av: "paging",
  network: "network",
  lens: "lens",
  clock: "clock",
  alarm: "intrusion",
};

/** What a Device's Category reads as. Null for things no cable runs to (furniture). */
/** A cellular booster (BDA, DAS) and its donor, domes and panel antennas. */
export const CELLULAR_WORDS = /cellular|cell signal|booster|\bbda\b|\bdas\b|antenna|wilson/i;

export function systemFromWords(words: string): RiserSystem | null {
  const text = words.toLowerCase();
  if (/furniture|chair|table|sofa/.test(text)) return null;
  // A cellular booster's antennas and panels are no system the riser draws: a "Panel Antenna" read as access control
  // (Northern Valley, hub job 106 gap 3).
  // A cellular gateway or router (Verkada GC31-E) carries cameras to the cloud, so it stays (Haledon, hub job 88 re-check).
  if (CELLULAR_WORDS.test(text) && !/gateway|router|modem|\bgc31\b/.test(text)) return null;
  // A solar power and LTE unit on a camera pole powers and carries the cameras (Camden gap 1).
  if (/camera|cctv|video|nvr|lpr|solar|gridless|sentry/.test(text)) return "video";
  if (/intercom|call station|aor/.test(text)) return "intercom";
  if (/\blens\b|lockdown|strobe|\bldb\b|\bats\b/.test(text)) return "lens";
  if (/clock/.test(text)) return "clock";
  if (/intrusion|burglar|alarm panel|alarm expander|siren/.test(text)) return "intrusion";
  if (/speaker|paging|page|horn|siren|amplifier|bogen/.test(text)) return "paging";
  if (/door|reader|contact|motion|button|rex|lock|acp|access|panel|keypad|alarm/.test(text)) return "access";
  if (/switch|wap|wi-?fi|access point|data|network|outlet|rack/.test(text)) return "network";
  return null;
}

export function deviceSystem(host: Pick<HomeHost, "stencil" | "typicals">, device: Device): RiserSystem | null {
  const typical = device.typical?.kind === "ref" ? findTypical(host.typicals, device.typical.typicalId) : undefined;
  // A 12/24 VDC horn on a relay (an AV-kind Typical) is no paging: it reads by its Block, else as the access system it signals for.
  const dcSignal = isDcSignalTypical(typical);
  const fromKind = typical && !dcSignal ? KIND_SYSTEM[typical.kind] : undefined;
  if (fromKind) return fromKind;
  const block = findBlock(host.stencil, device.blockId);
  // A camera pole holds cameras but no cable runs to it, as a hand-hole (bom-poles.ts).
  if (block?.figure === "cameraPole") return null;
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  // An intercom master station on PoE (IX-MV7-W) runs its CAT 6A home to the closet like the door station it answers:
  // EDC's OWNCS riser draws both (blind test 2 job 09 bug B1). Verkada's Wi-Fi iPad stays off the riser.
  if (category?.id === "desk-stations" && poeMasterStation(deviceField(device, "model"))) return "intercom";
  // A Block he made with no Category ("GW" on M4) reads by its Typical's title and subtitle too: "Wireless Lock Gateway" is
  // access, so the riser lists the gateway (bughunt 8). The Category still wins when it names a system.
  const read = systemFromWords(`${category?.id ?? ""} ${category?.name ?? ""} ${block?.name ?? ""}`) ?? (typical ? systemFromWords(`${typical.title} ${typical.subtitle ?? ""}`) : null);
  return dcSignal && (read === null || read === "paging") ? "access" : read;
}

/**
 * Head-end gear that lives inside the Closet (an ACP, a switch, an NVR): the
 * riser lists it in the Closet box, not as a field group.
 */
export function isHeadEnd(host: Pick<HomeHost, "stencil">, device: Device): boolean {
  if (systemHead(host, device)) return true;
  const block = findBlock(host.stencil, device.blockId);
  const category = block?.categoryId ? findCategory(host.stencil, block.categoryId) : undefined;
  const words = `${category?.id ?? ""} ${category?.name ?? ""}`.toLowerCase();
  return /\bacp\b|switches|\bswitch\b|\bnvr\b|controller/.test(words);
}

/** School-system gear that sits in the closet: the LENS head end and its expansions, the paging amplifier and adapter, the master clock. */
/** bp and be: the Verkada alarm panel and its expanders (Davion, 2026-11-02). */
export type SystemHead = "lens" | "amp" | "pa" | "mc" | "bp" | "be";

const HEAD_BLOCKS: Readonly<Record<string, SystemHead>> = {
  "block-lens-ip": "lens", "block-lens-2": "lens", "block-lens-3": "lens", "block-exp": "lens", "block-amp": "amp", "block-pa": "pa", "block-mc": "mc", "block-bp": "bp", "block-be": "be",
};
const HEAD_PREFIXES: Readonly<Record<string, SystemHead>> = { LENS: "lens", EXP: "lens", AMP: "amp", PA: "pa", MC: "mc", BP: "bp", BE: "be" };

/**
 * A Verkada BP32: the wireless alarm panel, 7.5 x 7.5 x 1.8 in, on PoE alone with its battery and LTE inside,
 * made to mount on a wall or ceiling out in the building (BP32 datasheet). It is the job's alarm panel but no
 * closet gear: no BP52 box on the closet wall, the riser or the Enclosure Schedule (Clifton access gap 3).
 */
export function isWallAlarmPanel(device: Device): boolean {
  return /^BP32\b/i.test(deviceField(device, "model").trim());
}

/** Which school-system head end a Device is, by its Block, else its tag prefix; null for field Devices (a BP32 among them). */
export function systemHead(host: Pick<HomeHost, "stencil">, device: Device): SystemHead | null {
  if (isWallAlarmPanel(device)) return null;
  const byBlock = HEAD_BLOCKS[device.blockId];
  if (byBlock) return byBlock;
  const series = findSeries(host.stencil, device.seriesId);
  const prefix = (series?.pieces.find((piece) => piece.kind === "text")?.value ?? "").toUpperCase();
  return HEAD_PREFIXES[prefix] ?? null;
}

/**
 * What a moved closet tag did to the home runs, in words for the toast: "30 Devices now run to IDF 9".
 * Empty when no Device changed closet. A Device runs to the closet nearest it on its plan, so moving a tag
 * can take every Device on the floor with it, and only the Closets panel's counts said so (hard walk 2026-11-10).
 */
export function rehomedWords(before: HomeHost, after: HomeHost): string {
  const was = new Map(before.devices.map((device) => [device.id, deviceHome(before, device as Device)?.closet.id ?? null] as const));
  const to = new Map<string, number>();
  for (const device of after.devices) {
    const home = deviceHome(after, device);
    if (!home || !was.has(device.id) || was.get(device.id) === home.closet.id) continue;
    to.set(home.closet.name, (to.get(home.closet.name) ?? 0) + 1);
  }
  return [...to].map(([name, count]) => `${count} ${count === 1 ? "Block now runs" : "Blocks now run"} to ${name}`).join(", ");
}

/**
 * The far end of a point-to-point radio link (Perth Amboy, hub job 151): of two radios that home to the same closet,
 * the one farther from it is out at the other building or pole. Ubiquiti and Cambium power each radio from
 * its own PoE adapter or injector on a 120 VAC outlet beside it (NS-5AC quick start: radio to the adapter's POE port,
 * the adapter's LAN port to the local network), and its data rides the link. So it runs no cable to the closet: its
 * cable ends at that adapter, a short run at its own building. Its mate is the radio it is aimed at (`device range
 * --aim`), else the radio aimed at it, else the nearest other radio on its plan. A radio he sent to a closet by hand,
 * or one whose mate homes to another closet (a pole enclosure with its own switch, as Paramus and Englewood), is
 * no far end. Gives the mate, or null.
 */
export function farEndRadio(host: Partial<Pick<HomeHost, "stencil" | "typicals" | "sections">> & Omit<ClosetSource, "devices"> & { readonly devices?: readonly unknown[] }, device: Device): Device | null {
  if (!host.stencil || !host.devices || !host.sections) return null;
  return farEnds(host as unknown as FarHost).get(device.id) ?? null;
}

type FarHost = Omit<ClosetSource, "devices"> & Pick<HomeHost, "stencil" | "typicals" | "sections"> & { readonly devices: readonly Device[]; readonly closets?: readonly LinkCloset[] };
type FarKept = { readonly parts: readonly unknown[]; readonly ends: Map<string, Device> };
const farKept = new WeakMap<readonly Device[], FarKept>();

function farEnds(host: FarHost): Map<string, Device> {
  const parts = [host.closets, host.sections, host.stencil, host.typicals, (host as { riser?: unknown }).riser];
  const hit = farKept.get(host.devices);
  if (hit && hit.parts.every((part, at) => part === parts[at])) return hit.ends;
  const ends = new Map<string, Device>();
  farKept.set(host.devices, { parts, ends });
  const radios = host.devices.filter((device) => device.placement.kind === "placed" && !isOffJob(device) && isRadioDevice(host, device));
  if (radios.length < 2) return ends;
  const plan = closetPlanOf(host);
  if (plan.closets.length === 0) return ends;
  const center = (device: Device) => (device.placement.kind === "placed" ? { x: device.placement.xIn + device.placement.widthIn / 2, y: device.placement.yIn + device.placement.heightIn / 2, sheetId: device.placement.sheetId } : null);
  const homeOf = (device: Device): Closet | null => {
    const own = device.homeClosetId ? plan.closets.find((closet) => closet.id === device.homeClosetId) : undefined;
    return own ?? placedFloorHome(host, plan, device)?.closet ?? null;
  };
  const pinnedTo = (device: Device): Closet | undefined => (device.homeClosetId && device.homeClosetId !== NO_HOME_CLOSET ? plan.closets.find((closet) => closet.id === device.homeClosetId) : undefined);
  for (const radio of radios) {
    // Sent to a closet by hand: a near end. Sent to no closet (`--closet none`): a far end only by its pinned mate below.
    if (radio.homeClosetId && radio.homeClosetId !== NO_HOME_CLOSET) continue;
    const noHome = radio.homeClosetId === NO_HOME_CLOSET;
    const at = center(radio)!;
    const aimed = radios.find((other) => other.id !== radio.id && other.id === radio.range?.linkTo);
    const aimedHere = radios.find((other) => other.id !== radio.id && other.range?.linkTo === radio.id);
    const near = radios.filter((other) => other.id !== radio.id && center(other)!.sheetId === at.sheetId).sort((p, q) => Math.hypot(center(p)!.x - at.x, center(p)!.y - at.y) - Math.hypot(center(q)!.x - at.x, center(q)!.y - at.y))[0];
    const mate = aimed ?? aimedHere ?? near;
    if (!mate) continue;
    const there = center(mate)!;
    const sheet = sheetIn(host.sections, at.sheetId);
    const spotOf = (closet: Closet) => (sheet && there.sheetId === at.sheetId ? closetPointOnSheet(host.closets?.find((raw) => raw.id === closet.id), sheet) : null);
    const farther = (spot: { xIn: number; yIn: number }) => Math.hypot(at.x - spot.xIn, at.y - spot.yIn) > Math.hypot(there.x - spot.xIn, there.y - spot.yIn) + 0.01;
    if (pinnedLinkFar(host, radio, mate, aimed === mate || aimedHere === mate, noHome, pinnedTo(mate), homeOf, spotOf, farther)) {
      ends.set(radio.id, mate);
      continue;
    }
    if (noHome) continue;
    const closet = homeOf(radio);
    if (!closet || homeOf(mate)?.id !== closet.id) continue;
    const spot = spotOf(closet);
    const far = spot ? farther(spot) : sameBuilding(closet.building, deviceBuilding(host, mate)) && !sameBuilding(closet.building, deviceBuilding(host, radio));
    if (far) ends.set(radio.id, mate);
  }
  return ends;
}

/**
 * A link whose near radio he sent to a closet by hand (blind test set 9 job 04: PTP-1-01 to FM TR3 from the zone plan
 * FM-E001, aimed at the gate radio PTP-1-03 some 300 ft out; the real design FM-E102 puts the gate cameras on new
 * bridges). The pin says which end is near, so the radio aimed with it is the far end, powered at its own spot, when
 * it is sent to no closet or would home in the same building. Not when the pinned closet is a pole or outdoor box
 * (that end has its own switch, as Paramus and Englewood), nor when the closet's spot on the plan sits nearer to it.
 */
function pinnedLinkFar(
  host: FarHost,
  radio: Device,
  mate: Device,
  linked: boolean,
  noHome: boolean,
  closet: Closet | undefined,
  homeOf: (device: Device) => Closet | null,
  spotOf: (closet: Closet) => { xIn: number; yIn: number } | null,
  farther: (spot: { xIn: number; yIn: number }) => boolean,
): boolean {
  if (!linked || !closet || closet.pole) return false;
  if (mate.homeClosetId === NO_HOME_CLOSET) return false;
  const raw = host.closets?.find((one) => one.id === closet.id);
  if (raw?.kind === "pole" || raw?.kind === "outdoor") return false;
  if (!noHome) {
    const own = homeOf(radio);
    if (own && !sameBuilding(own.building, closet.building)) return false;
  }
  const spot = spotOf(closet);
  return spot ? farther(spot) : true;
}
