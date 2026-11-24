import type { PlotDocument } from "../document/model.ts";
import { deviceField, findBlock } from "../document/device.ts";
import { isWork } from "../document/device-status.ts";
import { drawingNumber } from "../document/sheet.ts";
import { deviceWordsOf, insideCrop, namesADevice, roomWords, type SeenLabel } from "../sheet/room-match.ts";
import { inkCrossings, roomInSight } from "../sheet/room-sight.ts";
import { readLabelsNode } from "./plan-rooms-cli.ts";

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
  const speakers = doc.devices.filter((device) => isWork(device) && device.placement.kind === "placed" && findBlock(doc.stencil, device.blockId)?.figure === "speaker" && deviceField(device, "zone").trim());
  if (speakers.length === 0) return [];
  const words = deviceWordsOf(doc);
  const out: Missed[] = [];
  for (const sheet of doc.sections.flatMap((section) => section.sheets)) {
    const underlay = sheet.viewport.underlay;
    const here = speakers.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
    if (!underlay || underlay.source.kind !== "pdf" || here.length === 0) continue;
    const plan = await readLabelsNode(underlay).catch(() => null);
    if (!plan) continue;
    const labels = plan.labels.filter((label) => insideCrop(underlay, label) && !namesADevice(label.text, words));
    const reach = Math.max(underlay.placement.widthIn, underlay.placement.heightIn) * 0.2;
    const seen = new Set<SeenLabel>();
    for (const device of here) {
      if (device.placement.kind !== "placed") continue;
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

/** The job check hint, or null: "B01: Stair C, Boy's WC; B02: ADA WC (2)". A hint, never a fault. */
export async function pagingRoomsHint(doc: PlotDocument): Promise<string | null> {
  const missed = await roomsWithNoSpeaker(doc);
  if (missed.length === 0) return null;
  const bySheet = new Map<string, Map<string, number>>();
  for (const one of missed) {
    const rooms = bySheet.get(one.sheet) ?? new Map<string, number>();
    rooms.set(one.room, (rooms.get(one.room) ?? 0) + 1);
    bySheet.set(one.sheet, rooms);
  }
  const list = [...bySheet].map(([sheet, rooms]) => `${sheet}: ${[...rooms].map(([room, n]) => (n > 1 ? `${room} (${n})` : room)).join(", ")}`).join("; ");
  return `No speaker in these rooms named on the plan: ${list}. EDC puts one in each stair, toilet, small office and closet, so a page is heard there. Add one, or leave it out where the owner does not want one.`;
}
