import { isWork } from "./device-status.ts";
import type { Device } from "./device.ts";
import { homeClosetOf } from "./links/index.ts";
import { BT_NOTE } from "./typical-gen/presets/camera-mounts.ts";
import type { Typical } from "./typicals.ts";

/**
 * The corner multisensor's power note follows where its cameras home (blind test 5 job 01, Red Bank Marine Park, round 7
 * bug 4: O02's R14 note said "Verkada's ACC-POE-60WHS-NA injector in the closet feeds it", but C-1-08 ran from the
 * camera enclosure's NetWay5BTQ, whose ports give 802.3bt (Altronix NetWay5BTQ data sheet: four 802.3bt ports), and the
 * Bill of Materials bought no injector: an outdoor or pole enclosure hangs none (wall-fields/poe-injectors.ts).
 *
 * - Every work Device on the Typical homes to an outdoor or pole enclosure: the note names the enclosure's switch.
 * - Some do and some do not: the note says which feeds which.
 * - None do, or one has no home: the note stays as drawn.
 */

export const ENCLOSURE_NOTE = "The camera needs an 802.3bt (PoE++) port: the 802.3bt switch in its outdoor enclosure feeds it, so it takes no injector.";
export const MIXED_NOTE = "The camera needs an 802.3bt (PoE++) port: in a closet, Verkada's ACC-POE-60WHS-NA injector feeds it; in an outdoor enclosure, the enclosure's 802.3bt switch does.";

type Host = { readonly devices: readonly Device[] };

/** A job's copy numbers its notes ("3. The camera needs ..."); the library's words follow the number. */
const NUMBER = /^\d+\.\s*/;
const isBtNote = (note: string): boolean => note.replace(NUMBER, "") === BT_NOTE;

const kept = new WeakMap<Typical, { key: string; out: Typical }>();

/** The Typical with its power note as this job prints it: the same object when no camera on it homes to an enclosure. */
export function withEnclosurePoeNote(host: Host, typical: Typical): Typical {
  if (!typical.notes.some(isBtNote)) return typical;
  const on = host.devices.filter((device) => device.typical?.kind === "ref" && device.typical.typicalId === typical.id && isWork(device));
  if (on.length === 0) return typical;
  let inside = 0;
  let out = 0;
  for (const device of on) {
    const kind = homeClosetOf(host as never, device)?.closet.kind;
    if (kind === undefined) return typical;
    if (kind === "outdoor" || kind === "pole") out += 1;
    else inside += 1;
  }
  if (out === 0) return typical;
  const note = inside === 0 ? ENCLOSURE_NOTE : MIXED_NOTE;
  const was = kept.get(typical);
  if (was?.key === note) return was.out;
  const next: Typical = { ...typical, notes: typical.notes.map((one) => (isBtNote(one) ? `${NUMBER.exec(one)?.[0] ?? ""}${note}` : one)) };
  kept.set(typical, { key: note, out: next });
  return next;
}
