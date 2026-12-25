import { modelView, type cameraSpots } from "../document/camera-area.ts";
import { cameraKinds } from "../document/camera-plan.ts";
import { CORRIDOR_FT_EACH, DECK_LEVEL_WORDS, deckLevel, EDGE_FT, roomCameras, roomKind, roomSizeOf, roomsShort, roomTakes, RULE_WORDS, sizedKind, type DeckDomes, type RoomKind, type RoomShort } from "../document/camera-room-rules.ts";
import { planWalls } from "../document/view-cone-resolve.ts";
import type { FloorVisitors } from "../document/camera-floor-visitors.ts";
import { corridorCrossings, type MeasuredCorridor } from "../document/corridor-walk.ts";
import { CAMERAS } from "../document/typical-gen/camera-catalog.ts";
import { indoorDome, indoorScorer, indoorWideView } from "../document/camera-indoor-pick.ts";
import { dualSpots, dualSwap } from "../document/corridor-dual-heads.ts";
import { lensForModel } from "../document/typical-gen/camera-lens.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import type { PlanWord } from "../document/plan-places.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import { isCamera } from "../document/set-schedules/camera.ts";
import { isWork } from "../document/device-status.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";

type Host = Parameters<typeof cameraSpots>[0];
type Spots = ReturnType<typeof cameraSpots>;

/** Most rooms listed under rooms; the hint gives the full count. */
const ROOMS_MOST = 25;

/**
 * A camera sees all round when one lens does (a fisheye) or its heads do together: four 100° heads of a multisensor cover
 * the circle, as camera-plan.ts sweeps them (fixes 108, blind test 6 job 01: the roof's four-head WV-S8544Ls counted as
 * domes, so the deck rule asked 4 more 360s there).
 */
export const allRoundSpot = (spot: Pick<Spots[number], "angleDeg" | "heads">): boolean => spot.angleDeg >= 300 || spot.angleDeg * spot.heads >= 300;

/**
 * The job's dome and its 360 camera (else the library's), by name, for the rows. Of two 360 kinds on the job, a
 * multisensor comes before a fisheye: the garage design the deck rule follows hangs four-head WV-S8544LGs over its aisles
 * (blind test 6 job 01, SE-110 to SE-114), where a fisheye's picture thins out toward the edge of its circle.
 */
function cameraNames(host: Host, garage = false): { dome: string; disc: string; wide: string | null } {
  const kinds = cameraKinds(host as never, "observe", null);
  // Indoors, the dome the job hangs inside (camera-indoor-pick.ts, fixes 122); a garage keeps the job's first dome.
  const inside = garage ? null : indoorDome(host, kinds.filter((one) => one.sweepDeg < 300 && one.onJob).map((one) => one.product));
  const dome = inside ?? kinds.find((one) => one.sweepDeg < 300 && one.onJob)?.product ?? "dome";
  const onJob = kinds.filter((one) => one.sweepDeg >= 300 && one.onJob);
  const heads = (one: (typeof onJob)[number]) => modelView(one.product, one.heightFt)?.heads ?? 1;
  const multi = onJob.filter((one) => heads(one) > 1).sort((a, b) => heads(b) - heads(a))[0];
  const disc = (multi ?? onJob[0] ?? kinds.find((one) => one.sweepDeg >= 300))?.product ?? "360 camera";
  return { dome, disc, wide: garage ? null : indoorWideView(host, dome) };
}

/** Heads a camera model has: more than one on a multisensor or a dual head. */
const headsOf = (product: string): number => {
  const lens = lensForModel(product);
  return lens?.layout === "heads" ? (lens.sensors ?? 1) : 1;
};

/**
 * The multisensor with the fewest heads, `heads` or more, for a job that already hangs one (KAL-612 set 7 fixes 118): the
 * job's own first, else one of the same maker from Plot's catalog. Null on a job with no multisensor placed: Schneider's
 * office floors (blind test 6 job 03, blind test 7 job 01) hang domes down every corridor and at its crossings, while
 * the engineer's school design (blind test 7 jobs 03 and 04, T101 and T106A) hangs a dual head along a corridor, a 3-head
 * at a T and a 4-head at a crossing. The dome stays the first camera named; the multisensor is offered beside it.
 */
export function multiSensorFor(host: Host, heads: number): string | null {
  const onJob = cameraKinds(host as never, "observe", null).filter((one) => one.onJob && headsOf(one.product) >= 2);
  if (onJob.length === 0) return null;
  const maker = onJob[0]!.product.trim().split(/\s+/)[0]!;
  const fromCatalog = Object.values(CAMERAS).filter((one) => one.maker === maker).map((one) => `${one.maker} ${one.model}`);
  const pool = [...onJob.map((one) => one.product), ...fromCatalog].filter((product, i, all) => all.indexOf(product) === i && headsOf(product) >= heads);
  // Of as many heads, the one that hangs inside most surely: the school bid's ceiling CM3 and CM5, not its wall CM4 and CM6 (fixes 122).
  const score = indoorScorer(host);
  return pool.sort((a, b) => headsOf(a) - headsOf(b) || score(a) - score(b))[0] ?? null;
}

/**
 * The job's indoor dual head, when its cameras include one: one it hangs inside, or one a Typical of the job hangs inside
 * (the spec's camera types it brought in). Null otherwise, and on a job whose only dual head is Plot's catalog pick: the
 * dome stays first there. Blind test 7 jobs 03 and 04 (fixes 125): the school bid's corridors carry dual heads, not domes.
 */
export function jobDualHead(host: Host): string | null {
  const dual = multiSensorFor(host, 2);
  return dual && headsOf(dual) === 2 && indoorScorer(host)(dual) < 2 ? dual : null;
}

/**
 * The camera a room row names: the job's 360 camera for a deck, and the job's wide view camera at a coffee bar when it
 * hangs one inside (fixes 125, Galaxy level 10 coffee bar: two M3085-V, job 01 p.7), else the dome.
 */
const cameraFor = (kind: RoomKind, names: { dome: string; disc: string; wide?: string | null }): string => (kind === "parking deck" ? names.disc : kind === "coffee bar" && names.wide ? names.wide : names.dome);
const plural = (n: number, what: string): string => `${n} ${what}${n === 1 ? "" : "s"}`;

/** "a, b and c". */
const listWords = (items: readonly string[]): string => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

/** The rules for the kinds listed, joined into one sentence's worth of words. */
const rulesFor = (kinds: readonly RoomKind[]): string => {
  const words = [...new Set(kinds)].map((kind) => RULE_WORDS[kind]);
  const text = words.join("; ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
};

/** Most dome tags the hint names; the row lists them all. */
const DOMES_NAMED = 6;

/**
 * The domes on a covered deck's open floor, away from its stairs, ramps, elevators and ways in: the engineer's garage design
 * hangs domes only at those places and 360s over the aisles (blind test 6 job 01, SE-110 to SE-114), so each is likely
 * extra once the deck has its 360s. Plot names them and takes none off: the designer checks what each one watches.
 */
function extraDomesRow(decks: readonly DeckDomes[], disc: string): { row: { extraDomes?: { deck: string; tags: string[] }[] }; hint: string } {
  if (decks.length === 0) return { row: {}, hint: "" };
  const tags = decks.flatMap((one) => one.tags);
  const shown = tags.slice(0, DOMES_NAMED).join(", ");
  const rest = tags.length > DOMES_NAMED ? ` and ${tags.length - DOMES_NAMED} more under extraDomes` : "";
  const where = decks.length === 1 ? decks[0]!.deck : `${decks.length} decks`;
  return {
    row: { extraDomes: decks.map((one) => ({ deck: one.deck, tags: [...one.tags] })) },
    hint: ` On ${where}, ${tags.length === 1 ? "this camera stands" : `these ${tags.length} cameras stand`} on open deck, away from the stairs, ramps, elevators and ways in: ${shown}${rest}. The ${disc}s over the aisles see that floor, so check what each one watches and take it off if it only watches a drive aisle.`,
  };
}

/**
 * The rooms on the Sheet that take more cameras than they have, by their kind and size (camera-room-rules.ts), with the
 * camera to add. Null for none. On a garage's Sheet with no deck outlined, says how to outline one for a count, since a
 * plan with no words shows Plot no deck (blind test 6 job 01).
 */
export function roomsRow(host: Host, sheet: Sheet, ownSpots: Spots, words: readonly PlanWord[], job: string, garage: boolean, floor: { readonly visitors?: FloorVisitors; readonly corridors?: readonly MeasuredCorridor[]; readonly notDomes?: ReadonlySet<string> } = {}) {
  // The floor's other Sheets lend their cameras (camera-floor-visitors.ts); a corridor the plan names comes measured off its lines.
  const cameras = [...host.devices.filter((device) => isCamera(host as never, device)), ...(floor.visitors?.cameras ?? [])];
  const spots = [...ownSpots, ...(floor.visitors?.spots ?? [])];
  const round = new Set(spots.filter(allRoundSpot).map((spot) => spot.device.id));
  const { short, unmeasured, extraDomes, measured } = roomsShort(sheet, cameras, spots, paperInPerFt(sheet) ? words : [], garage, (device) => round.has(device.id), { sheets: allSheets(host as never), ...(floor.visitors ? { floor: floor.visitors.floor } : {}), ...(floor.corridors ? { corridors: floor.corridors } : {}) });
  const names = cameraNames(host, garage);
  const number = drawingNumber(sheet.id);
  const deckOutlined = namedAreas(sheet).some((area) => roomKind(area.name, garage) === "parking deck");
  const outline = (name: string) => `plot camera room "${job}" ${number} --name "${name}" --area "x,y x,y"`;
  const level = garage ? deckLevel(sheet) : "covered";
  const deckWords = !garage
    ? ""
    : level !== "covered"
      ? ` This Sheet shows a parking garage: ${DECK_LEVEL_WORDS[level]}.`
      : !deckOutlined
        ? ` This Sheet shows a parking garage: ${RULE_WORDS["parking deck"]}. Plot can't see a deck's edge on this plan, so outline each deck with ${outline("Level deck")} and run this again for a count.`
        : "";
  const domes = extraDomesRow(extraDomes ?? [], names.disc);
  const cross = crossingsRow(host, sheet, cameras, spots, floor.corridors ?? [], job);
  const twice = twiceRow(floor.corridors ?? []);
  // Every measured corridor with the cameras it counted, short or not, so you can see which ones count (fixes 121, job 04).
  const swaps = swapsFor(host, measured ?? [], spots, floor.notDomes);
  const corridorList = measured?.length ? { corridors: measured.map((one, i) => ({ place: one.name, at: `${one.at.xIn},${one.at.yIn}`, lengthFt: one.size?.longFt, takes: one.takes, has: one.now, ...(one.counted?.length ? { counted: one.counted } : {}), ...(swaps.rows[i] ? { swap: swaps.rows[i] } : {}) })) } : {};
  const extra = { row: { ...domes.row, ...cross.row, ...twice.row, ...corridorList }, hint: `${domes.hint}${cross.hint}${twice.hint}${swaps.hint}` };
  const toOutline = unmeasured.length ? { toOutline: unmeasured.map((one) => ({ place: one.name, kind: one.kind, ...(one.count > 1 ? { count: one.count } : {}) })) } : {};
  if (short.length === 0 && unmeasured.length === 0) {
    const met = measured?.length ? ` Each corridor Plot measured off the plan's lines has the cameras it takes: see corridors.` : "";
    return deckWords || extra.hint || met ? { ...extra.row, hint: `${`${deckWords}${extra.hint}${met}`.trim()} A hint only.` } : null;
  }
  const dual = multiSensorFor(host, 2);
  // On a job whose cameras include an indoor dual head, a measured corridor names it first (fixes 125).
  const lead2 = jobDualHead(host);
  const dualFirst = (one: RoomShort) => !!lead2 && one.from === "lines" && one.kind === "corridor" && one.takes !== undefined && !!one.corridor;
  const dualAdd = (one: RoomShort) => Math.max(1, Math.ceil(((one.takes ?? 0) - one.now) / 2));
  const dualRow = (one: RoomShort) => {
    const keep = one.corridor!.cameras.flatMap((cam) => (cam.at ? [cam.at] : []));
    const spots = dualSpots(one.corridor!.line ?? [], keep, dualAdd(one));
    return { camera: lead2!, add: dualAdd(one), spots: spots.map((spot) => ({ at: `${spot.at.xIn},${spot.at.yIn}`, aimDeg: spot.aimDeg })), or: { camera: names.dome, takes: (one.takes ?? 0) - one.now } };
  };
  const row = (one: RoomShort) => ({
    place: one.name,
    kind: one.kind,
    at: `${one.at.xIn},${one.at.yIn}`,
    camera: cameraFor(one.kind, names),
    from: one.from === "area" ? "a room or area you named" : one.from === "lines" ? "the plan's words, measured off its lines" : "the plan's words",
    ...(one.size ? { sqFt: one.size.sqFt, ...(one.kind === "corridor" || one.kind === "rack room" ? { lengthFt: one.size.longFt } : {}) } : {}),
    ...(one.takes !== undefined ? { takes: one.takes } : {}),
    has: one.now,
    // The cameras it counted, so you can see which ones to swap or move (fixes 121, job 04).
    ...(one.counted?.length ? { counted: one.counted } : {}),
    // Along a corridor, a dual head looks both ways: one stands for two domes (fixes 118, the school design's CM3).
    ...(one.from === "lines" && dual && one.size ? { or: { camera: dual, takes: Math.max(1, Math.ceil(one.size.longFt / (2 * CORRIDOR_FT_EACH))) } } : {}),
    // The job's dual head first, with where to hang each and the dome under or (fixes 125, jobs 03 and 04).
    ...(dualFirst(one) ? dualRow(one) : {}),
    // Over a servery's counters, the job's wide view camera (fixes 125, job 01 Servery North).
    ...(one.kind === "servery" && names.wide ? { counters: { camera: names.wide } } : {}),
    ...(one.others ? { otherCameras: one.others } : {}),
  });
  const sized = short.filter((one) => one.takes !== undefined);
  const unsized = short.filter((one) => one.takes === undefined);
  // Rooms Plot reads only from the plan's words have no size it can see: those short of a camera, and those with one near
  // whose count grows with their size. One sentence names them all and the step that measures one.
  const blind = [...unsized.filter((one) => sizedKind(one.kind)).map((one) => ({ name: one.name, kind: one.kind, count: 1 })), ...unmeasured.filter((one) => !unsized.some((u) => u.name === one.name))];
  const shown = blind.map((one) => `${one.name.replace(/\.$/, "")}${one.count > 1 ? ` (${one.count} spots)` : ""}`);
  const example = blind[0] ? `${blind[0].name}${blind[0].count > 1 ? " 1" : ""}` : "";
  const size = blind.length ? ` Plot reads ${blind.length === 1 ? "this room" : "these rooms"} only from the plan's words and can't see ${blind.length === 1 ? "its" : "their"} size, so it can't count ${blind.length === 1 ? "its" : "their"} cameras: ${listWords(shown)}. Outline each with ${outline(example)} and run this again for a count.` : "";
  if (short.length === 0) return { ...toOutline, ...extra.row, hint: `${rulesFor(blind.map((one) => one.kind))}${size}${deckWords}${extra.hint} A hint only.` };
  const first = sized[0];
  const more = unsized.length ? ` ${unsized.length} more ${unsized.length === 1 ? "has" : "have"} no camera near ${unsized.length === 1 ? "its" : "their"} name.` : "";
  const firstAsks = first && dualFirst(first) ? `it takes ${plural(first.takes!, "camera head")} looking down it and has ${first.now}: add ${plural(dualAdd(first), lead2!)}` : first ? `it takes ${plural(first.takes!, cameraFor(first.kind, names))} and has ${first.now}${first.others ? ` (and ${plural(first.others, "other camera")})` : ""}` : "";
  const lead = first
    ? `${plural(sized.length, "room")} here ${sized.length === 1 ? "takes" : "take"} more cameras than ${sized.length === 1 ? "it has" : "they have"}. The first is ${first.name}, at ${first.at.xIn},${first.at.yIn}: ${firstAsks}.${more}`
    : `${plural(short.length, "room")} here ${short.length === 1 ? "has" : "have"} no camera near ${short.length === 1 ? "its" : "their"} name yet. The first is ${unsized[0]!.name}, at ${unsized[0]!.at.xIn},${unsized[0]!.at.yIn}.`;
  // A corridor measured off the plan's lines: its length is Plot's reading of the walls, so the designer checks it.
  const lined = short.find((one) => one.from === "lines");
  const dualWords = lined && lead2 ? ` A dual head camera (${lead2}) looks both ways down a corridor, so Plot names it first, with a spot for each under spots and the job's dome under or.` : lined && dual ? ` A dual head camera (${dual}) looks both ways down a corridor, so it takes half as many: see or under each corridor.` : "";
  const counterWords = names.wide && short.some((one) => one.kind === "servery") ? ` Over each serving counter, add the job's wide view camera (${names.wide}): Plot can't see the counters, so it doesn't count them.` : "";
  const linesWords = lined ? ` Plot measures each corridor the plan names along the walls it draws: check each lengthFt, and if one is wrong, outline it with ${outline(lined.name)}.${dualWords}` : "";
  return {
    places: short.slice(0, ROOMS_MOST).map(row),
    ...toOutline,
    ...extra.row,
    hint: `${lead} ${rulesFor(short.map((one) => one.kind))} Put each with plot device add --at.${linesWords}${counterWords}${size}${deckWords}${extra.hint} A hint only.`,
  };
}

/** Words in a Location that name a place a dome watches for itself: a stair, a lobby, a way in, an elevator. */
const PLACE_WORDS = /\b(?:stairs?|stairway|stairwell|vestibule|vest\.|lobby|foyer|entrance|entry|elevator|elev\.)/i;

/**
 * Each measured corridor's domes that the job's indoor dual head can take the place of (corridor-dual-heads.ts), on a job
 * whose cameras include one (fixes 125: job 04 hangs 26 domes in pairs down its corridors where the bid hangs 36 dual
 * heads, so a dual head in the middle replaces two domes and the set loses a camera each time).
 */
function swapsFor(host: Host, measured: readonly RoomShort[], spots: Spots, notDomes: ReadonlySet<string> = new Set()) {
  const dual = jobDualHead(host);
  const none = { rows: [] as ({ camera: string; takes: number; for: string[]; spots: { at: string; aimDeg: number }[] } | null)[], hint: "" };
  if (!dual) return none;
  const products = new Map(spots.map((spot) => [spot.device.id, spot.product]));
  // A dome whose Location names a stair, lobby or way in watches that place, not the corridor: it stays.
  const isDome = (cam: { readonly device: { readonly id: string; readonly name: string; readonly fields?: { readonly location?: string } } }) => !notDomes.has(cam.device.name) && !PLACE_WORDS.test(cam.device.fields?.location ?? "") && lensForModel(products.get(cam.device.id) ?? "")?.layout === "single";
  const rows = measured.map((one) => {
    const swap = one.corridor && one.takes !== undefined ? dualSwap(one.corridor, one.takes, isDome) : null;
    return swap ? { camera: dual, takes: swap.takes, for: [...swap.for], spots: swap.spots.map((spot) => ({ at: `${spot.at.xIn},${spot.at.yIn}`, aimDeg: spot.aimDeg })) } : null;
  });
  const found = rows.flatMap((row, i) => (row ? [{ row, one: measured[i]! }] : []));
  if (found.length === 0) return { ...none, rows };
  const { row, one } = found[0]!;
  const saves = found.reduce((sum, item) => sum + item.row.for.length - item.row.takes, 0);
  const where = row.spots.map((spot) => spot.at).join(" and ");
  return {
    rows,
    hint: ` A dual head (${dual}) looks both ways down a corridor, so it can take the place of two domes: on ${plural(found.length, "corridor")} here that saves ${plural(saves, "camera")} (see swap under corridors). The first is ${one.name} at ${one.at.xIn},${one.at.yIn}: ${plural(row.takes, "dual head")} at ${where} in place of ${listWords(row.for)}. Turn one dome into the dual head with plot device block, move it to the spot with plot device move, aim it with plot device aim --deg, and take the other dome off with plot device delete.`,
  };
}

/**
 * The corridors drawn on this Sheet and on another of the floor that is not lined up with it (corridor-twins.ts): each is
 * counted on one Sheet only, and the hint gives the `sheet line-up` step that lets a camera on either plan count on both.
 */
function twiceRow(corridors: readonly MeasuredCorridor[]): { row: { drawnTwice?: { at: string; alsoOn: string; countedHere: boolean; lineUp?: string }[] }; hint: string } {
  const twins = corridors.flatMap((one) => (one.twin ? [{ at: `${Math.round(one.at.xIn * 100) / 100},${Math.round(one.at.yIn * 100) / 100}`, alsoOn: one.twin.sheet, countedHere: one.twin.counted, lineUp: one.twin.lineUp }] : []));
  if (twins.length === 0) return { row: {}, hint: "" };
  const first = twins[0]!;
  const where = first.countedHere ? "Plot counts it on this Sheet only" : `Plot counts it on ${first.alsoOn}, not here`;
  const lead = twins.length === 1 ? `The corridor at ${first.at} is drawn on ${first.alsoOn} too, and ${where}.` : `${twins.length} corridors here are drawn on another Sheet of this floor too, each counted on one Sheet only (see drawnTwice). The first, at ${first.at}, is on ${first.alsoOn} too.`;
  const step = first.lineUp ? ` Line the two plans up so a camera on either counts on both: ${first.lineUp}.` : " The two plans are lined up, so the cameras on both count.";
  return { row: { drawnTwice: twins.map(({ lineUp, ...one }) => (lineUp ? { ...one, lineUp } : one)) }, hint: ` ${lead}${step}` };
}

/**
 * A heading for each of a camera's heads, degrees clockwise from up: one down each way out of a crossing, in turn round the
 * circle; a head more than the ways looks into the widest gap between them, and with more ways than heads, the ways kept
 * are spread round the circle. The first is the camera's aim.
 */
export function headsDown(waysDeg: readonly number[], heads: number): number[] {
  const sorted = [...waysDeg].sort((a, b) => a - b);
  if (heads <= 0 || sorted.length === 0) return [];
  let out = sorted.length > heads ? Array.from({ length: heads }, (_, k) => sorted[Math.floor((k * sorted.length) / heads)]!) : sorted;
  while (out.length < heads) {
    let gapAt = 0;
    let gap = -1;
    out.forEach((deg, k) => {
      const next = k === out.length - 1 ? out[0]! + 360 : out[k + 1]!;
      if (next - deg > gap) [gap, gapAt] = [next - deg, k];
    });
    const mid = Math.round((out[gapAt]! + gap / 2) % 360);
    out = [...out, mid].sort((a, b) => a - b);
  }
  return out;
}

/** How near a crossing a multisensor already hangs for the crossing to have one, in feet: about a corridor's width. */
const CROSSING_NEAR_FT = 10;
/** Most crossings listed. */
const CROSSINGS_MOST = 25;

/**
 * The spots where the corridors the plan names meet (corridor-walk.ts), each with the multisensor that looks down each way,
 * on a job that already hangs a multisensor (multiSensorFor). A crossing with a multisensor within 10 ft is left out; a
 * camera there of another kind is named, so the designer can swap it.
 */
function crossingsRow(host: Host, sheet: Sheet, cameras: Host["devices"], spots: Spots, corridors: readonly MeasuredCorridor[], job: string): { row: { crossings?: { at: string; ways: number; camera: string; aimDeg: number; headsDeg: number[]; near?: string }[] }; hint: string } {
  const perFt = paperInPerFt(sheet);
  if (!perFt || corridors.length < 2 || !multiSensorFor(host, 2)) return { row: {}, hint: "" };
  const placed = cameras.flatMap((device) => (device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device) ? [{ device, p: device.placement }] : []));
  const products = new Map(spots.map((spot) => [spot.device.id, spot.product]));
  const rows = corridorCrossings(corridors.map((one) => one.run), perFt).flatMap((one) => {
    const near = placed.filter((cam) => Math.hypot(cam.p.xIn - one.at.xIn, cam.p.yIn - one.at.yIn) / perFt <= CROSSING_NEAR_FT).sort((a, b) => Math.hypot(a.p.xIn - one.at.xIn, a.p.yIn - one.at.yIn) - Math.hypot(b.p.xIn - one.at.xIn, b.p.yIn - one.at.yIn));
    if (near.some((cam) => headsOf(products.get(cam.device.id) ?? "") >= 2)) return [];
    const camera = multiSensorFor(host, one.arms);
    // Each head down one way out of the spot (fixes 125, job 03: crossing cameras went in unaimed).
    const heads = headsDown(one.waysDeg, headsOf(camera ?? ""));
    return camera ? [{ at: `${Math.round(one.at.xIn * 100) / 100},${Math.round(one.at.yIn * 100) / 100}`, ways: one.arms, camera, aimDeg: heads[0] ?? 0, headsDeg: heads, ...(near[0] ? { near: near[0].device.name } : {}) }] : [];
  });
  if (rows.length === 0) return { row: {}, hint: "" };
  const first = rows[0]!;
  const swap = first.near ? ` (${first.near} hangs there now: swap it)` : "";
  return {
    row: { crossings: rows.slice(0, CROSSINGS_MOST) },
    hint: ` Where corridors meet, a multisensor can look down each way: ${plural(rows.length, "spot")} here, listed under crossings. The first is at ${first.at}, where ${first.ways} ways meet: ${first.camera}${swap}. Once it is placed, aim a head down each way with plot device view "${job}" <its tag> --heads ${first.headsDeg.join(",")} (headsDeg under each spot).`,
  };
}

/** For --area: the rule for a room of a known kind, by its name (or open deck on a garage's Sheet), and the cameras it holds. */
export function areaRoomRow(host: Host, sheet: Sheet, ring: readonly ConePoint[], name: string | undefined, spots: Spots, garage: boolean) {
  const kind = name ? roomKind(name, garage) : garage ? "parking deck" : null;
  const perFt = paperInPerFt(sheet);
  if (!kind || !perFt) return null;
  // A deck at grade or on the roof takes no 360 count (camera-room-rules.ts deckLevel).
  const level = kind === "parking deck" ? deckLevel(sheet, name ?? "") : "covered";
  if (level !== "covered") {
    const words = DECK_LEVEL_WORDS[level];
    return { kind, level, hint: `${words.charAt(0).toUpperCase()}${words.slice(1)}. A hint only.` };
  }
  const size = roomSizeOf(ring, perFt);
  const takes = roomTakes(kind, size);
  const round = new Set(spots.filter(allRoundSpot).map((spot) => spot.device.id));
  const edge = EDGE_FT * perFt;
  // One rule with camera coverage (camera-room-rules.ts roomCameras): its Location names it, or it stands in it or on its edge.
  const placed = host.devices.flatMap((device) => (isCamera(host as never, device) && isWork(device) && device.placement.kind === "placed" && device.placement.sheetId === sheet.id ? [{ device, p: { xIn: device.placement.xIn, yIn: device.placement.yIn } }] : []));
  const inside = roomCameras(placed, { name: name ?? "", ring }, kind, edge, planWalls(sheet)).map((one) => one.device);
  const has = kind === "parking deck" ? inside.filter((device) => round.has(device.id)).length : inside.length;
  const names = cameraNames(host, garage);
  const camera = cameraFor(kind, names);
  const rule = RULE_WORDS[kind];
  const ask = has >= takes ? `It has ${has}.` : `It has ${has}: add ${plural(takes - has, camera)}.`;
  // Over a servery's counters, the job's wide view camera, which the count leaves out (fixes 125, job 01 Servery North).
  const counters = kind === "servery" && names.wide ? { counters: { camera: names.wide } } : {};
  const counterWords = counters.counters ? ` Over each serving counter, add the job's wide view camera (${names.wide}) too: Plot can't see the counters, so it doesn't count them.` : "";
  return { kind, takes, has, camera, ...counters, hint: `${rule.charAt(0).toUpperCase()}${rule.slice(1)}, so this one takes ${takes}. ${ask}${counterWords} A hint only.` };
}
