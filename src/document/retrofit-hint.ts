import { deviceField } from "./device.ts";
import { statusOf } from "./device-status.ts";
import { deviceBuilding, deviceSystem } from "./closet-homes.ts";
import { keptParts } from "./door-kept.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import { isExistingCable } from "./cable-types.ts";
import { frontOf, rfisOf } from "./front-matter.ts";
import { allSheets } from "./sheet.ts";
import { isPanelDevice } from "./panel-layout/doors.ts";
import { deviceTypical } from "./view-cone-resolve.ts";
import type { PlotDocument } from "./model.ts";

/**
 * Words that say a job works on gear already there. EDC's own: "Replacing existing controllers" (Lopatcong MS, blind
 * test 01), "Access Control Takeover" (Pinelands, hub job 161), "take-over doors ... REUSE WIRING" (South Amboy, job 20),
 * "retrofit" (Berje, job 136 AC-4; Calvary, job 18), "reuse lock hardware and cabling" (Lavallette, job 131).
 */
const RETROFIT_WORDS = /\b(retro-?fit\w*|take-?over|replac(?:e|es|ed|ing) (?:the )?existing|re-?us(?:e|ed|ing)|existing (?:(?:door|access control|access) )?(?:doors?|locks?|readers?|controllers?|panels?|hardware|wiring|cable|cabling|system|access)|upgrad(?:e|es|ed|ing) (?:the )?(?:existing|access))\b/i;

/** Gear on this door that is not plain new: a status, a kept part, reused cable, or Hardware words that say so. */
function saysExisting(doc: PlotDocument, device: PlotDocument["devices"][number]): boolean {
  if (statusOf(device) !== "new" || keptParts(device).size > 0 || readerSwapOnly(device)) return true;
  if (/\b(existing|reused?|by others|owner|locksmith)\b/i.test(`${deviceField(device, "hardware")} ${deviceField(device, "lockModel")}`)) return true;
  const cable = device.cable;
  return cable?.kind === "list" && cable.items.some((item) => isExistingCable(doc.cableTypes.find((type) => type.id === item.cableTypeId)));
}

/** The job's own words: its name, title blocks, Sheet notes, RFIs, and each Device's description, Hardware and Location. */
export function jobTexts(doc: PlotDocument): (string | undefined)[] {
  return [
    doc.project.name,
    ...allSheets(doc).flatMap((sheet) => [sheet.titleBlock.systemsDescription, sheet.titleBlock.drawingTitle, ...(sheet.notes?.notes.map((note) => note.text) ?? [])]),
    ...rfisOf(frontOf(doc)).map((rfi) => rfi.description),
    ...doc.devices.flatMap((device) => [device.description, deviceField(device, "hardware"), deviceField(device, "location")]),
  ];
}

/**
 * A `job check` hint (KAL-693): the job's own words say retrofit, takeover or replacing existing gear, but every access
 * control Device is New, so Plot buys every lock, reader and controller and pulls new cable. Lopatcong MS scored 0 of 10
 * on existing or new: EDC kept the doors' hardware and wiring and only replaced the controllers. Null when the words say
 * nothing of the kind, the job has no access control, or any access Device already says what stays.
 */
export function retrofitHint(doc: PlotDocument): { readonly words: string; readonly text: string } | null {
  const access = doc.devices.filter((device) => deviceSystem(doc, device) === "access");
  if (access.length === 0 || access.some((device) => saysExisting(doc, device))) return null;
  const hit = jobTexts(doc).map((text) => RETROFIT_WORDS.exec(text ?? "")?.[0]).find(Boolean);
  if (!hit) return null;
  return {
    words: hit,
    text: `The job says "${hit}", but every access control Device is New, so Plot buys every lock, reader and controller and pulls new cable. Say what stays: plot device status <job> all replace --keep lock,contact,rex,cable for new readers on the old doors, plot device status <job> all new --keep all when only the controllers change, and device status <job> ACP-1-01 replace for each old controller that comes off.`,
  };
}

/** A gate, by its Door field, Location or Typical. */
const GATE = /\bgates?\b/i;

/**
 * A `job check` hint (KAL-612 fixes 36): on a retrofit, a gate bought with all new hardware while other doors keep
 * theirs. EDC's Ringwood design (Rev A, 3-2-2026, p.4, Hewitt AC-Door-3): the "iron gate door" is an existing
 * electrified door whose hardware is reused, like the school's other doors. The blind test bought a rim strike, panic bar
 * and EPT-2 for it from the word "gate". Null when no access Device keeps anything, or no gate is all new.
 */
export function gateHint(doc: PlotDocument): string | null {
  // Doors only: an AC12 at the gate reads "At door CR-1-01, Iron Gate Door" but is a controller, not a gate (blind test 2
  // round 4, job 07 bug 1: the hint told you to mark the new AC12 a replacement).
  const access = doc.devices.filter((device) => deviceSystem(doc, device) === "access" && !isPanelDevice(doc.stencil, device));
  const others = access.filter((device) => statusOf(device) !== "new" || keptParts(device).size > 0);
  if (others.length === 0) return null;
  const gates = access.filter((device) => {
    if (statusOf(device) !== "new" || keptParts(device).size > 0) return false;
    const typical = deviceTypical(doc, device);
    return GATE.test(`${deviceField(device, "door")} ${deviceField(device, "location")} ${typical?.subtitle ?? ""}`);
  });
  if (gates.length === 0) return null;
  // A tag two buildings share takes its building, as the command line reads it ("Hewitt ES/CR-1-01").
  const refOf = (gate: PlotDocument["devices"][number]) => (doc.devices.filter((one) => one.name === gate.name).length > 1 ? `${deviceBuilding(doc as never, gate)}/${gate.name}` : gate.name);
  const names = gates.map(refOf);
  const one = names.length === 1;
  const first = /\s/.test(names[0]!) ? `"${names[0]}"` : names[0];
  // Ringwood p.4: EDC kept an existing electrified iron gate's hardware. App words name no customer or job.
  return `${names.join(", ")} ${one ? "is a gate" : "are gates"} with all new hardware, but ${others.length} other ${others.length === 1 ? "door is" : "doors are"} not all new. An existing electrified gate often keeps its hardware. If ${one ? "its" : "their"} lock stays: plot device status <job> ${first} replace --keep lock,contact,rex.`;
}
