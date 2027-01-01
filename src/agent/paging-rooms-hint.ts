import type { PlotDocument } from "../document/model.ts";
import { deviceField, findBlock } from "../document/device.ts";
import { isExisting, isWork } from "../document/device-status.ts";
import { deviceBuilding } from "../document/closet-homes.ts";
import { isHornDevice } from "../document/plan-symbols.ts";
import { ampsOnExistingWiring } from "../document/systems/paging-amp-sizing.ts";
import { drawingNumber } from "../document/sheet.ts";
import { deviceWordsOf, insideCrop, namesADevice, roomWords, type SeenLabel } from "../sheet/room-match.ts";
import { inkCrossings, roomInSight } from "../sheet/room-sight.ts";
import { readLabelsNode } from "./plan-rooms-cli.ts";
import { readPdfText } from "./plan-text.ts";
import { decodeUnderlayBytes } from "../document/underlay.ts";
import { CEILING_FT, ROOM_SQ_FT_PER_SPEAKER, roomCounts, speakersOn } from "../document/systems/speaker-rooms.ts";

/**
 * The rooms EDC puts a paging speaker in that a designer skips: stairs, toilets, small offices and closets. EDC's OWNCS
 * design (blind test 2 job 08, Nyquist PA Rev G p.7) covers Stair A, B and C on each floor, every ADA, boys' and girls'
 * WC, the janitor and IT closets, MDF 106, 322 storage, 304 lactation, 100 vestibule, and each office (principal,
 * assistant principal, special education, visitor, nurse, guidance). Plot placed none in them (gap 1, 6 points). An open
 * office is a big room a designer covers anyway, so it is left out.
 */
const COVERED_ROOM = /\b(?<!open )(stairs?|wc|toilets?|restrooms?|bath(room)?s?|jan(itor)?|jan\.|custodian|offices?|principal|nurse|guidance|lactation|visitor|vestibule|storage|mdf|idf|it closet|copy)\b/i;

type Missed = { readonly sheet: string; readonly room: string };

/** Named rooms of those kinds on a plan with paging speakers that no speaker sits in, Sheet by Sheet. */
export async function roomsWithNoSpeaker(doc: PlotDocument): Promise<Missed[]> {
  const isSpeaker = (device: PlotDocument["devices"][number]) => device.placement.kind === "placed" && findBlock(doc.stencil, device.blockId)?.figure === "speaker" && deviceField(device, "zone").trim();
  const speakers = doc.devices.filter((device) => isWork(device) && isSpeaker(device));
  if (speakers.length === 0) return [];
  // An existing speaker that stays covers its room as a new one does (blind test set 4, job 04, round 2).
  const covering = doc.devices.filter((device) => (isWork(device) || isExisting(device)) && isSpeaker(device));
  const keptInside = buildingsOnExistingWiring(doc);
  const words = deviceWordsOf(doc);
  const out: Missed[] = [];
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    const underlay = sheet.viewport.underlay;
    const here = covering.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
    if (!underlay || underlay.source.kind !== "pdf" || here.length === 0) continue;
    // A building whose amplifiers keep zones on the existing wiring keeps its indoor speakers, drawn or not: its rooms
    // are covered unless you draw new indoor speakers there too (horns outside cover no room).
    if (here.every((device) => keptInside.has(deviceBuilding(doc as never, device).trim().toLowerCase())) && !here.some((device) => isWork(device) && !isHornDevice(doc as never, device))) continue;
    const plan = await readLabelsNode(underlay, { turned: true }).catch(() => null);
    if (!plan) continue;
    const labels = plan.labels.filter((label) => insideCrop(underlay, label) && !namesADevice(label.text, words));
    const reach = Math.max(underlay.placement.widthIn, underlay.placement.heightIn) * 0.2;
    const seen = new Set<SeenLabel>();
    // The room each speaker sits in, by the Location typed on it, first: an office label printed below its room, past
    // the wall, is out of the speaker's sight, yet "109 Principal" says where it is (blind test 2, job 08 bug 3). A
    // speaker placed by its Location never takes a second room by sight: the copy room's speaker took MDF RM's label.
    const placed = new Set<PlotDocument["devices"][number]>();
    for (const device of here) {
      const room = roomByLocation(labels.filter((label) => !seen.has(label)), device);
      if (room) {
        seen.add(room);
        placed.add(device);
      }
    }
    for (const device of here) {
      if (device.placement.kind !== "placed" || placed.has(device)) continue;
      const dx = (device.placement.xIn - plan.x0) * plan.pxPerIn;
      const dy = (device.placement.yIn - plan.y0) * plan.pxPerIn;
      const lines = (label: SeenLabel): number => {
        const [x0, y0, x1, y1] = label.box;
        return plan.mask ? inkCrossings(plan.mask, dx, dy, label.px, label.py, (x, y) => x >= x0 && x <= x1 && y >= y0 && y <= y1) : 0;
      };
      const room = roomInSight(labels, device.placement.xIn, device.placement.yIn, reach, lines);
      if (room) seen.add(room);
    }
    for (const label of labels) if (COVERED_ROOM.test(label.text) && !seen.has(label)) out.push({ sheet: drawingNumber(sheet.id), room: roomWords(label.text) });
  }
  return out;
}

/** The buildings (lower case) whose amplifiers feed a zone on the existing wiring. */
function buildingsOnExistingWiring(doc: PlotDocument): Set<string> {
  return new Set(ampsOnExistingWiring(doc as never).map((amp) => deviceBuilding(doc as never, amp).trim().toLowerCase()));
}

const ROOM_WORD_SAME: Readonly<Record<string, string>> = { rm: "room", rms: "room", bath: "bathroom", restroom: "toilet", restrooms: "toilet", toilets: "toilet", stairs: "stair", offices: "office", jan: "janitor" };

/** A room name's words, small and plain: no numbers, no "existing" or "new", "Rm" read as "room". */
function nameWords(text: string): string[] {
  return text.toLowerCase().split(/[^a-z0-9]+/).filter((word) => word && !/\d/.test(word) && !["existing", "new", "the", "of", "and"].includes(word)).map((word) => ROOM_WORD_SAME[word] ?? word);
}

/** The room numbers in a name: "102 Office" has 102, "110A ADA WC" has 110A. */
const roomNumbers = (text: string): string[] => text.toLowerCase().match(/\b\d+[a-z]?\b/g) ?? [];

/**
 * The label a speaker's Location names: every word of the label's room is in the Location ("Asst. Principal 100" in
 * "108 Asst. Principal"). The label naming the most words wins, so "108 Asst. Principal" takes Asst. Principal, not
 * Principal. A label with the Location's room number goes first ("102 Office" takes OFFICE 102, not OFFICE 101), then
 * the nearest, so two speakers in "ADA WC" rooms take the two ADA WC labels.
 */
function roomByLocation(labels: readonly SeenLabel[], device: PlotDocument["devices"][number]): SeenLabel | null {
  const place = device.placement;
  const location = new Set(nameWords(deviceField(device, "location")));
  if (place.kind !== "placed" || location.size === 0) return null;
  const numbers = new Set(roomNumbers(deviceField(device, "location")));
  let best: { label: SeenLabel; same: boolean; words: number; far: number } | null = null;
  for (const label of labels) {
    const words = nameWords(label.text);
    if (words.length === 0 || !words.every((word) => location.has(word))) continue;
    const same = roomNumbers(label.text).some((n) => numbers.has(n));
    const far = Math.hypot(label.xIn - place.xIn, label.yIn - place.yIn);
    const better = !best || (same !== best.same ? same : words.length !== best.words ? words.length > best.words : far < best.far);
    if (better) best = { label, same, words: words.length, far };
  }
  return best?.label ?? null;
}

/**
 * Plan Sheets with paging speakers whose PDF page holds no words at all: a scan, so no room name reads off it and the
 * check above finds nothing to ask about. Hawthorne's five marked-up plan pages are scans (blind test set 3, job 04,
 * gap 1), and the hint stayed silent. Reading the words off the picture takes OCR; Tesseract (Apache 2.0) can, but it
 * needs its language data shipped with Plot to work offline, so for now the hint says it can't read the plan.
 */
export async function scannedPlanSheets(doc: PlotDocument): Promise<string[]> {
  const speakers = doc.devices.filter((device) => isWork(device) && device.placement.kind === "placed" && findBlock(doc.stencil, device.blockId)?.figure === "speaker" && deviceField(device, "zone").trim());
  const out: string[] = [];
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    const underlay = sheet.viewport.underlay;
    if (!underlay || underlay.source.kind !== "pdf" || !speakers.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id)) continue;
    const page = await readPdfText(decodeUnderlayBytes(underlay.source.bytesBase64), [Math.max(1, underlay.source.page)]).then(([one]) => one).catch(() => null);
    if (page && page.lines.length === 0) out.push(drawingNumber(sheet.id));
  }
  return out;
}

/** Rooms outlined on a plan (its Locations) with fewer speakers than their size takes: "B03: Corridor 2 (about 1,150 sq ft takes 3, has 1)". */
export function roomsShort(doc: PlotDocument, scanned: ReadonlySet<string>): string[] {
  return doc.sections.flatMap((section) => section.sheets).flatMap((sheet) => {
    if (speakersOn(doc, sheet).length === 0) return [];
    // On a drawn plan a Location may only name a room for the schedules: an empty one counts when it is a room EDC covers.
    const counted = (room: { room: string; has: number }) => scanned.has(drawingNumber(sheet.id)) || room.has > 0 || COVERED_ROOM.test(room.room);
    const short = roomCounts(doc, sheet).filter((room) => room.has < room.takes && counted(room));
    if (short.length === 0) return [];
    const words = short.map((room) => `${room.room} (${room.sqFt !== null ? `about ${room.sqFt.toLocaleString("en-US")} sq ft ` : ""}takes ${room.takes}, has ${room.has})`);
    return [`${drawingNumber(sheet.id)}: ${words.join(", ")}`];
  });
}

/**
 * The largest short room of 3,000 sq ft or more, which may be a high room with no ceiling grid: Hawthorne's Pavilion
 * Main Area (5,000 sq ft, open side walls) asked for 13 ceiling speakers where EDC hangs none and pages it from horns
 * round the outside (zone diagram p5). The Loft (3,321 sq ft) has a ceiling and takes 4, so size alone can't tell.
 */
function bigShortRoom(doc: PlotDocument, listed: readonly string[]): { sheet: string; room: string } | null {
  let best: { sheet: string; room: string; sqFt: number } | null = null;
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    for (const room of roomCounts(doc, sheet)) {
      if (room.has >= room.takes || room.high || (room.sqFt ?? 0) < 3000 || !listed.some((line) => line.includes(`${room.room} (`))) continue;
      if (!best || room.sqFt! > best.sqFt) best = { sheet: drawingNumber(sheet.id), room: room.room, sqFt: room.sqFt! };
    }
  }
  return best ? { sheet: best.sheet, room: best.room } : null;
}

/** Scanned plan Sheets with no room outlined on them yet: once a plan's rooms are outlined, Plot counts them instead. */
function unoutlined(doc: PlotDocument, scanned: readonly string[]): string[] {
  const outlined = new Set(doc.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.shapes.some((shape) => shape.geom.kind === "zone")).map((sheet) => drawingNumber(sheet.id)));
  return scanned.filter((sheet) => !outlined.has(sheet));
}

const listWords = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : items[0]!);

/** The job check hint, or null: "B01: Stair C, Boy's WC; B02: ADA WC (2)". A hint, never a fault. */
export async function pagingRoomsHint(doc: PlotDocument): Promise<string | null> {
  const missed = await roomsWithNoSpeaker(doc);
  const scans = await scannedPlanSheets(doc);
  const scanned = unoutlined(doc, scans);
  const short = roomsShort(doc, new Set(scans));
  // Hawthorne gap 3: on a scan the hint was by eye only and never cleared. Outlined rooms are counted by size instead.
  const scanWords = scanned.length
    ? `Plot can't read room names on ${listWords(scanned)}: ${scanned.length > 1 ? "their plans are scans" : "its plan is a scan"} with no words in them. Check by eye that each stair, toilet, small office and closet has a speaker, or outline each room and Plot counts the speakers it takes: plot paging room <job> ${scanned[0]} --name "Stair A" --area "x,y x,y". Plot stops asking about a plan once you outline its rooms.`
    : "";
  const big = bigShortRoom(doc, short);
  const highWords = big ? ` A high room with no ceiling grid takes horns or wall speakers instead. Mark it, and Plot asks for one: plot paging room <job> ${big.sheet} --name "${big.room}" --high.` : "";
  const shortWords = short.length
    ? `These rooms need more speakers: ${short.join("; ")}. A room takes about one ceiling speaker per ${ROOM_SQ_FT_PER_SPEAKER} sq ft, and a corridor one every ${2 * CEILING_FT} ft.${highWords}`
    : "";
  const extra = [shortWords, scanWords].filter(Boolean).join(" ");
  if (missed.length === 0) return extra || null;
  const bySheet = new Map<string, Map<string, number>>();
  for (const one of missed) {
    const rooms = bySheet.get(one.sheet) ?? new Map<string, number>();
    rooms.set(one.room, (rooms.get(one.room) ?? 0) + 1);
    bySheet.set(one.sheet, rooms);
  }
  const list = [...bySheet].map(([sheet, rooms]) => `${sheet}: ${[...rooms].map(([room, n]) => (n > 1 ? `${room} (${n})` : room)).join(", ")}`).join("; ");
  return `No speaker in these rooms named on the plan: ${list}. A page is heard only where a speaker is, so put one in each stair, toilet, small office and closet. Add one, or leave it out where the owner does not want one.${extra ? ` ${extra}` : ""}`;
}
