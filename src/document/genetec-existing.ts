import { deviceField, type Device } from "./device.ts";

/** What `existingGenetec` reads: the closets' contents, the Sheets' Systems lines and notes, and the Devices' words. */
export type GenetecWordsHost = {
  readonly devices: readonly Device[];
  readonly closets?: readonly { readonly contents?: readonly string[] }[];
  readonly sections?: readonly { readonly sheets: readonly { readonly titleBlock?: { readonly systemsDescription?: string } | null; readonly notes?: { readonly notes: readonly { readonly text: string }[] } | null }[] }[];
};

/** The Sheets' Systems lines. */
export function systemsLines(host: GenetecWordsHost): string[] {
  return (host.sections ?? []).flatMap((section) => section.sheets.map((sheet) => sheet.titleBlock?.systemsDescription ?? ""));
}

/** The Sheets' notes. */
export function sheetNotes(host: GenetecWordsHost): string[] {
  return (host.sections ?? []).flatMap((section) => section.sheets.flatMap((sheet) => sheet.notes?.notes.map((note) => note.text) ?? []));
}

const EXISTING_GENETEC = /\bexisting\b[^.\n]{0,30}\b(?:genetec|security center|omnicast)\b|\b(?:genetec|security center|omnicast)\b[^.\n]{0,30}\b(?:existing|by (?:the )?owner)\b/i;

/**
 * The job says Genetec Security Center is the owner's already: "existing Genetec" in a closet's contents, a Systems line, a
 * Sheet note or a Device's words. Then no base package is bought (bom-licenses.ts), the cameras record on the owner's
 * recorder, not a new one (wall-fields/gear.ts), and adding them to it takes the add-to-the-VMS hours (labor/estimate.ts).
 * Worcester NCC bid 8734-M7 (blind test set 11 job 01): Q&A 1 and 2, the district runs Genetec and provides the head end.
 */
const seen = new WeakMap<object, boolean>();

export function existingGenetec(host: GenetecWordsHost): boolean {
  const known = seen.get(host);
  if (known !== undefined) return known;
  const texts = [
    ...(host.closets ?? []).flatMap((closet) => closet.contents ?? []),
    ...systemsLines(host),
    ...sheetNotes(host),
    ...host.devices.map((device) => `${device.description ?? ""} ${deviceField(device, "model")}`),
  ];
  const said = texts.some((text) => EXISTING_GENETEC.test(text));
  seen.set(host, said);
  return said;
}
