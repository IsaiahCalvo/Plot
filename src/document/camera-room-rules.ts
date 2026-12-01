import type { Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { insideRing, type CameraSpot } from "./camera-area.ts";
import { mustSeeKind, namesNumber, NEAR_FT, placeWords, roomNumberOf, type FloorCameras } from "./camera-must-see.ts";
import type { MeasuredCorridor } from "./corridor-walk.ts";
import { corridorCounts, countedTag, type CorridorCount } from "./corridor-cameras.ts";
import { notRoomNames } from "./plan-word-notes.ts";
import type { PlanWord } from "./plan-places.ts";
import { namedAreas } from "./sheet-named-areas.ts";
import { paperInPerFt } from "./range-resolve.ts";
import { wordsShownOn } from "./plan-words-shown.ts";
import { ringArea } from "./zones.ts";
import type { Sheet } from "./sheet.ts";
import type { ConePoint } from "./view-cone-geometry.ts";
import { isGroundFloor, isRoof } from "./floor-label.ts";
import { planWalls } from "./view-cone-resolve.ts";
import { namesOneRoom, nearRing, otherFloorsRoom, ringGap, roomKey, sameRoom, wallBetween, wallOffRing } from "./camera-room-words.ts";

/**
 * How many cameras a room of a known kind takes, as a plain rule from real designs (KAL-612 blind test set 6, fixes 107).
 * `camera coverage` lists stairs, lobbies and ways in (camera-must-see.ts); these are the rooms that take a count by their
 * size, which a designer otherwise has to guess. Each rule is a suggestion: Plot places nothing.
 */
export type RoomKind = "corridor" | "studio" | "rack room" | "lockers" | "parking deck" | "servery" | "store" | "coffee bar";

/**
 * A corridor takes one camera for each 50 ft of its length, one at least, aimed down it.
 * - Schneider's Galaxy office floors (blind test 6 job 03, SEC-B01W-P2, p6): about 700 ft of corridor round the level 3
 *   west floor carries 14 corridor cameras; SEC-B03E-P2 (p11): about 350 ft round the level 5 core carries 6 (camera
 *   schedule p32 to p36: 69 corridor cameras on the three floors). Both are one for each 50 to 58 ft.
 * - Maker: Axis turns a dome's picture on end for a corridor ("corridor format", 9:16), so its 1080 px run across the
 *   corridor. At a 40° view that holds Observe (62 px a meter, IEC 62676-4) out to about 78 ft and Recognize (125) to
 *   about 39 ft: one camera each 50 ft keeps every stretch within Recognize of one camera or Observe of two.
 */
export const CORRIDOR_FT_EACH = 50;

/**
 * A studio takes one camera for each 1,000 sq ft, one at least, on the light grid. Schneider's Galaxy cellar studios
 * (blind test 6 job 02, SEC-B01W-P1 and SEC-B01E-P1, p4 and p5; camera schedule p18 to p19): Studio A (about 6,700 sq ft)
 * takes 7, Studio B (6,800) 7, Studio C (7,700) 8, Studios X and Y (about 2,250 each) 2 each. The office floors (job 03,
 * p8 to p11) give each small studio of 600 to 900 sq ft one. Studio 4E there (about 3,600 sq ft, p11) takes 2, one per
 * 1,800: the split is an owner's call in rule-evidence-audit.md. A school's art, dance or music room is not this studio,
 * and a bare "STUDIO" is often the first line of a longer name ("STUDIO / LIGHTING / SYSTEMS", job 03 p11), so a studio
 * name carries its letter or number, or says what studio it is.
 */
export const STUDIO_SQ_FT_EACH = 1000;

/**
 * A rack room takes a camera at each end of each aisle, the aisles 7 ft apart along its long side. TIA-942 sets a 4 ft
 * cold aisle and a 3 ft hot aisle between rows of cabinets about 42 in. deep, so one aisle comes every 7 ft. Schneider's
 * 3W.CER on the Galaxy office floors (job 03, SEC-B01W-P2, p6) hangs 58 pendant cameras in two rows on its long walls,
 * one at each end of about 29 aisles over its 195 ft (one aisle each 6.7 ft); 3E.CER (p7) hangs 22. A closet (an MDF,
 * IDF or telecom room) is not a rack room here: the sets read put no camera in one.
 */
export const AISLE_FT = 7;

/**
 * Lockers take one camera, at the row of lockers or the room's door: Schneider's cellar (job 02, SEC-B01W-P2, p7) hangs
 * one in each of its three locker rooms, its office floors one a floor (job 03, p9 to p11). Neither puts a camera where
 * people change (job 02 p4: the changing and dressing rooms have none), so a locker room's camera watches its door.
 */
export const LOCKERS_EACH = 1;

/**
 * An open parking deck takes one 360 camera for each 8,000 sq ft, over its drive aisles, with domes at the stairs, ramps,
 * elevators and ways in. The owner's engineer's design for the MTA Battery Parking Garage (blind test 6 job 01, SE-110 to
 * SE-114, p5 to p9) hangs 8 i-PRO 360 cameras on each deck of levels 2 to 6, and domes only at the stairs and elevator
 * (45 of its 98 cameras are 360s). The plans print no scale: the level 2 deck measures about 60,000 sq ft by its stalls
 * read as 8 ft 6 in. by 18 ft, and 72,000 sq ft by the scale the blind test set off its column grid (stalls 9 by 20 ft),
 * so 7,500 to 9,000 sq ft a 360; 8,000 lands on 8 either way within one. Its 360s stand 65 to 100 ft apart down the
 * aisles, half the 72 ft Observe reach Plot gives the i-PRO WV-S4576L, as cars and columns block a low deck's views.
 */
export const DECK_SQ_FT_EACH = 8000;

/**
 * A servery takes one dome for each 250 sq ft, one at least, plus a wide view camera over each serving counter. Schneider's
 * Galaxy level 10 dining floor (blind test 7 job 01, SEC-B02E p.7, camera schedule p.27 to p.28): Servery North (about
 * 70 by 28 ft, 2,000 sq ft) takes 8 P3245-LV domes and 8 M3085-V wide view cameras in two rows of 4 along its counters;
 * Servery South (about 34 by 30 ft, 1,000 sq ft) takes 4 domes and no wide view. Both are one dome each 250 to 260 sq ft.
 * Plot can't see a counter, so it counts the domes and the words name the counter cameras.
 */
export const SERVERY_SQ_FT_EACH = 250;

/**
 * A store takes one camera for each 150 sq ft, one at least, one of them at its door. Schneider's company store on the
 * same floor (job 01 p.7, about 24 by 24 ft, 570 sq ft) takes 4: C-50 at the door and 3 over the floor (schedule p.27).
 * A tenant's retail space is not this store: the owner's base building design at 550 Madison (blind test 6 job 04, SEC-B05
 * and the camera schedule) puts no camera in RETAIL, RETAIL NORTH or RETAIL SOUTH, so a store's name says whose it is
 * (company, gift, school). One job is thin evidence: rule-evidence-audit.md lists it as an owner's call.
 */
export const STORE_SQ_FT_EACH = 150;

/**
 * A coffee bar takes 2 wide view cameras along its counter. Job 01 hangs two M3085-V over the level 10 coffee bar
 * (C-42 and C-49, p.7 and schedule p.27). An office floor's work cafe or pantry is not a coffee bar: Schneider's Galaxy
 * office floors (blind test 6 job 03, p.8 to p.11) put no camera in a WORK CAFE.
 */
export const COFFEE_BAR_EACH = 2;

/**
 * Where a deck sits. The 8,000 sq ft rule comes from the covered decks (a deck above), levels 2 to 6 of the MTA garage
 * (SE-110 to SE-114). The same design puts no such count on its roof or at grade (fixes 108, blind test 6 job 01: the
 * rule asked 9 on the roof and 3 on each grade deck, 73 360s against the design's 45):
 * - The open roof (SE-115, p10) hangs its cameras on the existing light poles ("cameras to be mounted to existing light
 *   poles"): 4 pole domes, domes at the stairs and 3 360s at the stair, elevator and ramp ends, over about 74,000 sq ft.
 * - Grade (SE-100 and SE-108, p2 and p3) hangs domes on the columns and at the ways in, booths and ramps (27 on the
 *   original garage), with no 360 over its aisles.
 * Level 1 of the addition (SE-109, p4) is a covered deck and carries one 360, at its elevator: the split is an owner's
 * call in rule-evidence-audit.md; the rule keeps counting a covered deck.
 */
export type DeckLevel = "covered" | "roof" | "grade";
const ROOF_WORDS = /\broof\b/i;
const GRADE_WORDS = /\b(?:grade|ground|street\s+level)\b/i;

/** The level of a deck: by its own name first, else the Sheet's floor, name and title. */
export function deckLevel(sheet: Pick<Sheet, "name" | "titleBlock" | "buildingFloor">, name = ""): DeckLevel {
  if (ROOF_WORDS.test(name)) return "roof";
  if (GRADE_WORDS.test(name)) return "grade";
  const texts = [sheet.name, sheet.titleBlock?.drawingTitle ?? ""];
  if (isRoof(sheet.buildingFloor) || texts.some((text) => ROOF_WORDS.test(text))) return "roof";
  if (isGroundFloor(sheet.buildingFloor) || texts.some((text) => GRADE_WORDS.test(text))) return "grade";
  return "covered";
}

/** What a deck that takes no 360 count gets instead, as a hint prints it. */
export const DECK_LEVEL_WORDS: Record<Exclude<DeckLevel, "covered">, string> = {
  roof: "an open roof deck takes its cameras on its light poles, with domes at the stairs, elevators and ramps, so Plot gives it no 360 count",
  grade: "a parking deck at grade takes domes on its columns and at the ways in, booths, ramps, stairs and elevators, so Plot gives it no 360 count",
};

/**
 * How near an outline a camera may stand and still count as the room's, in feet: a camera hung on the room's wall stands
 * on the outline's line, and an outline traced by eye misses the wall by a little (fixes 108, blind test 6 job 03: C-4-11
 * and C-4-15 stood 0.02 in outside the corridors they watch). One foot is about a partition's thickness, so a camera in
 * the room next door, past the wall, does not count.
 */
export const EDGE_FT = 1;

/** Words in a camera's Location that name a place of the room's own kind. A deck's edge cameras always count. */
const KIND_WORDS: Record<RoomKind, RegExp> = {
  corridor: /\b(?:corr|corridor|corridors|hall|hallway)\b/i,
  studio: /\bstudios?\b/i,
  "rack room": /\b(?:cer|data|server|computer|equipment|racks?)\b/i,
  lockers: /\blockers?\b/i,
  "parking deck": /./,
  servery: /\bservery\b/i,
  store: /\b(?:store|shop|retail)\b/i,
  "coffee bar": /\b(?:coffee|espresso)\b/i,
};
/** Words that place a camera within a room, not name a room: "east end", "by the door", "northwest". */
const POSITION_WORDS = /\b(?:north|south|east|west|northeast|northwest|southeast|southwest|end|ends|side|corner|center|middle|mid|near|by|at|of|the|and|above|below|over|on|in|to|door|wall|ceiling|left|right|top|bottom|upper|lower|front|back|rear|camera|cam)\b/g;

/**
 * Whether a camera's Location names a room other than this one: it has words of its own beyond a room number and a
 * spot in the room, none of them the room's kind, and it is not this room's name. Fixes 110, blind test 6 job 03: on
 * Galaxy level 4, C-4-13 ("Vestibule 04R24") stood 0.07 in outside STUDIO 4D's outline and counted as its camera, and
 * C-4-14 ("Open Workspace 04Z41") counted for Corridor 4.
 */
export function namesAnotherRoom(location: string, roomName: string, kind: RoomKind): boolean {
  if (kind === "parking deck" || !location.trim() || sameRoom(location, roomName)) return false;
  const own = roomKey(roomName);
  if (own && ` ${roomKey(location)} `.includes(` ${own} `)) return false;
  if (KIND_WORDS[kind].test(location)) return false;
  const rest = placeWords(location).replace(POSITION_WORDS, " ").replace(/\b[0-9a-z-]*\d[0-9a-z-]*\b/g, " ");
  return /[a-z]{3,}/.test(rest);
}

/** A placed camera and its spot. */
type PlacedCamera = { readonly device: Device; readonly p: ConePoint };

/**
 * The cameras that are a room's: inside its outline, or whose Location is the room's name, or within EDGE_FT outside
 * its edge (a camera on the room's own wall), unless that edge camera's Location names another room or a traced Wall
 * stands between it and the room. `camera room` and `camera coverage` count a room's cameras with this one rule (fixes
 * 110, blind test 6 job 02: coverage counted C-P2-10, "Corridor C2R28", 1.8 in outside the outline, and camera room did
 * not, so one said the corridor had what it takes and the other asked for one more).
 */
export function roomCameras<T extends PlacedCamera>(placed: readonly T[], area: { readonly name: string; readonly ring: readonly ConePoint[] }, kind: RoomKind, edge: number, walls: readonly (readonly [ConePoint, ConePoint])[]): T[] {
  const key = area.name.trim().toLowerCase();
  return placed.filter((one) => {
    const location = one.device.fields?.location ?? "";
    if (location.trim().toLowerCase() === key) return true;
    const gap = ringGap(one.p, area.ring);
    if (gap === 0) return true;
    if (gap > edge) return false;
    return !namesAnotherRoom(location, area.name, kind) && !wallOffRing(one.p, area.ring, walls, edge);
  });
}

/** Longest run of words read as a room name, not a note. */
const LONGEST = 32;
/** A school's or a gym's studio is a classroom: no count by size. */
const NOT_STUDIO = /\b(?:art|arts|dance|music|yoga|fitness|pottery|ceramics|apartment|apt|cycling|spin)\b/i;
const KINDS: readonly [Exclude<RoomKind, "parking deck">, RegExp][] = [
  ["corridor", /^(?:[a-z&]+\s+){0,2}(?:corridor|corr\.|hallway)(?:\s+[a-z0-9-]+)?$/i],
  ["studio", /^(?:(?:tv|television|broadcast|film|photo|production|sound|recording|main)\s+studio(?:\s+[a-z0-9]{1,3})?|studio\s+[a-z0-9]{1,3})(?:\s*-\s*.*)?$/i],
  ["rack room", /^(?:(?:[0-9a-z]{1,3}\.)?cer|data\s+(?:center|hall|room)|server\s+room|computer\s+room|central\s+equipment\s+room)(?:\s+[0-9a-z]{1,3})?$/i],
  ["lockers", /^(?:(?:staff|employee|men'?s|women'?s|crew|talent)\s+)?locker(?:s|\s+room|\s+area|\s+alcove)?(?:\s+[0-9a-z.-]{1,6})?$/i],
  ["servery", /^(?:[a-z]+\s+)?servery(?:\s+[a-z0-9-]{1,8})?$/i],
  // A bare STORE is often a store room; a store's name says whose it is. A kitchen takes no count (rule-evidence-audit.md).
  ["store", /^(?:(?:company|gift|school|campus|spirit|book|retail)\s+(?:store|shop)|bookstore)(?:\s+[0-9a-z-]{1,8})?$/i],
  ["coffee bar", /^(?:coffee|espresso)\s+(?:bar|shop)(?:\s+[0-9a-z-]{1,8})?$/i],
];
/** On a garage's Sheet, an area named as a level, deck or parking floor is open deck. */
const DECK = /\b(?:deck|level|parking|garage|floor|aisles?|roof|bay)\b/i;
/** A Sheet that shows a parking garage: its name, title, building or the job's name says so. */
const GARAGE = /\b(?:garage|parking\s+(?:structure|deck|level)|car\s+park)\b/i;

/** Whether the Sheet shows a parking garage (blind test 6 job 01: "Second Level - Garage Addition", a plan with no words). */
export function garageSheet(sheet: Pick<Sheet, "name" | "titleBlock" | "building">, jobName = ""): boolean {
  return [sheet.name, sheet.titleBlock?.drawingTitle ?? "", sheet.building ?? "", jobName].some((text) => GARAGE.test(text));
}

/** The kind of room a name names, or null. A stair, lobby or way in is camera-must-see's, never a room here. */
export function roomKind(text: string, garage = false): RoomKind | null {
  const words = text.replace(/\s+/g, " ").trim();
  if (!words || words.length > LONGEST || mustSeeKind(words)) return null;
  const found = KINDS.find(([, test]) => test.test(words))?.[0] ?? null;
  if (found === "studio" && NOT_STUDIO.test(words)) return null;
  if (found) return found;
  return garage && DECK.test(words) ? "parking deck" : null;
}

/** Kinds whose name a plan often stacks on two lines ("COMPANY" over "STORE", "COFFEE" over "BAR"). */
const STACKED_KINDS: ReadonlySet<RoomKind> = new Set(["servery", "store", "coffee bar"]);

/**
 * The plan's words with a room name stacked on two lines read as one: a run and the run just under it, centered on each
 * other, whose words together name a servery, store or coffee bar. Job 01's level 10 plan (blind test 7) prints COMPANY
 * over STORE, COFFEE over BAR and SERVERY over NORTH, one word a line. Other kinds read as before.
 */
export function stackedRoomWords(words: readonly PlanWord[], garage = false): PlanWord[] {
  const used = new Set<PlanWord>();
  const joined: PlanWord[] = [];
  const mid = (word: PlanWord) => (word.x0 + word.x1) / 2;
  for (const top of words) {
    if (used.has(top) || top.turned) continue;
    const high = top.y1 - top.y0;
    const under = words.find((word) => word !== top && !used.has(word) && !word.turned && word.y0 >= top.y1 - high * 0.3 && word.y0 - top.y1 <= high * 0.8 && Math.abs(mid(word) - mid(top)) <= Math.max(top.x1 - top.x0, word.x1 - word.x0) / 2);
    if (!under) continue;
    const text = `${top.text.trim()} ${under.text.trim()}`;
    const kind = roomKind(text, garage);
    if (!kind || !STACKED_KINDS.has(kind)) continue;
    used.add(top).add(under);
    joined.push({ text, x0: Math.min(top.x0, under.x0), y0: top.y0, x1: Math.max(top.x1, under.x1), y1: under.y1 });
  }
  return joined.length ? [...words.filter((word) => !used.has(word)), ...joined] : [...words];
}

/** A room's size in feet: its area, and the length of the strip it makes (a corridor's length, a rack room's long side). */
export type RoomSize = { readonly sqFt: number; readonly longFt: number };

/**
 * A ring's area and strip length. A strip L long and W wide has a perimeter of 2(L + W) and an area of L x W, so
 * L = (P/2 + sqrt(P²/4 - 4A)) / 2; an L-shaped or looped corridor of one width measures close to its center line.
 */
export function roomSizeOf(ring: readonly ConePoint[], perFt: number): RoomSize {
  const sqFt = ringArea(ring) / perFt ** 2;
  const perimeter = ring.reduce((sum, p, i) => { const q = ring[(i + 1) % ring.length]!; return sum + Math.hypot(q.xIn - p.xIn, q.yIn - p.yIn); }, 0) / perFt;
  const half = perimeter / 2;
  const longFt = (half + Math.sqrt(Math.max(0, half * half - 4 * sqFt))) / 2;
  return { sqFt: Math.round(sqFt), longFt: Math.round(longFt) };
}

/** Cameras a room of this kind and size takes, by the rules above. One at least. */
export function roomTakes(kind: RoomKind, size: RoomSize): number {
  switch (kind) {
    case "corridor": return Math.max(1, Math.ceil(size.longFt / CORRIDOR_FT_EACH));
    case "studio": return Math.max(1, Math.round(size.sqFt / STUDIO_SQ_FT_EACH));
    case "rack room": return 2 * Math.max(1, Math.round(size.longFt / AISLE_FT));
    case "lockers": return LOCKERS_EACH;
    case "parking deck": return Math.max(1, Math.round(size.sqFt / DECK_SQ_FT_EACH));
    case "servery": return Math.max(1, Math.round(size.sqFt / SERVERY_SQ_FT_EACH));
    case "store": return Math.max(1, Math.round(size.sqFt / STORE_SQ_FT_EACH));
    case "coffee bar": return COFFEE_BAR_EACH;
  }
}

/** The rule in words, as a hint prints it. */
export const RULE_WORDS: Record<RoomKind, string> = {
  corridor: "a corridor takes one camera for each 50 ft of its length, aimed down it",
  studio: "a studio takes one camera for each 1,000 sq ft, on its light grid",
  "rack room": "a rack room takes a camera at each end of each aisle, an aisle for each 7 ft of its length",
  lockers: "lockers take one camera, at the lockers or at the door of a room where people change, never inside it",
  "parking deck": "an open parking deck takes one 360 camera for each 8,000 sq ft, over its drive aisles, with domes at the stairs, ramps, elevators and ways in",
  servery: "a servery takes one dome for each 250 sq ft, plus a wide view camera over each serving counter",
  store: "a store takes one camera for each 150 sq ft, one of them at its door",
  "coffee bar": "a coffee bar takes 2 wide view cameras along its counter",
};

/** A room that takes more cameras than it has. `size`, `takes` only for a room Plot can measure (an outline on a scaled plan). */
export type RoomShort = {
  readonly name: string;
  readonly kind: RoomKind;
  readonly at: ConePoint;
  /** An outlined room or area, the plan's words, or a corridor the plan names measured off its lines (corridor-walk.ts). */
  readonly from: "area" | "plan" | "lines";
  readonly size?: RoomSize;
  readonly takes?: number;
  /** Cameras in it now: for a parking deck, its 360 cameras. */
  readonly now: number;
  /** A parking deck's other cameras (domes). */
  readonly others?: number;
  /** The tags of the cameras counted in `now`, a multi-head camera with its heads ("C-2-28 (2 heads)"). */
  readonly counted?: readonly string[];
  /** A corridor measured off the plan's lines: what corridor-cameras.ts counted, for a dual head's spot (fixes 125). */
  readonly corridor?: CorridorCount;
};

const center = (ring: readonly ConePoint[]): ConePoint => ({
  xIn: Math.round((ring.reduce((sum, p) => sum + p.xIn, 0) / ring.length) * 100) / 100,
  yIn: Math.round((ring.reduce((sum, p) => sum + p.yIn, 0) / ring.length) * 100) / 100,
});

/** How near a camera stands to a room's name on the plan to count as its camera, in feet: half a corridor's spacing. */
export const CORRIDOR_NEAR_FT = CORRIDOR_FT_EACH / 2;

/** What roomsShort finds: the rooms short of cameras, and the rooms the plan's words name that have a camera near but no size Plot can see. */
export type RoomsFound = {
  readonly short: readonly RoomShort[];
  readonly unmeasured: readonly { readonly name: string; readonly kind: RoomKind; readonly count: number }[];
  readonly extraDomes?: readonly DeckDomes[];
  /** Every corridor measured off the plan's lines, with what it takes and the cameras it counted, short or not. */
  readonly measured?: readonly RoomShort[];
};

/** Kinds whose count grows with size: a room of these read only from words needs an outline for a count. */
const SIZED: ReadonlySet<RoomKind> = new Set(["corridor", "studio", "rack room", "parking deck", "servery", "store"]);

/** Whether a room's count grows with its size, so a room read only from words needs an outline for a count. */
export const sizedKind = (kind: RoomKind): boolean => SIZED.has(kind);


/** A deck's domes that stand on open deck, away from its stairs, ramps, elevators and ways in. */
export type DeckDomes = { readonly deck: string; readonly tags: readonly string[] };

/**
 * The job round the Sheet: its other Sheets, for a room named on two Sheets or seen from the floor above; the cameras of
 * the floor's other Sheets (camera-must-see.ts FloorCameras); and the corridors the plan names, measured off its lines.
 */
export type RoomJob = { readonly sheets: readonly Sheet[]; readonly floor?: FloorCameras; readonly corridors?: readonly MeasuredCorridor[] };

/**
 * A view counts for a room's name only from a camera that could stand in the room, when the plan has no traced Walls to
 * stop it: a corridor camera aims down its corridor, so within one corridor spacing; a locker room's camera hangs in it, so
 * none (its nearness counts instead). Blind test 6 job 02: the corridor and lobby cameras' views reached the Galaxy
 * cellar's LOCKERS words through walls nobody traced, from 22 to 24 ft away, and no locker room asked for a camera.
 * Studios and rack rooms are big rooms whose cameras hang inside and aim across them, so any view counts.
 */
const VIEW_REACH_FT: Record<RoomKind, number> = { corridor: CORRIDOR_FT_EACH, studio: Infinity, "rack room": Infinity, lockers: 0, "parking deck": Infinity, servery: Infinity, store: 0, "coffee bar": 0 };

/** Words a dome's Location or a plan word near it may carry that put it at a deck's stair, ramp, elevator or way in. */
const DECK_SPOT = /\b(?:booth|gate|door|office|kiosk|cashier|pay|entry|exit|entrance|vestibule|lobby|stair|ramp|elev)/i;

/**
 * The rooms on the Sheet that take more cameras than they have. A named room or area (an outlined room, a Sheet area) is
 * measured on a scaled plan, and its cameras counted inside it, or within EDGE_FT of its edge: it is listed when it holds
 * fewer than it takes. A deck at grade or on the roof takes no count (deckLevel). A room the plan's own words name has no
 * size Plot can see, so it is listed only when no camera stands near it (CORRIDOR_NEAR_FT for a corridor, else NEAR_FT),
 * sees it (VIEW_REACH_FT with no traced Walls) or, for a name that names one room, names it in its Location; one with a
 * camera near goes under `unmeasured` when its count grows with its size, so the designer can outline it. A word is
 * left out when it names a room you outlined on this Sheet, or one outlined only on another Sheet of the same floor, or
 * a room of another floor seen from above (camera-room-words.ts). One name the plan prints twice is one room.
 * `allRound` says which cameras are 360 cameras, for a parking deck; a covered deck's other cameras that stand on open
 * deck, away from its stairs, ramps, elevators and ways in, come back under `extraDomes`.
 */
export function roomsShort(sheet: Sheet, cameras: readonly Device[], spots: readonly CameraSpot[], words: readonly PlanWord[], garage: boolean, allRound: (device: Device) => boolean, job: RoomJob = { sheets: [] }): RoomsFound {
  const here = cameras.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id && isWork(device));
  const placed = here.flatMap((device) => (device.placement.kind === "placed" ? [{ device, p: { xIn: device.placement.xIn, yIn: device.placement.yIn } }] : []));
  const perFt = paperInPerFt(sheet);
  const edge = perFt ? EDGE_FT * perFt : 0;
  const shown = perFt ? wordsShownOn(sheet, words, placed.filter((one) => !job.floor?.visiting?.has(one.device.id)).map((one) => one.p)) : [];
  const middle = (word: PlanWord): ConePoint => ({ xIn: Math.round(((word.x0 + word.x1) / 2) * 100) / 100, yIn: Math.round(((word.y0 + word.y1) / 2) * 100) / 100 });
  const spotWords = shown.filter((word) => DECK_SPOT.test(word.text) || mustSeeKind(word.text));
  const extraDomes: DeckDomes[] = [];
  const named = namedAreas(sheet).map((area) => ({ ...area, kind: roomKind(area.name, garage) }));
  const wallLines = planWalls(sheet);
  const areas = named.flatMap((area): RoomShort[] => {
    const kind = area.kind;
    if (!kind || (kind === "parking deck" && deckLevel(sheet, area.name) !== "covered")) return [];
    const inside = roomCameras(placed, area, kind, edge, wallLines);
    const counted = kind === "parking deck" ? inside.filter((one) => allRound(one.device)) : inside;
    if (kind === "parking deck" && perFt) {
      // The engineer's covered decks hang domes only at the stairs, ramps and elevator (SE-110 to SE-114): a dome on open
      // deck watches what the 360s over the aisles see.
      const atSpot = (one: (typeof inside)[number]) => DECK_SPOT.test(one.device.fields?.location ?? "") || !!mustSeeKind(one.device.fields?.location ?? "") || spotWords.some((word) => Math.hypot(middle(word).xIn - one.p.xIn, middle(word).yIn - one.p.yIn) / perFt <= NEAR_FT);
      const tags = inside.filter((one) => !allRound(one.device) && !atSpot(one)).map((one) => one.device.name);
      if (tags.length) extraDomes.push({ deck: area.name.trim(), tags });
    }
    const base = { name: area.name.trim(), kind, at: center(area.ring), from: "area" as const, now: counted.length, ...(kind === "parking deck" ? { others: inside.length - counted.length } : {}), ...(counted.length ? { counted: counted.map((one) => one.device.name) } : {}) };
    if (!perFt) return counted.length ? [] : [base];
    const size = roomSizeOf(area.ring, perFt);
    const takes = roomTakes(kind, size);
    return counted.length < takes ? [{ ...base, size, takes }] : [];
  });
  const extra = extraDomes.length ? { extraDomes } : {};
  if (!perFt) return { short: areas, unmeasured: [], ...extra };
  const walls = wallLines.length > 0;
  const seen = (p: ConePoint, kind: RoomKind): boolean => spots.some((spot) => {
    const reach = walls ? Infinity : VIEW_REACH_FT[kind];
    if (spot.device.placement.kind !== "placed" || !(reach > 0)) return false;
    const far = Math.hypot(spot.device.placement.xIn - p.xIn, spot.device.placement.yIn - p.yIn) / perFt;
    return far <= reach && spot.cone.some((ring) => insideRing(p, ring));
  });
  const locations = here.map((device) => ` ${placeWords(device.fields?.location ?? "")} `);
  const floorLocations = (job.floor?.locations ?? []).map((one) => ` ${placeWords(one)} `);
  const measured = corridorCounts(job.corridors ?? [], placed, spots, perFt, edge);
  const outlined = named.filter((area) => area.kind);
  const sameFloor = job.sheets.filter((one) => one.id !== sheet.id && one.buildingFloor === sheet.buildingFloor && (one.building ?? "") === (sheet.building ?? ""));
  const elsewhere = sameFloor.flatMap((one) => namedAreas(one).map((area) => area.name));
  const usedLines = new Set<(typeof measured)[number]>();
  // A note about another floor or a callout's title reads like a room's name but names none here (plan-word-notes.ts).
  const notes = notRoomNames(shown.filter((word) => roomKind(word.text.replace(/\s+/g, " ").replace(/[\s\-–:]+$/, "").trim(), garage)), shown);
  const found = stackedRoomWords(shown.filter((word) => !notes.has(word)), garage).flatMap((word): { room: RoomShort; key: string | null; covered: boolean }[] => {
    const name = word.text.replace(/\s+/g, " ").replace(/[\s\-–:]+$/, "").trim();
    const kind = roomKind(name, garage);
    if (!kind || !(word.x1 > word.x0)) return [];
    const at = middle(word);
    // A word in or on the edge of a room you outlined, or naming one, is that room, measured above.
    if (outlined.some((area) => nearRing(at, area.ring, edge) || sameRoom(name, area.name))) return [];
    const one = namesOneRoom(name);
    // A room outlined only on the Sheet past the match line is that Sheet's; a room of another floor is counted there.
    if (one && (elsewhere.some((other) => sameRoom(name, other)) || otherFloorsRoom(name, sheet, job.sheets))) return [];
    // A corridor measured off the plan's lines is counted by its length (corridor-cameras.ts); one whose line another corridor's
    // name already measured is that corridor.
    const lines = kind === "corridor" ? measured.find((one) => Math.hypot(one.at.xIn - at.xIn, one.at.yIn - at.yIn) < 0.02) : undefined;
    const number = roomNumberOf(word, shown);
    if (lines) {
      // A stretch another name measured, a stub of another corridor or one counted on the other half's Sheet: no row.
      // The same name printed twice at one spot (a PDF that draws its words twice) is one row.
      if (!lines.size || lines.stub || usedLines.has(lines)) return [];
      usedLines.add(lines);
      // Its cameras: each head that looks down it (corridor-cameras.ts), and each camera on the floor whose Location
      // names its number, each camera once.
      const namesIt = (location: string) => namesNumber(` ${placeWords(location)} `, number);
      const hereNamed = number ? here.filter((device) => namesIt(device.fields?.location ?? "") && !lines.cameras.some((cam) => cam.device.id === device.id)).map((device) => device.name) : [];
      const floorNamed = number ? (job.floor?.locations ?? []).flatMap((loc, k) => (namesIt(loc) ? [job.floor?.locationTags?.[k] ?? loc] : [])) : [];
      const now = lines.heads + hereNamed.length + floorNamed.length;
      const takes = roomTakes(kind, lines.size);
      const counted = [...lines.cameras.map(countedTag), ...hereNamed, ...floorNamed];
      return [{ room: { name, kind, at, from: "lines" as const, size: lines.size, takes, now, ...(counted.length ? { counted } : {}), corridor: lines }, key: null, covered: now >= takes }];
    }
    const near = kind === "corridor" ? CORRIDOR_NEAR_FT : NEAR_FT;
    const key = placeWords(name);
    // A camera past a traced Wall is the next room's, however near (fixes 110: job 02's corridor camera 9.3 ft from LOCKERS).
    // A camera whose Location names the room number printed under the name counts, on any Sheet of the floor (fixes 118).
    const covered = seen(at, kind) || placed.some((cam) => Math.hypot(cam.p.xIn - at.xIn, cam.p.yIn - at.yIn) / perFt <= near && !wallBetween(cam.p, at, wallLines)) || (one && [...locations, ...floorLocations].some((loc) => loc.includes(` ${key} `))) || [...locations, ...floorLocations].some((loc) => namesNumber(loc, number));
    // A coffee bar takes 2 along its counter: one camera near its name is not all it takes.
    const nearCount = kind === "coffee bar" ? placed.filter((cam) => Math.hypot(cam.p.xIn - at.xIn, cam.p.yIn - at.yIn) / perFt <= near && !wallBetween(cam.p, at, wallLines)).length : 0;
    const fewer = covered && kind === "coffee bar" && nearCount < COFFEE_BAR_EACH ? { takes: COFFEE_BAR_EACH, now: nearCount } : null;
    return [{ room: { name, kind, at, from: "plan" as const, now: 0, ...(fewer ?? {}) }, key: one ? key : null, covered: covered && !fewer }];
  });
  const coveredNames = new Set(found.flatMap((one) => (one.covered && one.key ? [one.key] : [])));
  const listed = new Set<string>();
  const plan = found.flatMap((one): RoomShort[] => {
    if (one.covered || (one.key && (coveredNames.has(one.key) || listed.has(one.key)))) return [];
    if (one.key) listed.add(one.key);
    return [one.room];
  });
  const unmeasured = new Map<string, { name: string; kind: RoomKind; count: number }>();
  for (const one of found) {
    if (!one.covered || !SIZED.has(one.room.kind) || one.room.from === "lines") continue;
    const id = one.key ?? one.room.name.toUpperCase();
    const was = unmeasured.get(id);
    if (was) { if (!one.key) was.count += 1; } else unmeasured.set(id, { name: one.room.name, kind: one.room.kind, count: 1 });
  }
  const measuredRows = found.flatMap((one) => (one.room.from === "lines" ? [one.room] : []));
  return { short: [...areas, ...plan], unmeasured: [...unmeasured.values()], ...extra, ...(measuredRows.length ? { measured: measuredRows } : {}) };
}
