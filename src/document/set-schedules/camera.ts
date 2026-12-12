import { floorLabel } from "../floor-label.ts";
import { isIlluminatorDevice } from "../illuminator.ts";
import { closetsOf } from "../links/types.ts";
import { typicalIsOutdoor } from "../plan-symbols.ts";
import { partQty, type Typical } from "../typicals.ts";
import type { Device } from "../device.ts";
import { deviceField } from "../device.ts";
import { bareMountFeet } from "../systems/clock-heights.ts";

/**
 * Location words for a spot out in the weather, under a roof or not: a portico, canopy, soffit, exterior wall, or the
 * building's own face or corner. "Building Face, West (Cafeteria)" and "Building Corner, Northwest (Gym)" name the outside
 * wall by the room behind it: the security consultant's TY111A/B and TY113A hang those 360 heads on the building faces
 * (blind test 8 job 02 bug B6: three of them priced as indoor cameras, the room word winning).
 */
const OUT_IN_THE_WEATHER = /\b(portico|canopy|overhang|soffit|exterior|outdoors?|outside|parking|light pole|pole|fa[cç]ade|building (?:face|faces|corner|corners|side|sides|wall|walls|perimeter))\b/i;
/**
 * A Location that names a room or says inside: the camera is indoors whatever its model is rated for. EDC hangs
 * outdoor-rated domes inside too: Del Campo's WV-S25500-V3LN went on eight warehouse trusses and five outside walls
 * (blind test 03, EDC's Scope of Work: "CAM-01 to CAM-08 are inside warehouse"). Weather words win over these.
 * A store's rooms are inside too: Drinq Linq's "Retail Area", "Bar Seating Area" and "Wine Cellar Display" printed
 * Outdoor (blind test 2, job 04 bug 1; EDC's calculator counts 16 indoor cameras on that floor).
 */
export const INDOORS = /\b(inside|interior|indoors?|warehouse|office|hall(way)?|corridor|class ?room|lobby|vestibule|gym(nasium)?|cafeteria|library|stair(well|way|s)?|closet|rest ?room|bathroom|locker|kitchen|room|suite|lab|auditorium|mezzanine|freezer|cooler|truss|retail|store|shop|sales|aisles?|registers?|checkout|bar|seating|dining|cellar|display|basement|storage|stock ?room)\b/i;

/** In/Out: the Location first (weather words, then room words), else the Typical's own kind. */
export function inOutWord(location: string, typicalOutdoor: boolean): "Outdoor" | "Indoor" {
  if (OUT_IN_THE_WEATHER.test(location)) return "Outdoor";
  // An outdoor Typical whose Location names a room only in brackets ("North wall (Gym)") hangs outside that room: the
  // brackets say where on the building, so the Typical's mount wins (blind test 8 job 02 bug B6).
  if (typicalOutdoor && /\(.*\)/.test(location) && !INDOORS.test(location.replace(/\([^)]*\)/g, " "))) return "Outdoor";
  if (INDOORS.test(location)) return "Indoor";
  return typicalOutdoor ? "Outdoor" : "Indoor";
}
import { lensRange } from "../typical-gen/camera-lens.ts";
import { DEFAULT_HEADING_DEG, headHeadingsDeg, normalizeHeading, purposeOf, viewAngleDeg } from "../view-cone.ts";
import { floorReachM } from "../view-cone-geometry.ts";
import { cameraOptics } from "../view-cone-resolve.ts";
import { bubbleCableText, byFloorThenTag, categoryIdOf, homeRuns, homeText, locationOf, sheetOf, typicalOf, typicalText, type SetColumn, type SetScheduleHost, type SetTable } from "./table.ts";
import { closetText, homeClosetOf, runClosetOf } from "./where.ts";
import { runsOfDevice as linkRunsOf } from "../links/resolve.ts";

/**
 * The Camera Schedule as the set prints it: one row per camera, by floor.
 * The camera model comes from its Typical (Device -> Typical -> camera part),
 * the lens figures and reach from the same table the view cones use
 * (docs/spec/v2/view-cones.md), and the switch and port from the
 * Patching Schedule's own fields, so the two never disagree.
 */

const FT_PER_M = 3.28084;

/**
 * SE-011 SEC-N01's columns, left to right, with the lens columns Isaiah asked
 * for after them (view-cones.md). Surface, ceiling and wall type are left off:
 * nothing in the model knows them yet.
 */
const COLUMNS: readonly SetColumn[] = [
  { key: "tag", header: "Block Name", weight: 0.9, edit: { kind: "field", field: "tag" }, align: "center" },
  { key: "floor", header: "Floor", weight: 0.45, align: "center" },
  { key: "location", header: "Location", weight: 1.3, edit: { kind: "field", field: "location" }, align: "center" },
  { key: "type", header: "Camera Type", weight: 1.4, align: "center" },
  { key: "description", header: "Block Description", weight: 1.3, edit: { kind: "field", field: "description" } },
  { key: "inOut", header: "In/Out", weight: 0.5, align: "center" },
  // SE-011 N01's mounting columns (Isaiah, 2026-10-02): typed, else read off the mount.
  { key: "surface", header: "Surface", weight: 0.6, edit: { kind: "field", field: "surface" }, align: "center" },
  { key: "ceilingType", header: "Ceiling Type", weight: 0.8, edit: { kind: "field", field: "ceilingType" }, align: "center" },
  { key: "wallType", header: "Wall Type", weight: 0.7, edit: { kind: "field", field: "wallType" }, align: "center" },
  { key: "installation", header: "Installation", weight: 1.3, align: "center" },
  { key: "cables", header: "Cables", weight: 0.6, edit: { kind: "link", field: "cable" }, align: "center" },
  { key: "maker", header: "Manufacturer", weight: 0.9, align: "center" },
  { key: "part", header: "Camera Part Number", weight: 1.1, align: "center" },
  { key: "part1", header: "Part Number 1", weight: 0.9, align: "center" },
  { key: "part2", header: "Part Number 2", weight: 0.9, align: "center" },
  // Only when a camera has a third mount part: the corner mount under an arm and pendant cap (Varisco gap 9).
  { key: "part3", header: "Part Number 3", weight: 0.9, align: "center" },
  { key: "detail", header: "Installation Detail", weight: 0.9, edit: { kind: "link", field: "typical" }, align: "center" },
  { key: "termination", header: "Termination Location", weight: 1.4, align: "center" },
  { key: "mount", header: "Mount Height", weight: 0.7, edit: { kind: "field", field: "mountHeight" }, align: "center" },
  { key: "lens", header: "Lens (H)", weight: 0.9, align: "center" },
  { key: "angle", header: "View Angle", weight: 0.5, align: "center" },
  { key: "heading", header: "Heading", weight: 0.6, align: "center" },
  { key: "purpose", header: "Purpose", weight: 0.75, align: "center" },
  { key: "reach", header: "Reach", weight: 0.55, align: "center" },
  // VA 28 05 00, 1.6.F.2: each camera row gives its floor plan Sheet and its standard detail (Nov 10). Last, as on the Cable Schedule, so SE-011's column order stands.
  { key: "sheet", header: "Page", weight: 0.45, align: "center" },
  // No IP column: EDC never assigns camera IPs (Isaiah, 2026-10-02). The
  // Patching Schedule still keeps the IP field for a job that has them.
];

/**
 * Makers by their model numbers' shape, for a camera model typed on a Typical drawn for another maker (Brandywine,
 * hub job 160 gap 2: EN-CDUM-008a typed on the generic C Block printed "Axis" and bought 38 Axis TP3202 mount kits).
 */
const MODEL_MAKERS: readonly (readonly [RegExp, string])[] = [
  [/^EN-[A-Z]{2,6}-/i, "Eagle Eye Networks"],
  [/^(?:WV|DG|WJ)-/i, "i-PRO"],
  [/^(?:XN[A-Z]|QN[A-Z]|PN[A-Z]|TN[A-Z]|ANV|HCV)-/i, "Hanwha Vision"],
  [/^C[A-Z]\d{2}(?:-|$)/i, "Verkada"],
  [/^[MPQF]\d{4}(?:-|$)/i, "Axis"],
  // A reader typed by its HID model alone ("Signo 40"): HID Signo Reader Install Guide PLT-03704 (component-primer.md).
  [/^Signo\b/i, "HID"],
];
export function makerOfModel(model: string): string | undefined {
  const typed = model.trim();
  return MODEL_MAKERS.find(([shape]) => shape.test(typed))?.[1];
}

/** The typed model's maker when it is not the drawn maker ("Hanwha Vision" on a Hanwha row stays "Hanwha"). */
function typedMaker(model: string, drawn: string): string {
  const maker = makerOfModel(model);
  const first = drawn.trim().split(" ")[0]!.toLowerCase();
  return maker && !(first && maker.toLowerCase().startsWith(first)) ? maker : "";
}

export function isCamera(host: SetScheduleHost, device: Device): boolean {
  // An IR illuminator on a Cameras Block is still no camera (KAL-612 fixes 173 item 2).
  return categoryIdOf(host, device) === "cameras" && !isIlluminatorDevice(host.stencil.blocks.find((block) => block.id === device.blockId), typicalOf(host, device));
}

export function cameraDevices(host: SetScheduleHost): Device[] {
  return host.devices.filter((device) => isCamera(host, device));
}

function num(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * A typed Mount Height as the cell prints it: a bare number is feet, as Plot reads it for the cone and the pole climb
 * (cameraMountIn), so "12" prints "12 ft" beside the other rows' "20 ft" (blind test 5 job 01, Red Bank round 8 bug 2).
 * Words he typed with a unit ("12'-0\"", "3.5 m") stay as typed.
 */
export function mountHeightWords(typed: string): string {
  const feet = bareMountFeet(typed);
  return feet !== null ? `${feet} ft` : typed;
}

/** What the lens, angle, heading, purpose and reach cells say for one camera. */
export function cameraView(host: SetScheduleHost, device: Device): { model: string; lens: string; angle: string; heading: string; purpose: string; reach: string; mount: string } {
  const optics = cameraOptics(host, device);
  const typed = deviceField(device, "model");
  const mountTyped = mountHeightWords(deviceField(device, "mountHeight"));
  const aim = device.view?.headingDeg ?? device.rotationDeg;
  const heading = aim === undefined ? "" : `${normalizeHeading(Math.round(aim))}°`;
  if (optics.kind !== "lens") {
    const model = optics.kind === "noLens" ? optics.product : typed;
    return { model, lens: optics.kind === "noLens" ? "No lens figures" : "", angle: "", heading, purpose: "", reach: "", mount: mountTyped };
  }
  const { wide, tele } = lensRange(optics.lens);
  const lens = optics.lens.layout === "fisheye" ? "360° fisheye" : wide === tele ? `${num(wide)}°` : `${num(tele)}° to ${num(wide)}°`;
  const heads = (optics.lens.sensors ?? 1) > 1 ? ` x ${optics.lens.sensors}` : "";
  const angle = viewAngleDeg(optics.lens, device.view);
  const purpose = purposeOf(device.view?.purpose);
  const reachM = floorReachM(optics.lens, angle, purpose.pxPerM, optics.heightM);
  const mount = mountTyped || (optics.heightM ? `${num(optics.heightM * FT_PER_M)} ft` : "");
  return {
    model: optics.product,
    lens: `${lens}${heads}`,
    angle: optics.lens.layout === "fisheye" ? "" : `${num(angle)}°`,
    // Heads he aimed one by one print each heading, in head order (YMCA Camp Mason 6).
    heading: device.view?.headOffsetsDeg && optics.lens.layout === "heads"
      ? headHeadingsDeg(optics.lens, { ...device.view, headingDeg: aim }).map((d) => `${normalizeHeading(Math.round(d))}°`).join(", ")
      : heading || `${DEFAULT_HEADING_DEG}°`,
    purpose: purpose.label,
    reach: reachM > 0 ? `${Math.round(reachM * FT_PER_M)} ft` : "Too high",
    mount,
  };
}

export function switchPortText(device: Device): string {
  const { switch: name, switchPort } = device.patch;
  if (name && switchPort) return `${name} / ${switchPort}`;
  return name || (switchPort ? `Port ${switchPort}` : "");
}


/** Camera type, installation and the parts, from the Typical's key list and wiring. */
/** SE-011's Camera Type words: Fixed, Multisensor, PTZ, Fisheye, read off the Typical's own words. */
export function cameraTypeWord(words: string): string {
  if (/fish ?eye|360/i.test(words)) return "Fisheye";
  // Verkada's CY53-E: two lenses on one housing. One word as the others, never the Typical's whole title (Davion, 2026-11-02).
  if (/dual[- ]?(sensor|lens)/i.test(words)) return "Dual-sensor";
  if (/multi|180|panoram/i.test(words)) return "Multisensor";
  if (/\bptz\b|pan[- ]tilt/i.test(words)) return "PTZ";
  if (/fixed|dome|bullet|turret|box/i.test(words)) return "Fixed";
  return "";
}

/** "Mini-Dome Camera": the camera's form, the words after its type, with "Camera" on. */
function formWords(words: string): string {
  const form = /(mini-?dome|dome|bullet|turret|box|fisheye|panoramic)/i.exec(words)?.[1];
  if (!form) return "";
  const word = form.replace(/^mini-?dome$/i, "Mini-Dome").replace(/^\w/, (c) => c.toUpperCase());
  return /180/.test(words) ? `${word} 180° Camera` : `${word} Camera`;
}

/** SE-011's Installation: Surface, Recessed, Pendant or Wall, read off the mount. */
function installationWord(words: string): string {
  // i-PRO calls its in-ceiling bracket "Embedded" (WV-QEM500-W): Calvary's fisheye on one read "Wall" off the word bracket.
  if (/recess|flush|in-?ceiling|embedded/i.test(words)) return "Recessed";
  if (/pendant|pendent/i.test(words)) return "Pendant";
  if (/pole/i.test(words)) return "Pole";
  // i-PRO's base brackets (WV-QJB501-W, WV-QJB502A-W) hang a dome on a ceiling's face: a wall Typical says so by its views
  // first. Del Campo's S32402 on N40 printed "Wall" under a ceiling Typical (blind test 03 gap 3).
  if (/base bracket/i.test(words) && !/wall|arm|corner/i.test(words)) return "Surface";
  if (/wall|arm|bracket|corner/i.test(words)) return "Wall";
  if (/surface|ceiling/i.test(words)) return "Surface";
  // A dome on a junction box hangs on the ceiling or soffit's face (Varisco's CJBOX domes printed a blank).
  if (/junction box|j-?box|soffit/i.test(words)) return "Surface";
  return "";
}

/** Mounts a Typical's views draw on a wall: a box in or on the wall, or a wall arm. */
const WALL_VIEWS: ReadonlySet<string> = new Set(["recessedWall", "surfaceWall", "wallArm"]);

/** True when every view of the Typical draws the camera on a wall (Rock Center P3's wall arm and the mounts built on it). */
function onWallViews(typical: Typical | null): boolean {
  const context = typical?.wiring?.context;
  const views = context?.kind === "ceiling" ? (context.views ?? []) : [];
  return views.length > 0 && views.every((view) => WALL_VIEWS.has(view.mount));
}

/** The words after a detail title's dash: "Pendant" in "Verkada Multisensor – Pendant". */
function mountWords(subtitle: string): string {
  return /[–-]\s*([^–-]+)$/.exec(subtitle)?.[1] ?? "";
}

/** The words before a detail title's en dash, the camera's own: "Verkada Dual-Sensor" in "Verkada Dual-Sensor – Wall Junction Box", so a mount's "Box" never reads as a box camera. */
function cameraHalf(subtitle: string): string {
  return subtitle.split(" – ")[0] ?? subtitle;
}

function hardwareOf(host: SetScheduleHost, device: Device): { type: string; form: string; installation: string; maker: string; part: string; part1: string; part2: string; part3: string; inOut: string; home: string } {
  const typical = typicalOf(host, device);
  // A drawn row kept at qty 0 ("(not used)": the Ditek surge EDC's Verkada jobs never buy) is no part to install:
  // the Bill of Materials leaves it off, so the schedule does too (bughunt nov17: Q1 listed DTK-MRJPOES).
  const keyed = [...(typical?.parts ?? [])].filter((part) => partQty(part) > 0).sort((a, b) => a.key - b.key);
  const [first, second, third] = keyed;
  const mount = typical?.wiring?.parts.find((part) => part.kind === "mountKit");
  const words = `${typical?.title ?? ""} ${typical?.subtitle ?? ""} ${typical?.cableLabelRule ?? ""}`;
  const outdoor = typicalIsOutdoor(typical);
  const run = homeRuns(typical)[0];
  const garageSurface = surfaceInGarage(host, device, typical);
  return {
    type: cameraTypeWord(`${typical?.subtitle ?? ""} ${first?.description ?? ""}`),
    // A camera with no dome or bullet in its words (Verkada's CH53-E) takes the catalog's own name, "Multisensor Camera" (UI audit 13).
    form: formWords(`${cameraHalf(typical?.subtitle ?? "")} ${first?.description ?? ""}`) || (/camera$/i.test(first?.description ?? "") ? first!.description : ""),
    // A detail with no mount kit says its mount in its title ("Verkada Multisensor – Pendant").
    // A pole detail hangs its dome from a pendant on an arm; the camera is still on a pole (bughunt 14).
    installation:
      (garageSurface ? "Surface" : "") ||
      (/\bpole\b/i.test(mountWords(typical?.subtitle ?? "")) ? "Pole" : "") ||
      // A pendant cap on a wall arm, or a camera on a wall box, is on the wall: its views say so (Davion, 2026-11-02).
      (onWallViews(typical) ? "Wall" : "") ||
      installationWord(`${mount?.label ?? ""} ${second?.description ?? ""}`) ||
      installationWord(mountWords(typical?.subtitle ?? "")) ||
      mount?.label ||
      (/mount|bracket|arm|pendant|cap|box/i.test(second?.description ?? "") ? second!.description : ""),
    maker: first?.maker ?? "",
    part: first?.partNumber ?? "",
    part1: garageSurface && TILE_MOUNTS.has((second?.partNumber ?? "").toUpperCase()) ? "" : second?.partNumber ?? "",
    part2: third?.partNumber ?? "",
    part3: keyed.slice(3).map((row) => row.partNumber.trim()).filter(Boolean).join(", "),
    // The Location says where the camera is before the Typical does: an indoor detail under a portico is out in the
    // weather (Harrington Park gap 6), and an outdoor dome in a warehouse is indoors (Del Campo, blind test 03).
    inOut: typical ? inOutWord(deviceField(device, "location"), outdoor) : "",
    home: homeText(run?.home),
  };
}

/**
 * Where the camera lands, as Schneider prints it: the closet ("IT Room
 * (C-10)"). The closet its cable lands in, else the camera's home closet;
 * with no closets yet, its switch and port, else where its Typical sends it.
 */
function terminationText(host: SetScheduleHost, device: Device, home: string): string {
  const landed = linkRunsOf(host, device.id).map((run) => runClosetOf(host, run)).find(Boolean);
  const closet = landed ?? homeClosetOf(host, device);
  return closet ? closetText(closet, closetsOf(host)) : switchPortText(device) || home;
}

/**
 * SE-011's Ceiling Type words (Acoustical, Concrete Slab, Gypsum), when the
 * Typical itself names its ceiling: a tile clip or lay-in tile, a slab mount,
 * a gypsum or hard-lid ceiling. A Typical that names none leaves the cell for
 * him to type (2026-10-02: no guessing; UI audit 14).
 */
export function ceilingTypeWord(words: string): string {
  const found = [
    (/lay-?in|ceiling tile|\btile\b|t-?bar|acoustic(al)? (tile|ceiling)|drop ceiling|suspended ceiling/i.test(words) || /\bACT\b/.test(words)) && "Acoustical",
    /\bslab\b|concrete (ceiling|deck)|deck mount/i.test(words) && "Concrete Slab",
    /gypsum|hard ?lid|drywall|sheetrock/i.test(words) && "Gypsum",
  ].filter((word): word is string => Boolean(word));
  // A Typical that names two ceilings (tile and hard lid views) does not pick one for him.
  return found.length === 1 ? found[0]! : "";
}

/**
 * The Wall Type words (Concrete, Masonry, Gypsum), when the Typical itself
 * names its wall in its titles, mounts or notes. As with the ceiling, a
 * Typical that names none, or two, leaves the cell for him to type.
 */
export function wallTypeWord(words: string): string {
  const found = [
    /concrete (surface )?wall|cast-in-place/i.test(words) && "Concrete",
    /\bcmu\b|masonry|brick|concrete block|block wall|stone wall/i.test(words) && "Masonry",
    /gypsum|drywall|sheetrock|stud wall/i.test(words) && "Gypsum",
  ].filter((word): word is string => Boolean(word));
  return found.length === 1 ? found[0]! : "";
}

/**
 * Every word a camera's Typical says about its mount: titles, the mount parts, the notes, and the words its views
 * draw on the surface. N42 draws P3's "Stone Wall" but its row left Wall Type blank (Del Campo, blind test 03 round 4,
 * gap 8); Schneider fills Wall Type for his P3 cameras (SE-011 SEC-N01, page 90, C-1-01: "Stone").
 */
function typicalMountWords(host: SetScheduleHost, device: Device): string {
  const typical = typicalOf(host, device);
  if (!typical) return "";
  const mounts = (typical.wiring?.parts ?? []).filter((part) => part.kind === "mountKit").map((part) => part.label ?? "");
  const context = typical.wiring?.context;
  const surfaces = context?.kind === "ceiling" ? (context.views ?? []).map((view) => view.surfaceLabel ?? "") : [];
  return [typical.title, typical.subtitle, ...mounts, ...typical.parts.slice(1).map((part) => part.description), ...typical.notes, ...surfaces].join(" ");
}

/**
 * Recessed mounts whose maker's own words say they go into a ceiling tile, so the camera sits
 * in an Acoustical ceiling (UI audit 15). Only these; any other mount still leaves the cell blank.
 * - Axis TP3202: "single-screw ceiling attachment design ... without having to remove the ceiling tile"
 *   (Axis product text, as carried by ADI, read 2026-10-07).
 * - Verkada ACC-MNT-REC-2: ceiling "up to 50 mm thick", cut with a knife, and the mount "clamps to the
 *   drop ceiling" (Verkada install guide, docs.verkada.com/docs/Verkada-ACC-MNT-REC-2-install-guide-es.pdf, read 2026-10-07).
 */
export const TILE_MOUNTS: ReadonlySet<string> = new Set(["TP3202", "ACC-MNT-REC-2"]);

/**
 * A garage camera on a "Recessed or Surface Ceiling" Typical goes on the surface (bughunt 19): the
 * recessed mount clamps to a ceiling tile, and a garage's ceiling is the concrete deck. Its row reads
 * Surface with no tile mount, and the Bill of Materials buys no tile mount for it.
 */
export function surfaceInGarage(host: SetScheduleHost, device: Device, typical: Typical | null = typicalOf(host, device)): boolean {
  return !!typical && /\bor surface\b/i.test(typical.subtitle) && (inGarage(host, device) || inOpenStructure(host, device));
}

/** "Acoustical" when the Typical's mount is a recessed mount made for a ceiling tile; else blank. */
export function mountCeilingWord(host: SetScheduleHost, device: Device): string {
  const typical = typicalOf(host, device);
  if (!typical) return "";
  const parts = [...typical.parts.map((part) => part.partNumber), ...(typical.wiring?.parts ?? []).filter((part) => part.kind === "mountKit").map((part) => part.productId)];
  return parts.some((part) => TILE_MOUNTS.has((part ?? "").trim().toUpperCase())) ? "Acoustical" : "";
}

/**
 * A camera in a parking garage (bughunt 18, made by Claude): its location, its room or its plan's title says
 * garage, parking, car park or ramp. A garage's ceiling is the concrete deck of the level above, so a tile
 * mount's "Acoustical" guess is wrong there; it reads Concrete Slab instead.
 */
const GARAGE = /\b(garage|parking|car ?park|ramp)\b/i;
export function inGarage(host: SetScheduleHost, device: Device): boolean {
  const sheetId = device.placement.kind === "placed" ? device.placement.sheetId : "";
  const sheet = host.sections.flatMap((section) => section.sheets).find((one) => one.id === sheetId);
  return GARAGE.test(`${deviceField(device, "location")} ${locationOf(device, host)} ${sheet?.titleBlock.drawingTitle ?? sheet?.name ?? ""}`);
}

/**
 * A camera in a warehouse or on a production floor (bughunt 21, made by Claude): its location or its room
 * says so. Those rooms have no drop ceiling; the camera hangs under the roof deck, which plans call
 * "open to structure". A tile mount's "Acoustical" guess is wrong there, as in a garage.
 */
const OPEN_STRUCTURE = /\b(warehouse|production|manufacturing|factory|shop floor|plant floor|loading dock|hangar)\b/i;
/** Location words for a spot outside the building's walls: no roof deck over it, whatever the room beside it is. */
const OUTSIDE = /\b(canopy|overhang|soffit|exterior|outdoors?|outside)\b/i;
export function inOpenStructure(host: SetScheduleHost, device: Device): boolean {
  // "Exterior, loading dock canopy" is under the canopy, not under the warehouse's deck (Del Campo, blind test 03 round 4, gap 7).
  if (OUTSIDE.test(deviceField(device, "location"))) return false;
  return OPEN_STRUCTURE.test(`${deviceField(device, "location")} ${locationOf(device, host)}`);
}

/**
 * True when the Typical hangs the camera under an exterior soffit: a ceiling view whose caption or surface words
 * say soffit (P4, P10: "Surface Soffit Mounted - Exterior", surface "Exterior Soffit"; N19, N38). A soffit view
 * drawn on a window wall's head (Galaxy N6) is a wall view, so its row reads Wall and never comes here.
 */
function underSoffit(typical: Typical | null): boolean {
  const context = typical?.wiring?.context;
  const views = context?.kind === "ceiling" ? (context.views ?? []) : [];
  return views.length > 0 && views.every((view) => view.exterior && /soffit/i.test(`${view.caption} ${view.surfaceLabel ?? ""}`));
}

/**
 * Surface, Ceiling Type and Wall Type: what he typed, else what the mount
 * says. A recessed, pendant or surface mount is on a ceiling, a wall mount on
 * a wall, a pole mount on a pole; the other surface's type is then N/A, as SE-011 prints it.
 */
export function cameraMounting(host: SetScheduleHost, device: Device): [string, string, string] {
  const installation = hardwareOf(host, device).installation;
  const typed = (key: "surface" | "ceilingType" | "wallType"): string => deviceField(device, key).trim();
  // A pole is neither ceiling nor wall: both types are N/A (bughunt 14, ruled 2026-10-07).
  const surface = typed("surface") || (/recessed|pendant|surface/i.test(installation) ? "Ceiling" : /^pole$/i.test(installation) ? "Pole" : /wall/i.test(installation) ? "Wall" : "");
  const ceiling = typed("ceilingType") || (/^(wall|pole)$/i.test(surface) ? "N/A" : /^ceiling$/i.test(surface) ? (ceilingTypeWord(typicalMountWords(host, device)) || soffitCeiling(host, device) || garageCeiling(host, device)) : "");
  const wall = typed("wallType") || (/^(ceiling|pole)$/i.test(surface) ? "N/A" : /^wall$/i.test(surface) ? wallTypeWord(typicalMountWords(host, device)) : "");
  return [surface, ceiling, wall];
}

/**
 * A Typical that hangs the camera under an exterior soffit names its ceiling: the row reads "Exterior Soffit", the
 * words its detail draws on that face, and no room guess. Del Campo's fisheye at the loading dock canopy read "Open
 * to Structure" beside a P10 detail that says "Surface Soffit Mounted - Exterior" (blind test 03 round 4, gap 7).
 * Surface stays Ceiling: Schneider prints his P4 soffit camera as Ceiling (SE-011 SEC-N01, page 90, C-1-22).
 */
function soffitCeiling(host: SetScheduleHost, device: Device): string {
  return underSoffit(typicalOf(host, device)) ? "Exterior Soffit" : "";
}

/** The mount's ceiling guess, but Concrete Slab in a garage and Open to Structure in a warehouse. */
function garageCeiling(host: SetScheduleHost, device: Device): string {
  const word = mountCeilingWord(host, device);
  // The room decides even when the mount names no ceiling: a fisheye on a warehouse's deck printed a blank beside its domes (bughunt 28).
  return inGarage(host, device) ? "Concrete Slab" : inOpenStructure(host, device) ? "Open to Structure" : word;
}

export function cameraSchedule(host: SetScheduleHost): SetTable {
  // Schneider's camera lists are flat: floor, then device number.
  const rows = [...cameraDevices(host)].sort(byFloorThenTag).map((device) => {
    const view = cameraView(host, device);
    const gear = hardwareOf(host, device);
    return {
      deviceIds: [device.id],
      cells: [
        device.name,
        floorLabel(device.buildingFloor),
        locationOf(device, host),
        gear.type,
        device.description || gear.form,
        gear.inOut,
        ...cameraMounting(host, device),
        gear.installation,
        bubbleCableText(host, device),
        // A model typed from another maker takes that maker, as on the Bill of Materials (hub job 165 gap 2).
        typedMaker(deviceField(device, "model"), gear.maker) || gear.maker || view.model.trim().split(" ")[0] || "",
        // The Model he typed on the camera wins over its Typical's part (control sweep 2: it printed nowhere).
        deviceField(device, "model").trim() || gear.part || view.model.trim(),
        gear.part1,
        gear.part2,
        gear.part3,
        // SE-011 N01 prints the code alone ("N1"); the point schedule keeps "A1(SEC-L01)" (Schneider comparison, 2026-10-22).
        typicalText(host, device),
        terminationText(host, device, gear.home),
        view.mount,
        view.lens,
        view.angle,
        view.heading,
        view.purpose,
        view.reach,
        sheetOf(device),
      ],
    };
  });
  // SE-011 prints two part numbers; the third column shows only when a camera needs it.
  const at = COLUMNS.findIndex((column) => column.key === "part3");
  if (rows.some((row) => row.cells[at])) return { title: "Camera Schedule", columns: COLUMNS, groups: [{ heading: "", rows }], deviceList: true };
  const columns = COLUMNS.filter((_, k) => k !== at);
  return { title: "Camera Schedule", columns, groups: [{ heading: "", rows: rows.map((row) => ({ ...row, cells: row.cells.filter((_, k) => k !== at) })) }], deviceList: true };
}
