import type { PlotDocument } from "../document/model.ts";
import { deviceField, findBlock } from "../document/device.ts";
import { noteText } from "../document/note-refs.ts";
import type { PlanTextBox } from "../document/plan-text.ts";

/**
 * Find (Ctrl+F): one search over what Isaiah reads on a Schedule and on the
 * plan (workflow audit 3 and 9). Tags, descriptions, rooms, models, doors,
 * IPs and MACs of every Device, and the text of every Note. Pure, so the
 * ranking is testable in node.
 *
 * It also finds the words he typed on a Page (a Text box or a Callout) and,
 * as Open PDF Studio's search does, the words printed on the architect's
 * plan itself: "ELEC 104" finds the room on whichever floor it is on. Last come
 * the words Plot prints on its pages, as Survey finds every printed word.
 */

export type FindHit =
  | {
      readonly kind: "device";
      readonly deviceId: string;
      readonly tag: string;
      readonly block: string;
      readonly sheet: string;
      /** The field that matched and its value, for the second line. */
      readonly field: string;
      readonly value: string;
      readonly rank: number;
    }
  | {
      readonly kind: "note";
      readonly sheetId: string;
      readonly noteId: string;
      readonly number: number;
      readonly text: string;
      readonly rank: number;
    }
  | {
      readonly kind: "annotation";
      readonly sheetId: string;
      readonly shapeId: string;
      readonly text: string;
      readonly rank: number;
    }
  | {
      /** Words printed on a Sheet's plan PDF, where they sit in Viewport inches. */
      readonly kind: "plan";
      readonly sheetId: string;
      readonly text: string;
      readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
      readonly rank: number;
    }
  | {
      /** Words Plot prints on a page (title block, Legend, schedules), where they sit in paper inches (page-words.ts). */
      readonly kind: "page";
      readonly sheetId: string;
      readonly text: string;
      readonly box: { readonly x0: number; readonly y0: number; readonly x1: number; readonly y1: number };
      readonly rank: number;
    };

/** A plan prints a room name on every floor: this many plan hits at most, so Devices and keynotes stay in view. */
const PLAN_HIT_CAP = 20;

type Device = PlotDocument["devices"][number];

const FIELDS: readonly { key: string; label: string; read: (device: Device, room: string) => string }[] = [
  { key: "description", label: "Description", read: (device) => device.description },
  // The tag on the drawings he rebuilt from (Davion gap 21): IPC-1-1 finds the camera it became.
  { key: "oldTag", label: "Old tag", read: (device) => deviceField(device, "oldTag") },
  // A blank Location reads the room the Schedule grid shows for it (critique 7).
  { key: "location", label: "Location", read: (device, room) => deviceField(device, "location") || room },
  { key: "model", label: "Model", read: (device) => deviceField(device, "model") },
  { key: "door", label: "Door", read: (device) => deviceField(device, "door") },
  { key: "hardware", label: "Hardware", read: (device) => deviceField(device, "hardware") },
  { key: "ip", label: "IP", read: (device) => device.patch.ip },
  { key: "mac", label: "MAC", read: (device) => device.patch.mac },
  { key: "switch", label: "Switch", read: (device) => device.patch.switch },
];

function norm(value: string): string {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

/** Tags match with or without their dashes, and a space reads as a dash: "c204" and "c 2 04" find C-2-04. */
export function tagRank(tag: string, query: string): number | null {
  const t = norm(tag);
  const bare = t.replace(/[\s-]/g, "");
  const q = query.replace(/[\s-]/g, "");
  if (t === query || bare === q) return 0;
  if (t.startsWith(query) || bare.startsWith(q)) return 1;
  if (t.includes(query) || bare.includes(q)) return 2;
  return null;
}

/**
 * `rooms` is the room the plan names for each Device whose Location is blank,
 * the same suggestion the Schedule grid shows in gray. A typed Location wins.
 */
export function findInProject(
  document: PlotDocument,
  raw: string,
  limit = 40,
  rooms: ReadonlyMap<string, string> = new Map(),
  /** The words on each Sheet's plan, by Sheet id, as plan-text-read.ts reads them. */
  planWords: ReadonlyMap<string, readonly PlanTextBox[]> = new Map(),
  planLimit = PLAN_HIT_CAP,
  /** The words Plot prints on each Sheet, by Sheet id, as page-words.ts reads them. */
  pageWords: ReadonlyMap<string, readonly PlanTextBox[]> = new Map(),
): FindHit[] {
  const query = norm(raw);
  if (query.length === 0) {
    return [];
  }
  const hits: FindHit[] = [];
  for (const device of document.devices) {
    const block = findBlock(document.stencil, device.blockId)?.name ?? "";
    const sheet = device.placement.kind === "placed" ? device.placement.sheetId : "Unplaced";
    const base = { kind: "device" as const, deviceId: device.id, tag: device.name, block, sheet };
    const room = rooms.get(device.id) ?? "";
    const byTag = tagRank(device.name, query);
    if (byTag !== null) {
      hits.push({ ...base, field: "Description", value: device.description || deviceField(device, "location") || room, rank: byTag });
      continue;
    }
    const field = FIELDS.find((item) => norm(item.read(device, room)).includes(query));
    if (field) {
      hits.push({ ...base, field: field.label, value: field.read(device, room), rank: 3 });
    }
  }
  for (const section of document.sections) {
    for (const sheet of section.sheets) {
      for (const note of sheet.notes?.notes ?? []) {
        const number = `note ${note.number}`;
        // What prints ("See C01"), not the "{sheet:riser}" it is typed as. Both are found.
        const prints = noteText(document, note.text, sheet);
        if (norm(prints).includes(query) || norm(note.text).includes(query) || number === query || `keynote ${note.number}` === query) {
          hits.push({ kind: "note", sheetId: sheet.id, noteId: note.id, number: note.number, text: prints, rank: number === query || `keynote ${note.number}` === query ? 0 : 4 });
        }
      }
      for (const shape of sheet.shapes) {
        const geom = shape.geom;
        if ((geom.kind === "text" || geom.kind === "callout") && norm(geom.text).includes(query)) {
          hits.push({ kind: "annotation", sheetId: sheet.id, shapeId: shape.id, text: geom.text.replace(/\s+/g, " ").trim(), rank: 4 });
        }
      }
    }
  }
  const printed = (kind: "plan" | "page", words: ReadonlyMap<string, readonly PlanTextBox[]>, rank: number): void => {
    let found = 0;
    for (const section of document.sections) {
      for (const sheet of section.sheets) {
        for (const box of words.get(sheet.id) ?? []) {
          if (found >= planLimit) return;
          // Plot's own words on a plan (a door number, a keynote oval) are found as what they are, not as plan words.
          if (box.own || !norm(box.text).includes(query)) continue;
          hits.push({ kind, sheetId: sheet.id, text: box.text.replace(/\s+/g, " ").trim(), box: { x0: box.x0, y0: box.y0, x1: box.x1, y1: box.y1 }, rank });
          found += 1;
        }
      }
    }
  };
  printed("plan", planWords, 5);
  printed("page", pageWords, 6);
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
  // Plan words keep the order of the set and of the page: the sort is stable.
  const key = (hit: FindHit): string => (hit.kind === "device" ? hit.tag : hit.kind === "note" ? `~${hit.number}` : hit.kind === "annotation" ? `~~${hit.text}` : "");
  return hits
    .sort((a, b) => a.rank - b.rank || collator.compare(key(a), key(b)))
    .slice(0, limit);
}
