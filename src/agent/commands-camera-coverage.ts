import { cameraAreaCoverage, cameraSpots, insideRing, modelView, type PurposeFor } from "../document/camera-area.ts";
import { gapSpotOn, gapSpots, gapSpotWords, needsNoPole, newPolesFor, noPoleSetHolds, noPoleSpots, NO_POLE_SHARE, OVERLAP_TIMES, overlapOf, type GapSpot } from "../document/camera-gaps.ts";
import { planPlaces } from "../document/plan-places.ts";
import { sheetBoundaryRuns, sheetPlanWords } from "./plan-place-words.ts";
import { planEdge, ringText, type LotsApart, type PlanBoundary } from "../document/plan-boundary.ts";
import { cameraKinds, defaultLevel, levelName, levelOf, planSpots, sameCamera, type CameraKind } from "../document/camera-plan.ts";
import { planWalls } from "../document/view-cone-resolve.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { DORI_PURPOSES, purposeOf, type ViewPurpose } from "../document/view-cone.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import { uncoveredPlaces, type MustSeePlace } from "../document/camera-must-see.ts";
import { indoorDome, indoorFisheye } from "../document/camera-indoor-pick.ts";
import { fisheyeSwaps, type FisheyeSwap } from "../document/camera-fisheye-swap.ts";
import { cameraHangsOutdoor } from "../document/camera-counts.ts";
import { isCamera } from "../document/set-schedules/camera.ts";
import { garageSheet, roomKind } from "../document/camera-room-rules.ts";
import { floorVisitors, type FloorVisitors } from "../document/camera-floor-visitors.ts";
import { allSheets } from "../document/sheet.ts";
import { sheetCorridorRuns } from "./plan-ink.ts";
import { withTwins } from "./corridor-twins.ts";
import { areaRoomRow, roomsRow } from "./camera-rooms-row.ts";
import { arg, ArgsError, flag, num } from "./args.ts";
import { read, type Command } from "./command-types.ts";
import { findSheetRef } from "./refs.ts";

type Ring = { xIn: number; yIn: number }[];


/** --area: two corners (a rectangle) or an outline, Viewport inches, or the name of a room or area on the Sheet. */
function ringArg(text: string, sheet: Sheet): { ring: Ring; name?: string } {
  if (/[a-z]/i.test(text)) {
    const key = text.trim().toLowerCase();
    const areas = namedAreas(sheet);
    const found = areas.filter((one) => one.name.trim().toLowerCase() === key);
    if (found.length === 1) return { ring: found[0]!.ring, name: found[0]!.name };
    if (found.length > 1) throw new ArgsError(`${drawingNumber(sheet.id)} has ${found.length} rooms or areas named "${text}". Rename one, or give the outline in Viewport inches.`);
    const names = areas.map((one) => one.name);
    throw new ArgsError(`${drawingNumber(sheet.id)} has no room or area named "${text}". ${names.length ? `Its rooms and areas: ${names.join(", ")}.` : "It has none yet: outline one with plot sheet area add --name, or give the outline in Viewport inches."}`);
  }
  const points = text.trim().split(/\s+/).map((pair) => pair.split(",").map(Number));
  if (points.some((p) => p.length !== 2 || p.some((n) => !Number.isFinite(n)))) throw new ArgsError(`--area takes Viewport inches as "x,y x,y x,y", or a room or area name, not "${text}".`);
  const ring = points.map(([xIn, yIn]) => ({ xIn: xIn!, yIn: yIn! }));
  if (ring.length === 2) return { ring: [ring[0]!, { xIn: ring[1]!.xIn, yIn: ring[0]!.yIn }, ring[1]!, { xIn: ring[0]!.xIn, yIn: ring[1]!.yIn }] };
  if (ring.length < 3) throw new ArgsError('--area needs two corners or three points at least, like --area "10,2 20,8".');
  return { ring };
}

/** One suggested camera: where, on what, and the aim `device aim --deg` takes. */
const spotRow = (kind: CameraKind, spot: GapSpot) => ({ camera: kind.product, at: `${spot.at.xIn},${spot.at.yIn}`, on: gapSpotOn(spot), ...(allRound(kind) ? {} : { aimAt: `${spot.aimAt.xIn},${spot.aimAt.yIn}`, aimDeg: spot.aimDeg }), seesSqFt: spot.seesSqFt });
/** A multisensor or fisheye sees all round: no aim to give. */
const allRound = (kind: CameraKind): boolean => kind.sweepDeg >= 300;

const sqFt = (n: number): string => Math.round(n).toLocaleString("en-US");
const plural = (n: number, product: string): string => `${n} ${product}${n === 1 ? "" : "s"}`;

/** "on a new pole at 23.5,9.05", "on the wall at ... and 2 more spots under gapSpots". */
function gapWords(gaps: readonly GapSpot[]): string {
  if (gaps.length === 0) return "";
  const first = gapSpotWords(gaps[0]!);
  return gaps.length === 1 ? `, ${first}` : `, the first ${first}, the rest under "gapSpots"`;
}

/** The second hint: what the rest takes at this level, each kind alone, and the mix at the spots Plot found. */
function planWords(level: ViewPurpose, restSqFt: number, kinds: readonly CameraKind[], plan: { disc: CameraKind; spots: number; dome: CameraKind | null; domes: number; gaps: readonly GapSpot[] } | null): string {
  const at = `At ${levelName(level)}`;
  if (restSqFt <= 0) return `${at}, the cameras see the whole area.`;
  const alone = kinds.map((one) => `${plural(Math.max(1, Math.ceil(restSqFt / one.sqFtEach)), one.product)}${one.onJob ? "" : " (not on the job yet)"}`);
  const count = plan ? Math.max(plan.domes, plan.gaps.length) : 0;
  const where = plan && plan.gaps.length ? gapWords(plan.gaps) : ", such as from a building wall";
  const domes = plan?.dome && count > 0 ? `about ${plural(count, plan.dome.product)} aimed at the gaps${plan.spots > 0 ? " left" : ""}${where}` : "";
  // Each gap's dome stands at the gap's edge, aimed across it: the aim is part of the spot (camera-gaps.ts).
  const aim = plan && plan.gaps.length ? ` Aim each dome as "aimDeg" says, with plot device aim --deg.` : "";
  const mix = plan && plan.spots > 0 ? ` A mix: ${plural(plan.spots, plan.disc.product)} at the spots under "spots"${domes ? `, and ${domes}` : ""}.${aim} A hint only: check the spots on the plan.` : domes ? ` The gaps are small: ${domes}.${aim}` : "";
  return `${at}, the part no camera sees, about ${sqFt(restSqFt)} sq ft, takes ${alone.join(", or ")}, edge to edge.${mix}`;
}

/** Where the first extra camera for overlap goes: where one camera alone sees now. */
function spotsWords(more: readonly { kind: CameraKind; spots: readonly GapSpot[] }[]): string {
  const first = more.find((one) => one.spots.length > 0);
  if (!first) return "";
  return ` They go where one camera alone sees now: the first ${first.kind.product} ${gapSpotWords(first.spots[0]!, !allRound(first.kind))}, every spot under "more".`;
}

/** "with no new pole", "on 1 new pole", "on 2 new poles". */
const poleWords = (n: number): string => (n === 0 ? "with no new pole" : `on ${n} new pole${n === 1 ? "" : "s"}`);

/**
 * The overlap hint for an open area at Detect: views that add up to less than twice the area leave spots one camera sees.
 * The choices come fewest new poles first (camera-gaps.ts NO_POLE_SHARE), and each says how many new poles it takes.
 */
function overlapWords(timesOver: number, byTwo: number, more: { n: number; kind: CameraKind; spots: readonly GapSpot[]; next: readonly GapSpot[]; poles: number }[]): string {
  const now = `The cameras' views add up to about ${timesOver} times the area, and two cameras or more see ${byTwo}% of it.`;
  if (more.length === 0) return `${now} That is overlap enough for an open site.`;
  const takes = more.map((one) => `${one.n} more ${one.kind.product}${one.n === 1 ? "" : "s"}${one.kind.onJob ? "" : " (not on the job yet)"} ${poleWords(one.poles)}`).join(", or ");
  const why = more.length > 1 && more.some((one) => one.poles !== more[0]!.poles) ? " A spot on a building or a lot's light pole needs no pole, footing or trench, so it costs less: the choice with the fewest new poles comes first." : "";
  return `${now} An open site laid out with overlap, so a blocked camera leaves no blind spot, has views that add up to about ${OVERLAP_TIMES} times the area: that takes about ${takes}.${why}${spotsWords(more)}${nextWords(more)} A hint only.`;
}

/** Spots past the count that need no new pole, named so a spot that drops off the list says why (round 6 bug 2). */
const NEXT_SPOTS = 2;

/**
 * Why the spots under "nextSpots" are not in the choice: the overlap takes only so many, and gapSpots names them by the
 * biggest patch of ground one camera alone sees first.
 */
function nextWords(more: readonly { n: number; kind: CameraKind; next: readonly GapSpot[] }[]): string {
  const one = more.find((choice) => choice.next.length > 0);
  if (!one) return "";
  const spots = one.next.length === 1 ? "One more spot that needs" : "Two more spots that need";
  return ` ${spots} no new pole, under "nextSpots" (such as ${gapSpotOn(one.next[0]!)}), ${one.next.length === 1 ? "comes" : "come"} after: the overlap takes only ${plural(one.n, one.kind.product)}, named by the biggest patch one camera alone sees first. Swap one in if it suits the site better.`;
}

/**
 * The one line that says what to trace when the plan gives no closed site edge round the cameras (plan-boundary.ts):
 * which edge layers the plan has, if any, and the --area that measures a traced outline.
 */
function traceWords(edge: { layered: boolean; runs: readonly { layer: string }[] } | null, apart: LotsApart | null = null): string {
  const layers = [...new Set((edge?.runs ?? []).map((run) => run.layer.split("|").pop() ?? run.layer))].slice(0, 3);
  // Lots that hold the cameras but share no edge (a street between them) make no outline (plan-lots.ts).
  const why = apart
    ? `The cameras stand on ${apart.lots} lots of the plan's ${apart.layer.split("|").pop() ?? apart.layer} layer, but those lots don't join into one closed outline`
    : layers.length
    ? `The plan's ${layers.length === 1 ? `${layers[0]} layer draws` : `${layers.slice(0, -1).join(", ")} and ${layers[layers.length - 1]} layers draw`} site edges, but no one closed line holds every camera`
    : edge?.layered
      ? "The plan has no property line, parcel, limit of work or fence layer"
      : "The plan keeps no CAD layers, so Plot can't read the site's edge off it";
  return `${why}. Trace the site's edge: give --area its corners in Viewport inches, like --area "x,y x,y x,y".`;
}

/**
 * What a joined-lots outline may leave out, and what to check (blind test 5 job 01, Red Bank Marine Park, round 7 bug 1:
 * the edge Plot offered left out the great lawn, on a lot with no camera, and the strip along the avenue, and on it the
 * pole cameras read 100% with overlap enough, so a designer who trusted it dropped two cameras). Null for one closed line.
 */
function edgeCheck(found: PlanBoundary, perFt: number | null): string | null {
  if (!found.lots) return null;
  const left = found.left ?? [];
  const sqFt = perFt ? Math.round(left.reduce((sum, lot) => sum + lot.sqIn, 0) / (perFt * perFt)) : null;
  const lots = left.length
    ? ` It also leaves out ${left.length === 1 ? "1 lot that touches it and holds" : `${left.length} lots that touch it and hold`} no camera${sqFt !== null ? `, about ${sqFt.toLocaleString("en-US")} sq ft${left.length > 1 ? " in all" : ""}` : ""}, ${left.length > 1 ? "the biggest " : ""}at ${left[0]!.at.xIn},${left[0]!.at.yIn}.`
    : "";
  return `This outline follows lot lines, so it leaves out any street, sidewalk or curb parking past them.${lots} Check it against the scope: if the scope covers more, trace the site's edge with --area "x,y x,y x,y".`;
}

/** The site's edge the plan draws, offered as an area (plan-boundary.ts). */
function boundaryRow(found: PlanBoundary, job: string, sheet: string, perFt: number | null) {
  const layer = found.layer.split("|").pop() ?? found.layer;
  const sqFt = perFt ? Math.round(found.sqIn / (perFt * perFt)) : null;
  const site = found.siteLots ?? 0;
  const camLots = (found.lots ?? 0) - site;
  // A lot the plan lists as the job's own joins with no camera on it (plan-tax-lots.ts).
  const how = !found.lots
    ? `The plan's ${layer} layer draws a closed ${found.kind === "fence" ? "fence" : "line"} round every camera`
    : site
      ? `The cameras stand on ${plural(camLots, "lot")} of the plan's ${layer} layer. With ${`${site} more ${site === 1 ? "lot" : "lots"}`} the plan lists as this job's own, they make one closed outline`
      : `The cameras stand on ${found.lots} lots of the plan's ${layer} layer that touch, and together they make one closed outline`;
  const check = edgeCheck(found, perFt);
  return {
    layer,
    outline: ringText(found.ring),
    ...(sqFt !== null ? { sqFt } : {}),
    ...(found.lots ? { lots: found.lots } : {}),
    ...(site ? { siteLots: site } : {}),
    ...(found.left?.length ? { left: found.left.map((lot) => ({ at: `${lot.at.xIn},${lot.at.yIn}`, ...(perFt ? { sqFt: Math.round(lot.sqIn / (perFt * perFt)) } : {}) })) } : {}),
    hint: `${how}${sqFt !== null ? `, about ${sqFt.toLocaleString("en-US")} sq ft` : ""}.${check ? ` ${check}` : ""} Measure that area with plot camera coverage "${job}" ${sheet} --area plan.`,
  };
}

/** Most places listed under mustSee; the hint gives the full count. */
const MUST_SEE_MOST = 25;

/** The stairs, elevator lobbies and ways in on the Sheet that no camera covers, with the dome to put there. Null for none. */
function mustSeeRow(host: Parameters<typeof cameraSpots>[0], sheet: Sheet, ownSpots: ReturnType<typeof cameraSpots>, words: Parameters<typeof uncoveredPlaces>[3], job: string, visitors: FloorVisitors, garage = false, swaps: readonly FisheyeSwap[] = []) {
  // The floor's other Sheets lend their cameras: a lined-up Sheet's at their spot here, the rest by Location (fixes 118).
  const cameras = [...host.devices.filter((device) => isCamera(host as never, device)), ...visitors.cameras];
  const spots = [...ownSpots, ...visitors.spots];
  const places = uncoveredPlaces(sheet, cameras, spots, paperInPerFt(sheet) ? words : [], visitors.floor);
  // A job that hangs a fisheye inside is offered it in place of the dome in each vestibule and foyer (fixes 125).
  const fisheye = garage ? null : indoorFisheye(host);
  const swapWords = swaps.length ? ` In a vestibule or foyer, a fisheye (${fisheye}) on the ceiling sees the whole room: ${swaps.length === 1 ? `swap ${swaps[0]!.tag} in ${swaps[0]!.place} to it` : `swap the ${swaps.length} domes under fisheyeSwaps to it, the first ${swaps[0]!.tag} in ${swaps[0]!.place}`}, with plot device block.` : "";
  const swapRow = swaps.length ? { fisheyeSwaps: swaps.map((one) => ({ place: one.place, at: `${one.at.xIn},${one.at.yIn}`, tag: one.tag, camera: fisheye! })) } : {};
  if (places.length === 0) return swaps.length ? { ...swapRow, hint: `${swapWords.trim()} A hint only.` } : null;
  // The job's own dome, else any dome: the library's spare models are outdoor ones (camera-plan.ts LIBRARY).
  // Indoors, the dome the job hangs inside, not its outdoor one (camera-indoor-pick.ts, fixes 122); a garage keeps its first.
  const domes = cameraKinds(host as never, "observe", null).filter((one) => !allRound(one) && one.onJob);
  const inside = garage ? null : indoorDome(host, domes.map((one) => one.product));
  const domeName = inside ?? domes[0]?.product;
  const camera = domeName ?? "a dome";
  // A job that hangs a fisheye inside is offered it at stairs and ways in: the school bid hangs 30 there and in small rooms (fixes 122).
  const fisheyeFits = (place: MustSeePlace) => fisheye !== null && (place.kind === "stair" || place.kind === "entrance");
  const aim = (place: MustSeePlace): string | null => (place.turn ? `plot device aim "${job}" ${place.turn.tag} --deg ${place.turn.deg}` : null);
  const row = (place: MustSeePlace) => ({ place: place.name, kind: place.kind, at: `${place.at.xIn},${place.at.yIn}`, camera: domeName ?? "dome", ...(fisheyeFits(place) ? { or: { camera: fisheye! } } : {}), from: place.from === "area" ? "a room or area you named" : "the plan's words", ...(place.turn ? { faces: `${place.turn.tag}, ${place.turn.ft} ft away, faces away from it`, aim: aim(place)! } : {}) });
  const first = places[0]!;
  const none = places.length === 1 ? "1 here has no camera yet" : `${places.length} here have no camera yet`;
  // A camera beside the place whose view misses it: turning it may be all it takes (KAL-612 fixes 100, Galaxy job 03).
  const turned = places.find((place) => place.turn);
  const fisheyeWords = places.some(fisheyeFits) ? ` A fisheye (${fisheye}) on the ceiling sees a whole stair landing or vestibule: see or under each stair and way in.` : "";
  const turnWords = turned?.turn ? ` ${turned.turn.tag} stands ${turned.turn.ft} ft from ${turned.name} but faces away: if it is that place's camera, turn it with ${aim(turned)}.` : "";
  return {
    places: places.slice(0, MUST_SEE_MOST).map(row),
    ...swapRow,
    hint: `Each elevator lobby, ramp and way in gets a camera, and often each stair too: ${none}. The first is ${first.name}, at ${first.at.xIn},${first.at.yIn}. Put ${camera} at each with plot device add --at.${fisheyeWords}${turnWords}${swapWords} Corridors, open decks and big rooms take more: measure each with --area. A hint only.`,
  };
}

/** Said when a gap's dome stands on a new pole and the plan has no traced Wall or named area to put it on. */
const OUTLINE_WORDS = " To put a dome on a building or lot instead, outline it with plot sheet area add --name.";

export const CAMERA_COVERAGE_COMMANDS: Command[] = [
  {
    name: "camera coverage",
    usage: 'plot camera coverage <job> <sheet> [--area "x,y x,y" | "x,y x,y x,y ..." | "<room or area name>" | plan] [--level detect|observe|recognize|identify] [--model CH63-E [--height 25]]',
    summary: "How much floor each camera on a scaled plan sees: its maker's field of view, aimed as you set it, out to where its picture still holds the level's pixels (Detect 25, Observe 62, Recognize 125, Identify 250 a meter, IEC 62676-4), stopped at traced Walls. --level picks the level for every camera; with none each keeps its own. --area, two corners or an outline in Viewport inches, or the name of a room, area or Sheet area on the plan, adds the share of that area the cameras see at each level, the spot farthest from any view, how many of each camera kind on the job it takes, a dome and a multisensor from the library when the job has none, spots for multisensors on poles over the parts nobody sees, and a spot for each gap's dome with its aim (a traced Wall, a named room or area such as a building or lot, a building or parking lot the plan's own words name, a light pole the plan marks \"LP\" for a dome, else a new pole at the gap's edge). At Detect it weighs the overlap: what the views add up to over the area, against the 2.4 times an open site laid out with overlap reaches, with spots for the cameras that reach it, fewest new poles first, a set of domes that needs no new pole when it sees about as much, and nextSpots past the count that need no new pole. With no --level an area is measured at Detect when every camera there is an outdoor model (an open outdoor area), else at Observe. With no --area it offers the site's edge when the plan's CAD layers draw a closed property line, parcel line, limit of work or fence round every camera, or lots on one lot line layer that touch and together close round every camera (areaFromPlan; --area plan measures it), else says in one line what to trace (areaToTrace). Indoors and in a garage (not every camera an outdoor model), with no --area it lists under mustSee each stair, elevator lobby, ramp, turnstile and way in (a room or area you named, or on a scaled plan the plan's own words) that no camera stands in, names in its Location or sees, with a dome to put there. A camera counts when its view takes in the place, or when it hangs within 2 ft of the place's name whichever way it faces (within 15 ft for a camera whose lens Plot does not know); a camera within 15 ft whose view misses the place gives faces and aim, the device aim command that turns it there. --model, with --height in feet, adds a camera you have not placed yet. A hint only: it writes nothing and never fails a check.",
    run: async (ctx, args) => {
      const doc = read(ctx, args, (one) => one);
      const sheet = findSheetRef(doc, arg(args, 1, "the Sheet, like B01"));
      // The plan's own words name buildings and lots a dome can hang on (plan-places.ts); read only for an area.
      // With no --area they also name the job's own lots, for the site's edge (plan-tax-lots.ts).
      const placeWords = await sheetPlanWords(sheet);
      // The site's edge off the plan's CAD layers: offered with no --area, used with --area plan (plan-boundary.ts).
      const areaFlag = flag(args, "area");
      const wantsPlan = areaFlag !== undefined && areaFlag.trim().toLowerCase() === "plan";
      const edge = areaFlag === undefined || wantsPlan ? await sheetBoundaryRuns(sheet) : null;
      const job = arg(args, 0, "the job");
      // Corridors the plan names, measured off its lines, for a count with no outline (plan-ink.ts, fixes 118).
      const garageJob = garageSheet(sheet, (doc as { project?: { name?: string } }).project?.name ?? "");
      const corridorName = (text: string) => roomKind(text.replace(/\s+/g, " ").replace(/[\s\-–:]+$/, "").trim(), garageJob) === "corridor";
      const measured = flag(args, "area") === undefined ? await sheetCorridorRuns(sheet, placeWords, corridorName) : [];
      // A corridor the floor's other half shows too, while the two are not lined up, counts on one of them (fixes 121).
      const corridors = await withTwins(allSheets(doc as never), sheet, measured, placeWords, job, corridorName);
      return ((): unknown => {
        const host = doc as unknown as Parameters<typeof cameraSpots>[0];
        const model = flag(args, "model");
        const height = num(args, "height");
        const levelText = flag(args, "level");
        const picked = levelText !== undefined ? levelOf(levelText) : null;
        if (levelText !== undefined && !picked) throw new ArgsError(`--level is detect, observe, recognize or identify, not "${levelText}".`);
        if (height !== undefined && !(height > 0 && height < 200)) throw new ArgsError("--height is the camera's mount height in feet, like 25.");
        if (height !== undefined && model === undefined) throw new ArgsError("--height goes with --model: the camera you have not placed yet.");
        if (model !== undefined && !modelView(model, height ?? null)) throw new ArgsError(`Plot has no field of view for ${model}. Give a camera model Plot knows, like CH63-E or CD63-E.`);
        const number = drawingNumber(sheet.id);
        const garage = garageSheet(sheet, (doc as { project?: { name?: string } }).project?.name ?? "");
        const row = (spot: ReturnType<typeof cameraSpots>[number]) => ({ tag: spot.device.name, camera: spot.product, purpose: purposeOf(spot.purpose).label, reachFt: spot.reachFt, angleDeg: spot.angleDeg, ...(spot.heads > 1 ? { heads: spot.heads } : {}), seesSqFt: spot.sqFt });
        const areaText = flag(args, "area");
        if (!areaText) {
          const spots = cameraSpots(host, sheet, picked ? () => picked : undefined);
          const view = model !== undefined ? modelView(model, height ?? null, picked ?? undefined) : null;
          const apexes = spots.flatMap((one) => (one.device.placement.kind === "placed" ? [{ xIn: one.device.placement.xIn, yIn: one.device.placement.yIn }] : []));
          const { found, apart } = edge && apexes.length ? planEdge(edge.runs, apexes, true, placeWords) : { found: null, apart: null };
          // A site's edge matters on an open outdoor site: every camera an outdoor model, as the area's Detect level reads it.
          const outdoor = spots.length > 0 && defaultLevel(spots.map((one) => one.product)).level === "detect";
          const offer = apexes.length && outdoor ? (found ? { areaFromPlan: boundaryRow(found, job, number, paperInPerFt(sheet)) } : { areaToTrace: traceWords(edge, apart) }) : {};
          // Indoors and in a garage, the places every camera set covers: each stair, elevator lobby and way in (camera-must-see.ts).
          // The cameras on the floor's other Sheets (camera-floor-visitors.ts): a lined-up Sheet's stand here at their spot.
          const sheets = allSheets(doc as never);
          const visitors = floorVisitors(sheets, sheet, host.devices.filter((device) => isCamera(host as never, device)), (other) => cameraSpots(host, other, picked ? () => picked : undefined));
          // A job that hangs a fisheye inside is offered it in place of the dome in each vestibule and foyer (fixes 125).
          const swaps = !outdoor && !garage && indoorFisheye(host) ? fisheyeSwaps(sheet, host.devices.filter((device) => isCamera(host as never, device)), spots, placeWords, (device) => cameraHangsOutdoor(host as never, device)) : [];
          const must = outdoor ? null : mustSeeRow(host, sheet, spots, placeWords, job, visitors, garage, swaps);
          // Rooms that take a count by their size: corridors, studios, rack rooms, lockers, a garage's decks (camera-room-rules.ts).
          // A dome offered a fisheye in its vestibule is not offered a dual head too.
          const rooms = outdoor && !garage ? null : roomsRow(host, sheet, spots, placeWords, job, garage, { visitors, corridors, notDomes: new Set(swaps.map((one) => one.tag)) });
          return { sheet: number, ...(picked ? { level: purposeOf(picked).label } : {}), cameras: spots.map(row), ...(view ? { model: view } : {}), ...(spots.length ? {} : { note: "No camera here with a lens Plot knows, or the plan has no scale." }), ...offer, ...(must ? { mustSee: must } : {}), ...(rooms ? { rooms } : {}) };
        }
        let picked2: { ring: Ring; name?: string };
        let areaCheck: string | null = null;
        if (wantsPlan) {
          const at = cameraSpots(host, sheet).flatMap((one) => (one.device.placement.kind === "placed" ? [{ xIn: one.device.placement.xIn, yIn: one.device.placement.yIn }] : []));
          const { found, apart } = edge && at.length ? planEdge(edge.runs, at, true, placeWords) : { found: null, apart: null };
          if (!found) throw new ArgsError(at.length ? traceWords(edge, apart) : `--area plan reads the site's edge round the cameras, and ${number} has no camera Plot can measure yet.`);
          picked2 = { ring: found.ring };
          areaCheck = edgeCheck(found, paperInPerFt(sheet));
        } else picked2 = ringArg(areaText, sheet);
        const { ring, name } = picked2;
        const own = cameraSpots(host, sheet);
        const fallback = defaultLevel(own.length ? own.map((one) => one.product) : model ? [model] : []);
        const level = picked ?? fallback.level;
        // With no --level a camera keeps a level you set on it; the rest take the area's.
        const purposeFor: PurposeFor = picked ? () => picked : (device) => device.view?.purpose ?? fallback.level;
        const found = cameraAreaCoverage(host, sheet, ring, purposeFor);
        const perFt = paperInPerFt(sheet);
        if (!found || !perFt) throw new ArgsError(`${number} has no scale, so Plot can't measure the area. Set one with plot sheet scale.`);
        const view = model !== undefined ? modelView(model, height ?? null, level) : null;
        const takes = [...found.takes, ...(view && !found.takes.some((one) => sameCamera(one.product, view.product)) ? [{ product: view.product, sqFtEach: view.sqFt, atLeast: Math.max(1, Math.ceil(found.areaSqFt / view.sqFt)) }] : [])];
        const words = takes.map((one) => `at least ${one.atLeast} ${one.product}${one.atLeast === 1 ? "" : "s"} (each sees about ${one.sqFtEach.toLocaleString("en-US")} sq ft)`);
        // On the plan's joined lots the share and the overlap hold only for that outline: say what it may leave out.
        const caveat = areaCheck ? ` ${areaCheck}` : "";
        const hint = (found.coveredPercent >= 100
          ? `The cameras see all of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.`
          : `The cameras see ${found.coveredPercent}% of this area, about ${found.areaSqFt.toLocaleString("en-US")} sq ft.${found.farthestAt ? ` The spot farthest from any view is ${found.farthestFt} ft out, at ${found.farthestAt.xIn},${found.farthestAt.yIn}.` : ""}${words.length ? ` Edge to edge, the area takes ${words.join(", or ")}; overlap and walls take more.` : ""}`) + caveat;
        const levels = DORI_PURPOSES.map((one) => {
          const at = one.id === level ? found : cameraAreaCoverage(host, sheet, ring, () => one.id);
          return { level: one.label, pxPerM: one.pxPerM, coveredPercent: at?.coveredPercent ?? 0 };
        });
        const kinds = cameraKinds(host as never, level, model ? { model, heightFt: height ?? null } : null);
        const restSqFt = found.coveredPercent >= 100 ? 0 : Math.round(found.missed.length * found.sampleSqFt);
        const disc = [...kinds].filter((one) => one.sweepDeg >= 300).sort((a, b) => b.sqFtEach - a.sqFtEach)[0] ?? null;
        const dome = [...kinds].filter((one) => one.sweepDeg < 300).sort((a, b) => b.sqFtEach - a.sqFtEach)[0] ?? null;
        const planned = disc && restSqFt > 0 ? planSpots(found.missed, found.sampleSqFt, perFt, disc, dome?.sqFtEach ?? 0) : null;
        // With no multisensor kind the whole rest is the domes' gaps.
        const left = planned ? planned.left : restSqFt > 0 ? [...found.missed] : [];
        const domes = dome ? Math.ceil((planned ? planned.restSqFt : restSqFt) / dome.sqFtEach) : 0;
        const others = [...namedAreas(sheet).filter((one) => !name || one.name !== name), ...planPlaces(placeWords, ["building", "lot", "pole"])];
        // A light pole the plan marks takes a dome, not a multisensor: EDC keeps its multisensors on 25 ft poles of their
        // own and hangs domes round the lots (Red Bank layout p.1), as its Carteret Chrome Park design hangs domes on the
        // park's light poles (INT p.1 to p.3).
        const placesFor = (kind: CameraKind) => (allRound(kind) ? others.filter((one) => !("fromPlan" in one && one.fromPlan === "pole")) : others);
        // A new pole stands inside the area measured, at a gap's edge (camera-gaps.ts edgePole).
        const inArea = (p: { xIn: number; yIn: number }) => insideRing(p, ring);
        const gaps = dome && left.length ? gapSpots(left, found.sampleSqFt, perFt, dome, planWalls(sheet), placesFor(dome), inArea) : [];
        // An open area at Detect is weighed for overlap (camera-gaps.ts OVERLAP_TIMES): EDC's park layout adds up to 2.4 times.
        const viewsSqFt = found.cameras.reduce((sum, one) => sum + one.sqFt, 0);
        const best = [...kinds].sort((a, b) => b.sqFtEach - a.sqFtEach)[0] ?? null;
        const overlap = level === "detect" && found.cameras.length > 0 ? overlapOf(viewsSqFt, found.areaSqFt, best) : null;
        // The cameras it takes to reach the overlap: the biggest kind, or the job's dome kind when it differs.
        // Each named where one camera alone sees, as gaps are, and not on top of a camera already there (Red Bank round 4).
        const apexes = found.cameras.flatMap((one) => (one.device.placement.kind === "placed" ? [{ xIn: one.device.placement.xIn, yIn: one.device.placement.yIn }] : []));
        const moreOf = overlap && overlap.more > 0
          ? [best, dome].filter((one, i, all): one is CameraKind => one !== null && all.indexOf(one) === i).map((kind) => {
              const n = overlapOf(viewsSqFt, found.areaSqFt, kind).more;
              const apart = (kind.reachFt * perFt) / 4;
              const free = (p: { xIn: number; yIn: number }) => inArea(p) && apexes.every((a) => Math.hypot(a.xIn - p.xIn, a.yIn - p.yIn) >= apart);
              // Two spots past the count show why a spot that needs no new pole is not among them (round 6 bug 2).
              const named = gapSpots(found.seenOnce, found.sampleSqFt, perFt, kind, planWalls(sheet), placesFor(kind), free, n + NEXT_SPOTS, NO_POLE_SHARE);
              const spots = named.slice(0, n);
              const next = named.slice(n).filter(needsNoPole);
              return { n, kind, spots, next, poles: newPolesFor(spots, n), free };
            })
            .flatMap((one) => {
              // A set of domes that needs no new pole, when the dome choice takes some and the set sees about as much.
              if (one.kind !== dome || one.poles === 0) return [one];
              const bare = noPoleSpots(found.seenOnce, found.sampleSqFt, perFt, one.kind, planWalls(sheet), placesFor(one.kind), one.free, one.n);
              return noPoleSetHolds(bare, one.spots, one.n) ? [one, { ...one, spots: bare, next: [], poles: 0 }] : [one];
            })
            // Fewest new poles first; on a tie the biggest kind, as before.
            .map((one, i) => ({ one, i }))
            .sort((a, b) => a.one.poles - b.one.poles || a.i - b.i)
            .map(({ one }) => one)
          : [];
        const room = areaRoomRow(host, sheet, ring, name, own, garage);
        const bare = gaps.some((spot) => spot.mount.kind === "pole") && planWalls(sheet).length === 0 && others.length === 0;
        return {
          sheet: number,
          ...(name ? { areaName: name } : {}),
          ...(room ? { room } : {}),
          level: purposeOf(level).label,
          levelWhy: picked ? `${purposeOf(level).label}, as you picked` : fallback.why,
          area: { sqFt: found.areaSqFt, coveredPercent: found.coveredPercent, ...(found.farthestAt ? { farthestFromViewFt: found.farthestFt, farthestAt: `${found.farthestAt.xIn},${found.farthestAt.yIn}` } : {}) },
          levels,
          takes,
          hint,
          mix: kinds.map((one) => ({ camera: one.product, onJob: one.onJob, ...(one.heightFt !== null ? { heightFt: one.heightFt } : {}), reachFt: one.reachFt, seesSqFt: one.sqFtEach, forArea: Math.max(1, Math.ceil(found.areaSqFt / one.sqFtEach)), forRest: restSqFt > 0 ? Math.max(1, Math.ceil(restSqFt / one.sqFtEach)) : 0 })),
          ...(planned && disc && planned.spots.length ? { spots: planned.spots.map((spot) => ({ camera: disc.product, at: `${spot.at.xIn},${spot.at.yIn}`, on: "a pole", seesSqFt: spot.seesSqFt })) } : {}),
          ...(dome && gaps.length ? { gapSpots: gaps.map((spot) => spotRow(dome, spot)) } : {}),
          plan: `${planWords(level, restSqFt, kinds, disc || dome ? { disc: disc ?? dome!, spots: planned?.spots.length ?? 0, dome, domes, gaps } : null)}${bare ? OUTLINE_WORDS : ""}`,
          ...(overlap ? { overlap: { timesOver: overlap.timesOver, seenByTwoPercent: found.seenByTwoPercent, ...(moreOf.length ? { more: moreOf.map((one) => ({ camera: one.kind.product, count: one.n, newPoles: one.poles, ...(one.spots.length ? { spots: one.spots.map((spot) => spotRow(one.kind, spot)) } : {}), ...(one.next.length ? { nextSpots: one.next.map((spot) => spotRow(one.kind, spot)) } : {}) })) } : {}), hint: `${overlapWords(overlap.timesOver, found.seenByTwoPercent, moreOf)}${areaCheck ? " That holds for the lot outline only, which may leave out ground the scope covers (see hint)." : ""}` } } : {}),
          cameras: found.cameras.map(row),
        };
      })();
    },
  },
];
