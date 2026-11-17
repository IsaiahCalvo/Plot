import { deviceField } from "./device.ts";
import { statusOf } from "./device-status.ts";
import { deviceSystem } from "./closet-homes.ts";
import { keptParts } from "./door-kept.ts";
import { readerSwapOnly } from "./door-takeover.ts";
import { isExistingCable } from "./cable-types.ts";
import { frontOf, rfisOf } from "./front-matter.ts";
import { allSheets } from "./sheet.ts";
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

/**
 * A `job check` hint (KAL-693): the job's own words say retrofit, takeover or replacing existing gear, but every access
 * control Device is New, so Plot buys every lock, reader and controller and pulls new cable. Lopatcong MS scored 0 of 10
 * on existing or new: EDC kept the doors' hardware and wiring and only replaced the controllers. Null when the words say
 * nothing of the kind, the job has no access control, or any access Device already says what stays.
 */
export function retrofitHint(doc: PlotDocument): { readonly words: string; readonly text: string } | null {
  const access = doc.devices.filter((device) => deviceSystem(doc, device) === "access");
  if (access.length === 0 || access.some((device) => saysExisting(doc, device))) return null;
  const texts = [
    doc.project.name,
    ...allSheets(doc).flatMap((sheet) => [sheet.titleBlock.systemsDescription, sheet.titleBlock.drawingTitle, ...(sheet.notes?.notes.map((note) => note.text) ?? [])]),
    ...rfisOf(frontOf(doc)).map((rfi) => rfi.description),
    ...doc.devices.flatMap((device) => [device.description, deviceField(device, "hardware"), deviceField(device, "location")]),
  ];
  const hit = texts.map((text) => RETROFIT_WORDS.exec(text ?? "")?.[0]).find(Boolean);
  if (!hit) return null;
  return {
    words: hit,
    text: `The job says "${hit}", but every access control Device is New, so Plot buys every lock, reader and controller and pulls new cable. Say what stays: plot device status <job> all replace --keep lock,contact,rex,cable for new readers on the old doors, plot device status <job> all new --keep all when only the controllers change, and device status <job> ACP-1-01 replace for each old controller that comes off.`,
  };
}
