import { modelView, type cameraSpots } from "../document/camera-area.ts";
import { cameraKinds } from "../document/camera-plan.ts";
import { DECK_LEVEL_WORDS, deckLevel, EDGE_FT, roomCameras, roomKind, roomSizeOf, roomsShort, roomTakes, RULE_WORDS, sizedKind, type DeckDomes, type RoomKind, type RoomShort } from "../document/camera-room-rules.ts";
import { planWalls } from "../document/view-cone-resolve.ts";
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
function cameraNames(host: Host): { dome: string; disc: string } {
  const kinds = cameraKinds(host as never, "observe", null);
  const dome = kinds.find((one) => one.sweepDeg < 300 && one.onJob)?.product ?? "dome";
  const onJob = kinds.filter((one) => one.sweepDeg >= 300 && one.onJob);
  const heads = (one: (typeof onJob)[number]) => modelView(one.product, one.heightFt)?.heads ?? 1;
  const multi = onJob.filter((one) => heads(one) > 1).sort((a, b) => heads(b) - heads(a))[0];
  const disc = (multi ?? onJob[0] ?? kinds.find((one) => one.sweepDeg >= 300))?.product ?? "360 camera";
  return { dome, disc };
}

const cameraFor = (kind: RoomKind, names: { dome: string; disc: string }): string => (kind === "parking deck" ? names.disc : names.dome);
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
export function roomsRow(host: Host, sheet: Sheet, spots: Spots, words: readonly PlanWord[], job: string, garage: boolean) {
  const cameras = host.devices.filter((device) => isCamera(host as never, device));
  const round = new Set(spots.filter(allRoundSpot).map((spot) => spot.device.id));
  const { short, unmeasured, extraDomes } = roomsShort(sheet, cameras, spots, paperInPerFt(sheet) ? words : [], garage, (device) => round.has(device.id), { sheets: allSheets(host as never) });
  const names = cameraNames(host);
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
  const extra = extraDomesRow(extraDomes ?? [], names.disc);
  const toOutline = unmeasured.length ? { toOutline: unmeasured.map((one) => ({ place: one.name, kind: one.kind, ...(one.count > 1 ? { count: one.count } : {}) })) } : {};
  if (short.length === 0 && unmeasured.length === 0) return deckWords || extra.hint ? { ...extra.row, hint: `${`${deckWords}${extra.hint}`.trim()} A hint only.` } : null;
  const row = (one: RoomShort) => ({
    place: one.name,
    kind: one.kind,
    at: `${one.at.xIn},${one.at.yIn}`,
    camera: cameraFor(one.kind, names),
    from: one.from === "area" ? "a room or area you named" : "the plan's words",
    ...(one.size ? { sqFt: one.size.sqFt, ...(one.kind === "corridor" || one.kind === "rack room" ? { lengthFt: one.size.longFt } : {}) } : {}),
    ...(one.takes !== undefined ? { takes: one.takes } : {}),
    has: one.now,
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
  const lead = first
    ? `${plural(sized.length, "room")} here ${sized.length === 1 ? "takes" : "take"} more cameras than ${sized.length === 1 ? "it has" : "they have"}. The first is ${first.name}, at ${first.at.xIn},${first.at.yIn}: it takes ${plural(first.takes!, cameraFor(first.kind, names))} and has ${first.now}${first.others ? ` (and ${plural(first.others, "other camera")})` : ""}.${more}`
    : `${plural(short.length, "room")} here ${short.length === 1 ? "has" : "have"} no camera near ${short.length === 1 ? "its" : "their"} name yet. The first is ${unsized[0]!.name}, at ${unsized[0]!.at.xIn},${unsized[0]!.at.yIn}.`;
  return {
    places: short.slice(0, ROOMS_MOST).map(row),
    ...toOutline,
    ...extra.row,
    hint: `${lead} ${rulesFor(short.map((one) => one.kind))} Put each with plot device add --at.${size}${deckWords}${extra.hint} A hint only.`,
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
  const camera = cameraFor(kind, cameraNames(host));
  const rule = RULE_WORDS[kind];
  const ask = has >= takes ? `It has ${has}.` : `It has ${has}: add ${plural(takes - has, camera)}.`;
  return { kind, takes, has, camera, hint: `${rule.charAt(0).toUpperCase()}${rule.slice(1)}, so this one takes ${takes}. ${ask} A hint only.` };
}
