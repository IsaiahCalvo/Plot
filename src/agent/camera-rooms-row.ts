import { insideRing, type cameraSpots } from "../document/camera-area.ts";
import { cameraKinds } from "../document/camera-plan.ts";
import { roomKind, roomSizeOf, roomsShort, roomTakes, RULE_WORDS, type RoomKind, type RoomShort } from "../document/camera-room-rules.ts";
import { namedAreas } from "../document/sheet-named-areas.ts";
import type { PlanWord } from "../document/plan-places.ts";
import { paperInPerFt } from "../document/range-resolve.ts";
import { isCamera } from "../document/set-schedules/camera.ts";
import { isWork } from "../document/device-status.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import type { ConePoint } from "../document/view-cone-geometry.ts";

type Host = Parameters<typeof cameraSpots>[0];
type Spots = ReturnType<typeof cameraSpots>;

/** Most rooms listed under rooms; the hint gives the full count. */
const ROOMS_MOST = 25;

/** A multisensor or fisheye sees all round. */
const allRoundSpot = (spot: Spots[number]): boolean => spot.angleDeg >= 300;

/** The job's dome and its 360 camera (else the library's), by name, for the rows. */
function cameraNames(host: Host): { dome: string; disc: string } {
  const kinds = cameraKinds(host as never, "observe", null);
  const dome = kinds.find((one) => one.sweepDeg < 300 && one.onJob)?.product ?? "dome";
  const disc = (kinds.find((one) => one.sweepDeg >= 300 && one.onJob) ?? kinds.find((one) => one.sweepDeg >= 300))?.product ?? "360 camera";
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

/**
 * The rooms on the Sheet that take more cameras than they have, by their kind and size (camera-room-rules.ts), with the
 * camera to add. Null for none. On a garage's Sheet with no deck outlined, says how to outline one for a count, since a
 * plan with no words shows Plot no deck (blind test 6 job 01).
 */
export function roomsRow(host: Host, sheet: Sheet, spots: Spots, words: readonly PlanWord[], job: string, garage: boolean) {
  const cameras = host.devices.filter((device) => isCamera(host as never, device));
  const round = new Set(spots.filter(allRoundSpot).map((spot) => spot.device.id));
  const { short, unmeasured } = roomsShort(sheet, cameras, spots, paperInPerFt(sheet) ? words : [], garage, (device) => round.has(device.id));
  const names = cameraNames(host);
  const number = drawingNumber(sheet.id);
  const deckOutlined = namedAreas(sheet).some((area) => roomKind(area.name, garage) === "parking deck");
  const outline = (name: string) => `plot paging room "${job}" ${number} --name "${name}" --area "x,y x,y"`;
  const deckWords = garage && !deckOutlined
    ? ` This Sheet shows a parking garage: ${RULE_WORDS["parking deck"]}. Plot can't see a deck's edge on this plan, so outline each deck with ${outline("Level deck")} and run this again for a count.`
    : "";
  const toOutline = unmeasured.length ? { toOutline: unmeasured.map((one) => ({ place: one.name, kind: one.kind, ...(one.count > 1 ? { count: one.count } : {}) })) } : {};
  if (short.length === 0 && unmeasured.length === 0) return deckWords ? { hint: `${deckWords.trim()} A hint only.` } : null;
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
  const blind = [...unsized.filter((one) => one.kind !== "lockers").map((one) => ({ name: one.name, kind: one.kind, count: 1 })), ...unmeasured.filter((one) => !unsized.some((u) => u.name === one.name))];
  const shown = blind.map((one) => `${one.name.replace(/\.$/, "")}${one.count > 1 ? ` (${one.count} spots)` : ""}`);
  const example = blind[0] ? `${blind[0].name}${blind[0].count > 1 ? " 1" : ""}` : "";
  const size = blind.length ? ` Plot reads ${blind.length === 1 ? "this room" : "these rooms"} only from the plan's words and can't see ${blind.length === 1 ? "its" : "their"} size, so it can't count ${blind.length === 1 ? "its" : "their"} cameras: ${listWords(shown)}. Outline each with ${outline(example)} and run this again for a count.` : "";
  if (short.length === 0) return { ...toOutline, hint: `${rulesFor(blind.map((one) => one.kind))}${size}${deckWords} A hint only.` };
  const first = sized[0];
  const more = unsized.length ? ` ${unsized.length} more ${unsized.length === 1 ? "has" : "have"} no camera near ${unsized.length === 1 ? "its" : "their"} name.` : "";
  const lead = first
    ? `${plural(sized.length, "room")} here ${sized.length === 1 ? "takes" : "take"} more cameras than ${sized.length === 1 ? "it has" : "they have"}. The first is ${first.name}, at ${first.at.xIn},${first.at.yIn}: it takes ${plural(first.takes!, cameraFor(first.kind, names))} and has ${first.now}${first.others ? ` (and ${plural(first.others, "other camera")})` : ""}.${more}`
    : `${plural(short.length, "room")} here ${short.length === 1 ? "has" : "have"} no camera near ${short.length === 1 ? "its" : "their"} name yet. The first is ${unsized[0]!.name}, at ${unsized[0]!.at.xIn},${unsized[0]!.at.yIn}.`;
  return {
    places: short.slice(0, ROOMS_MOST).map(row),
    ...toOutline,
    hint: `${lead} ${rulesFor(short.map((one) => one.kind))} Put each with plot device add --at.${size}${deckWords} A hint only.`,
  };
}

/** For --area: the rule for a room of a known kind, by its name (or open deck on a garage's Sheet), and the cameras it holds. */
export function areaRoomRow(host: Host, sheet: Sheet, ring: readonly ConePoint[], name: string | undefined, spots: Spots, garage: boolean) {
  const kind = name ? roomKind(name, garage) : garage ? "parking deck" : null;
  const perFt = paperInPerFt(sheet);
  if (!kind || !perFt) return null;
  const size = roomSizeOf(ring, perFt);
  const takes = roomTakes(kind, size);
  const round = new Set(spots.filter(allRoundSpot).map((spot) => spot.device.id));
  const inside = host.devices.filter((device) => isCamera(host as never, device) && isWork(device) && device.placement.kind === "placed" && device.placement.sheetId === sheet.id && insideRing(device.placement, ring));
  const has = kind === "parking deck" ? inside.filter((device) => round.has(device.id)).length : inside.length;
  const camera = cameraFor(kind, cameraNames(host));
  const rule = RULE_WORDS[kind];
  const ask = has >= takes ? `It has ${has}.` : `It has ${has}: add ${plural(takes - has, camera)}.`;
  return { kind, takes, has, camera, hint: `${rule.charAt(0).toUpperCase()}${rule.slice(1)}, so this one takes ${takes}. ${ask} A hint only.` };
}

