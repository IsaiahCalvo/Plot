import { deviceField } from "./device.ts";
import { isOwnerFurnished, isWork, statusOf } from "./device-status.ts";
import { keptParts } from "./door-kept.ts";
import type { PlotDocument } from "./model.ts";
import { isSchoolJob } from "./paging-speaker-default.ts";
import { typicalCode, type Typical } from "./typicals.ts";
import { deviceTypical } from "./view-cone-resolve.ts";

/**
 * A hint, never a change: a new Schlage AD-400 cylindrical lock (library C1) on a door that reads like a Schlage LE
 * mortise lock on an ENGAGE hub (library C3, on Verkada's ACCX-HUB-GWE, M17, or Schlage's GWE, M10).
 *
 * Why (blind test set 5 job 02 round 4, "Locks": 61 "Classroom" locks went on C1 and nothing pointed at C3/M17). What
 * EDC's school jobs put on classroom and office doors:
 * - South River ES (blind test set 5 job 02, EDC design p.1 to 3, Hardware+ BOM): 65 LEBMB mortise on 24 ACCX-HUB-GWE
 *   hubs, and AD-400-993R exit trim only on the 5 exit doors.
 * - Somers Point, Jordan Road and Dawes Avenue schools (ClickUp hub job 148): 124 LEBMB on 53 ACCX-HUB-GWE.
 * - Avon ES (hub job 05): 23 LEBMS and 1 LEBMD on 6 GWE; AD-400-993S exit trims only on 2 exit doors.
 * - Jackson Street Pre-K, Option B (hub job 171): 21 LEBMS classroom and office mortise locks on 8 ACCX-HUB-GWE.
 * The split: Hillsdale George G. White MS (hub job 12) put 71 Schlage AD-400s on 19 PIM400s, and New Hanover's two
 * schools (blind test set 4 job 01) kept their AD-400s. So Plot only asks; docs/research/rule-evidence-audit.md
 * ("Owner's calls (fixes 79)") holds the split.
 *
 * Two reasons ask: the door's own words or the title block say mortise, LE or ENGAGE (Schlage's names for the line: LE
 * data sheet 111389, ENGAGE GWE data sheet 110842); or the job is a school and the door is a classroom. An exit trim
 * (AD-400-993), a kept or owner's lock, a moved door, or a Lock Model typed by hand never asks.
 */

const AD400 = /^AD-?400\b/i;
const EXIT_TRIM = /-99\d/;
const SAYS_MORTISE = /\b(mortise|engage)\b/i;
/** Schlage's LE codes as written on schedules: LE, LEB, LEMB, LEBMB, LEBMS, LEBMD (case matters: "le" is a word). */
const SAYS_LE = /\bLE(?:B?M[BSD]?|B)?\b/;
const CLASSROOM = /\bclass ?rooms?\b/i;

const says = (text: string): boolean => SAYS_MORTISE.test(text) || SAYS_LE.test(text);

/** Whether a door Typical draws a new Schlage AD-400 cylindrical lock (not an exit trim). */
function cylindricalAd400(typical: Typical | null | undefined): boolean {
  if (!typical || typical.kind !== "door") return false;
  return typical.parts.some((row) => /^schlage$/i.test(row.maker.trim()) && AD400.test(row.partNumber.trim()) && !EXIT_TRIM.test(row.partNumber) && !row.byOthers && !row.existing);
}

/** `scope`: the title block or job name said it, so every AD-400 door asks under `said`. */
export type LockFamilyAsk = { readonly said: readonly string[]; readonly classrooms: readonly string[]; readonly code: string; readonly hub: "M17" | "M10"; readonly scope: boolean };

/** The doors that ask, by reason. `only` limits them to those Devices (the ones a `device add` just made). */
export function lockFamilyAsks(doc: PlotDocument, only?: ReadonlySet<string>): LockFamilyAsk | null {
  const titles = doc.sections.flatMap((section) => section.sheets).map((sheet) => [sheet.titleBlock?.systemsDescription, sheet.titleBlock?.projectName, sheet.titleBlock?.drawingTitle].join(" ")).join(" ");
  const scope = says(`${doc.project?.name ?? ""} ${titles}`);
  const school = isSchoolJob(doc as never);
  const said: string[] = [];
  const classrooms: string[] = [];
  let code = "";
  for (const device of doc.devices) {
    if (only && !only.has(device.id)) continue;
    if (!isWork(device) || isOwnerFurnished(device) || statusOf(device) === "relocate" || keptParts(device).has("lock") || deviceField(device, "lockModel").trim()) continue;
    const typical = deviceTypical(doc as never, device);
    if (!cylindricalAd400(typical)) continue;
    const words = [deviceField(device, "location"), deviceField(device, "hardware"), deviceField(device, "door"), device.description ?? ""].join(" ");
    if (scope || says(words)) said.push(device.name);
    else if (school && CLASSROOM.test(words)) classrooms.push(device.name);
    else continue;
    code ||= typicalCode(typical!);
  }
  if (said.length + classrooms.length === 0) return null;
  // Verkada panels take Verkada's own ENGAGE hub; any other panel takes Schlage's GWE (gateway-plan.ts picks the same).
  const verkada = doc.typicals.some((typical) => typical.parts.some((row) => /^ACCX-HUB-/i.test(row.partNumber.trim()))) || doc.devices.some((device) => /^AC(12|42|43|62)\b/i.test(deviceField(device, "model").trim()));
  return { said, classrooms, code, hub: verkada ? "M17" : "M10", scope };
}

const shown = (tags: readonly string[]): string => (tags.length > 3 ? `${tags.slice(0, 3).join(", ")} and ${tags.length - 3} more` : tags.length === 1 ? tags[0]! : `${tags.slice(0, -1).join(", ")} and ${tags.at(-1)}`);

/** The hint for `device add` and `job check`, or null. Plot changes nothing: the command is his to run. */
export function lockFamilyHint(doc: PlotDocument, job?: string, only?: ReadonlySet<string>): string | null {
  const ask = lockFamilyAsks(doc, only);
  if (!ask) return null;
  const all = [...ask.said, ...ask.classrooms];
  const hub = ask.hub === "M17" ? "Verkada ENGAGE hubs (M17)" : "Schlage ENGAGE gateways (M10)";
  const said = ask.scope ? `The title block says mortise, LE or ENGAGE, and ${shown(ask.said)} ${ask.said.length === 1 ? "is a wireless lock" : "are wireless locks"}` : `The words on ${shown(ask.said)} say mortise, LE or ENGAGE`;
  const rooms = `${shown(ask.classrooms)} ${ask.classrooms.length === 1 ? "is a school classroom door" : "are school classroom doors"}`;
  const why = ask.said.length && ask.classrooms.length ? `${said}, and ${rooms}` : ask.said.length ? said : rooms;
  const often = ask.classrooms.length ? " Schools often lock classroom doors with a Schlage LE mortise lock instead." : "";
  const set = `plot device set ${job ? `"${job}"` : "<job>"} ${all.join(" ")} --typical library:C3`;
  return `${why}, but ${all.length === 1 ? "its" : "their"} Typical (${ask.code}) draws the AD-400 cylindrical lock.${often} For the Schlage LE mortise lock on ${hub}: ${set}, then plot gateway place. Each hub takes up to 5 locks within about 30 ft. Plot changes nothing until you do.`;
}
