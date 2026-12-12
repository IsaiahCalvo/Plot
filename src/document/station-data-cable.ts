import { cableTypeByCode, findCableType, gaugeText, type CableType } from "./cable-types.ts";
import { cableSpecText } from "./device-links.ts";
import { deviceSystem, isHeadEnd } from "./closet-homes.ts";
import { findBlock, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { isMasterStation } from "./master-station-cable.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { findTypical } from "./typicals.ts";

/**
 * An intercom station rides the data cable the job's cameras ride (KAL-612 fixes 114). Community School 35 (blind test
 * set 7 job 02, SE-000 and SE-100 p1 to p2): the engineer's cable I, "23 AWG / 4 pair CAT5E", serves "IP CCTV camera,
 * network", and every intercom tag reads "1/I" beside the cameras' (door stations 1-IC-24-24 and 1-IC-28-28, masters
 * 1-IC-26-26 and 1-IC-29-29). Plot left the IX-DA door stations and the IX-MV7-W master on CAT 6. Aiphone's IX system
 * runs on CAT 5e or better, so the station takes the job's cable.
 *
 * The job's data cable: the one indoor CAT 5e, 6 or 6A cable every camera on the job's work rides, when someone chose
 * it by hand on at least one camera. A station follows it only from Plot's stock CAT 6 (A1): a Typical that names
 * CAT 6A, or a cable typed on the station, keeps its own.
 */

const STOCK = "A1";

const typeOf = (doc: Pick<PlotDocument, "cableTypes">, id: string): CableType | undefined => findCableType(doc.cableTypes, id);

/** CAT 5e, 6 or 6A for use inside a building, by its words (an owner's added CAT 5e may name no "data"). */
function indoorCat(type: CableType | undefined): boolean {
  if (!type || !/^CAT (5e|6|6A|6E)$/.test(gaugeText(type))) return false;
  return !/outdoor|burial|extended reach/i.test(`${type.description} ${type.application} ${type.installation}`);
}

/** The code of the job's data cable, or null when the cameras ride more than one or none was chosen by hand. */
export function cameraDataCode(doc: Pick<PlotDocument, "devices" | "stencil" | "typicals" | "cableTypes">): string | null {
  const ids = new Set<string>();
  let chosen = false;
  for (const device of doc.devices) {
    if (!isWork(device) || deviceSystem(doc as never, device) !== "video" || isHeadEnd(doc as never, device)) continue;
    const cable = device.cable;
    if (!cable || cable.kind !== "list" || cable.items.length !== 1) return null;
    const type = typeOf(doc, cable.items[0]!.cableTypeId);
    if (!indoorCat(type)) return null;
    ids.add(type!.id);
    chosen ||= cable.override === true;
  }
  if (ids.size !== 1 || !chosen) return null;
  return typeOf(doc, [...ids][0]!)?.code ?? null;
}

/** A door Typical that draws an intercom door station (Aiphone IX-DA, a video door station). */
function drawsDoorStation(doc: Pick<PlotDocument, "typicals">, device: Device): boolean {
  if (device.typical?.kind !== "ref") return false;
  const typical = findTypical(doc.typicals, device.typical.typicalId);
  return Boolean(typical?.parts.some((part) => /door station|intercom station|video intercom/i.test(`${part.description} ${part.partNumber}`)));
}

/** An intercom station on the job's work: a master station, an intercom Block, or a door whose Typical draws a station. */
function isStation(doc: PlotDocument, device: Device): boolean {
  if (!isWork(device)) return false;
  if (isMasterStation(doc, device)) return true;
  if (findBlock(doc.stencil, device.blockId)?.categoryId === "intercoms") return true;
  return drawsDoorStation(doc, device);
}

/** The station's one indoor CAT cable code in its cable list, or null when it has none or several. */
function stationCode(doc: PlotDocument, device: Device): string | null {
  const cable = device.cable;
  if (!cable || cable.kind !== "list") return null;
  const cats = cable.items.flatMap((item) => {
    const type = typeOf(doc, item.cableTypeId);
    return indoorCat(type) ? [type!.code] : [];
  });
  return cats.length === 1 ? cats[0]! : null;
}

/** The station's cable words with its CAT code swapped: "L,(3)D1,A1,E1" to "L,(3)D1,A5,E1". */
function swapped(text: string, from: string, to: string): string {
  return text.split(",").map((part) => part.trim().replace(new RegExp(`^(\\(\\d+\\))?${from}$`, "i"), (_m, count: string | undefined) => `${count ?? ""}${to}`)).join(",");
}

/**
 * After a step, each intercom station follows the job's data cable: a station new in this step on stock CAT 6, and a
 * station that rode the old job cable (stock CAT 6 when there was none) and kept it through this step. When the cameras
 * stop sharing one chosen cable, a station that followed them goes back to CAT 6.
 */
export function stationDataCableSteps(before: PlotDocument, next: PlotDocument): PlotAction[] {
  const was = cameraDataCode(before) ?? STOCK;
  const now = cameraDataCode(next) ?? STOCK;
  if (!cableTypeByCode(next.cableTypes, now)) return [];
  const old = new Map(before.devices.map((device) => [device.id, device]));
  const moves = next.devices.flatMap((device): PlotAction[] => {
    if (!isStation(next, device)) return [];
    const code = stationCode(next, device);
    if (!code || code.toUpperCase() === now.toUpperCase()) return [];
    const prior = old.get(device.id);
    const priorCode = prior ? stationCode(before, prior) : null;
    const follows = prior ? priorCode === code && code.toUpperCase() === was.toUpperCase() && was !== now : code.toUpperCase() === STOCK;
    if (!follows) return [];
    return [{ type: "setDeviceLinkText", deviceId: device.id, field: "cable", text: swapped(cableSpecText(device.cable, next.cableTypes), code, now) }];
  });
  return [...moves, ...typicalFollowSteps(next, moves)];
}

/**
 * A station Typical prints the cable its stations ride (KAL-612 fixes 123, School 35 round 3 gap 14): the A52 detail and
 * the panel's Termination Schedule printed A1 while each IX-DA door station ran the job's A5 (CAT 5e) on the Cable
 * Schedule and BOM. The engineer's set tags every intercom run with the cameras' cable I, "23 AWG / 4 pair CAT5E"
 * (SE-000 p1, SE-100 p2), and Aiphone runs the IX system on CAT 5e or better (IX Series system design guide). When
 * every Device on the Typical is a station on one CAT cable and the Typical's own data run names another, the run, its
 * default cable and its PoE note take the stations' code. A Typical whose stations ride two cables keeps its own.
 */
function typicalFollowSteps(next: PlotDocument, moves: readonly PlotAction[]): PlotAction[] {
  const moved = new Map(moves.flatMap((move) => (move.type === "setDeviceLinkText" ? [[move.deviceId, move.text] as const] : [])));
  const codeOf = (device: Device): string | null => {
    const text = moved.get(device.id);
    if (text === undefined) return stationCode(next, device);
    const cats = text.split(",").map((part) => part.trim().replace(/^\(\d+\)/, "")).filter((code) => indoorCat(cableTypeByCode(next.cableTypes, code)));
    return cats.length === 1 ? cats[0]! : null;
  };
  return next.typicals.flatMap((typical): PlotAction[] => {
    const wiring = typical.wiring;
    if (!wiring) return [];
    const on = next.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id);
    if (on.length === 0 || !on.every((device) => isStation(next, device))) return [];
    const codes = new Set(on.map(codeOf));
    const want = codes.size === 1 ? [...codes][0] : null;
    if (!want) return [];
    // The Typical's one data run: a CAT cable that plugs into a part and carries no wires.
    const runs = wiring.cables.filter((cable) => cable.plugTo && cable.conductors.length === 0 && indoorCat(cableTypeByCode(next.cableTypes, cable.code)));
    if (runs.length !== 1 || runs[0]!.code.toUpperCase() === want.toUpperCase()) return [];
    const from = runs[0]!.code;
    const token = new RegExp(`\\b${from}\\b`, "g");
    // Only a PoE note that names no CAT words takes the new code ("on PoE (A1, 802.3af)"); "CAT6 (A1)" stays as written.
    const note = (line: string) => (/PoE/.test(line) && !/CAT\s?\d/i.test(line) ? line.replace(token, want) : line);
    const notes = wiring.notes ? { ...wiring.notes, paragraphs: wiring.notes.paragraphs.map(note) } : undefined;
    const cables = wiring.cables.map((cable) => (cable === runs[0] ? { ...cable, code: want } : cable));
    const wantType = cableTypeByCode(next.cableTypes, want)!;
    const fromType = cableTypeByCode(next.cableTypes, from);
    const defaultCable = typical.defaultCable.kind === "list" && fromType
      ? { ...typical.defaultCable, items: typical.defaultCable.items.map((item) => (item.cableTypeId === fromType.id ? { ...item, cableTypeId: wantType.id } : item)) }
      : typical.defaultCable;
    return [
      { type: "setTypicalWiring", typicalId: typical.id, wiring: { ...wiring, cables, ...(notes ? { notes } : {}) } },
      { type: "editTypical", typicalId: typical.id, patch: { notes: typical.notes.map(note), defaultCable } },
    ];
  });
}
