import { deviceField, type Device } from "./device.ts";
import { isWork } from "./device-status.ts";
import { deviceBuilding } from "./closet-homes.ts";
import { doorRoleOf } from "./door-schedule.ts";
import { frontOf, rfisOf, type FrontMatter, type PendingRfi } from "./front-matter.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import type { Sheet } from "./sheet.ts";
import type { Stencil } from "./device.ts";
import type { Typical } from "./typicals.ts";

type Host = {
  readonly project: { readonly name: string };
  readonly sections: readonly { readonly sheets: readonly Sheet[] }[];
  readonly stencil: Stencil;
  readonly devices: readonly Device[];
  readonly typicals?: readonly Typical[];
  readonly front?: FrontMatter;
};

/** A sentence that says an intercom is there today: "The district has Verkada intercoms at some main entrances today". */
const INTERCOM = /\bintercoms?\b/i;
const THERE_NOW = /\b(existing|today|currently|already|in place|has|have)\b/i;
const NO_INTERCOM = /\bno intercoms?\b/i;
/** A door's words that name an entrance: "Exterior Door 1, East Entrance by Room 101", "Main Entry", "Vestibule". */
const ENTRANCE = /\b(entrance|entry|vestibule)\b/i;

const sentences = (text: string | undefined): string[] => (text ?? "").split(/(?<=[.!?])\s+|\n+/);
const saysIntercomNow = (text: string | undefined): boolean => sentences(text).some((one) => INTERCOM.test(one) && THERE_NOW.test(one));

/** A door Typical with an intercom on it: the intercom runs the door (A40), or the door gets its own (A9). */
function onIntercom(host: Host, device: Device): boolean {
  return deviceTypical(host as never, device)?.wiring?.parts.some((part) => part.kind === "intercom") ?? false;
}

/** "CR-1-01, CR-1-02 or CR-1-03"; past four, "its 9 reader doors". */
function doorsText(tags: readonly string[]): string {
  if (tags.length > 4) return `its ${tags.length} reader doors`;
  return tags.length === 1 ? tags[0]! : `${tags.slice(0, -1).join(", ")} or ${tags[tags.length - 1]}`;
}

/**
 * The Pending RFI Log's rows that ask which doors already have an intercom (blind test 2 round 4, job 07 gap 1). The
 * Ringwood task said "The district has Verkada intercoms at some main entrances today", and EDC's design (Rev A,
 * 3-2-2026, pp.1 and 3) kept Ryerson's and Erskine's AC-Door-1 on the existing intercom, with no AC12, reader or
 * license; Plot asked nothing and bought all three. One row a Building when the job's words say an intercom is there
 * today and none of that Building's doors is drawn on one yet; else one row for each reader door whose own words name
 * an intercom ("Main Entrance, possible intercom"). Drawing a door there on an intercom Typical (A40), saying "no
 * intercom" in a note, or typing an RFI about intercoms takes the rows off.
 */
export function intercomRfis(host: Host): PendingRfi[] {
  if (!host.typicals) return [];
  const sheets = host.sections.flatMap((section) => section.sheets);
  const typed = rfisOf(frontOf(host as never)).some((rfi) => INTERCOM.test(rfi.description));
  const said = [host.project.name, ...sheets.flatMap((sheet) => [sheet.titleBlock.systemsDescription, sheet.titleBlock.drawingTitle, ...(sheet.notes?.notes.map((note) => note.text) ?? [])])];
  if (typed || said.some((text) => NO_INTERCOM.test(text ?? ""))) return [];
  const jobSays = said.some(saysIntercomNow);
  const readers = host.devices.filter((device) => doorRoleOf(host.stencil, device) === "reader");
  const buildings = [...new Set(readers.map((device) => deviceBuilding(host as never, device)))];
  const many = buildings.filter(Boolean).length > 1;
  return buildings.flatMap((building): PendingRfi[] => {
    const here = readers.filter((device) => deviceBuilding(host as never, device) === building);
    if (here.some((device) => onIntercom(host, device))) return [];
    const asked = here.filter((device) => isWork(device));
    if (asked.length === 0) return [];
    const at = many && building ? ` at ${building}` : "";
    // The entrance first: a district's intercoms sit at its main entrances, and EDC kept Erskine's East Entrance
    // (AC-Door-1) on its intercom (blind test 2 round 5, job 07 gap 2: the row listed all three doors alike).
    const entrances = jobSays ? asked.filter((device) => ENTRANCE.test(`${deviceField(device, "location")} ${deviceField(device, "door")}`)) : [];
    if (entrances.length === 1) {
      const door = entrances[0]!;
      const room = deviceField(door, "location").trim();
      return [{ gc: "", se: "", description: `Does ${door.name}${room ? ` (${room})` : ""}${at} already have an intercom? If it does, that door needs only a new door contact. Name any other door with one.`.slice(0, 200) }];
    }
    if (entrances.length > 1) {
      const tags = entrances.map((device) => device.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      return [{ gc: "", se: "", description: `Which entrances${at} already have an intercom: ${doorsText(tags)}? A door an intercom runs needs only a new door contact. Name any other door with one.`.slice(0, 200) }];
    }
    if (jobSays) {
      const tags = asked.map((device) => device.name).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      // The printed RFI speaks for the contractor, never as "Plot" (blind test 2 job 07 round 3, bug 1: A03 printed "Plot
      // gives each a new reader"; KAL-612 fixes 158, owner OK 2026-12-02 to change kal612-fixes-39).
      return [{ gc: "", se: "", description: `Which doors${at} already have an intercom: ${doorsText(tags)}? This set gives each a new reader. If an intercom runs a door, that door needs only a new door contact.`.slice(0, 200) }];
    }
    return asked
      .filter((device) => INTERCOM.test(`${deviceField(device, "location")} ${deviceField(device, "door")} ${device.description}`))
      .map((device) => {
        const room = deviceField(device, "location").trim();
        return { gc: "", se: "", description: `Does ${device.name}${room ? ` (${room})` : ""}${at} already have an intercom? If it does, the intercom runs the door, and the door needs only a new door contact.`.slice(0, 200) };
      });
  });
}
