import { deviceSystem } from "./closet-homes.ts";
import { RISER_SYSTEMS, type RiserSystem } from "./closets.ts";
import type { PlotDocument } from "./model.ts";
import type { Sheet } from "./sheet.ts";

/**
 * The title block's Systems Description and a plan's "Paging Plan" title follow the systems on the job
 * (Hazlet walk T1, Nov 9): clocks went onto a paging job and every page still said "Paging". The words
 * are EDC's own from the rebuilt jobs' title blocks ("Access Control, Video Surveillance, Intercom and
 * Paging"). Only words Plot would have written follow: a description that reads as the job's systems read
 * before the change moves to how they read after it, and one he typed another way ("Paging (PA)",
 * "Physical Security") stays his. Made by Claude; Isaiah may overrule.
 */
const WORDS: { readonly [S in RiserSystem]: string } = {
  access: "Access Control",
  video: "Video Surveillance",
  intercom: "Intercom",
  paging: "Paging",
  network: "Network",
  lens: "Lockdown Emergency Notification",
  clock: "Clocks",
  intrusion: "Intrusion Alarm",
  cellular: "Cellular Signal Booster",
};

/** The same systems in fewer words, for a job with so many that the full names run out of the box. */
const SHORT: { readonly [S in RiserSystem]?: string } = { video: "Video", lens: "Lockdown", intrusion: "Intrusion", cellular: "Cellular" };

/** The box holds two small lines of about 32 letters (title-block-fit.ts): longer words print over Sheet in Set (KAL-1016). */
const BOX_LETTERS = 64;

type Host = Pick<PlotDocument, "devices" | "stencil" | "typicals">;

const listed = (words: readonly string[]): string => (words.length < 2 ? words[0] ?? "" : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`);

/** The network is named only when it is the whole job. */
function systemsOn(host: Host): RiserSystem[] {
  const found = new Set<RiserSystem>();
  for (const device of host.devices) {
    const system = deviceSystem(host, device);
    if (system) found.add(system);
  }
  const all = RISER_SYSTEMS.filter((system) => found.has(system));
  return all.length > 1 ? all.filter((system) => system !== "network") : all;
}

const fullWords = (systems: readonly RiserSystem[]): string => listed(systems.map((system) => WORDS[system]));

/** Full names when they fit the box, else short ones, else as many short ones as fit "and Other Systems". */
export function wordsForSystems(systems: readonly RiserSystem[]): string {
  const full = fullWords(systems);
  if (full.length <= BOX_LETTERS) return full;
  const names = systems.map((system) => SHORT[system] ?? WORDS[system]);
  if (listed(names).length <= BOX_LETTERS) return listed(names);
  let keep = names.length - 1;
  while (keep > 1 && listed([...names.slice(0, keep), "Other Systems"]).length > BOX_LETTERS) keep -= 1;
  return listed([...names.slice(0, keep), "Other Systems"]);
}

/** "Paging and Clocks", "Access Control, Video Surveillance and Intercom"; blank with no Devices. */
export function systemsWords(host: Host): string {
  return wordsForSystems(systemsOn(host));
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** After an edit that changed the systems on the job: the descriptions and plan titles that read as the old systems read as the new. */
export function titlesFollowSystems<D extends PlotDocument>(before: PlotDocument, after: D): D {
  if (after.devices === before.devices && after.typicals === before.typicals) return after;
  const was = systemsWords(before);
  // A job from before the words were kept to the box still says every system in full.
  const wasFull = fullWords(systemsOn(before));
  const now = systemsWords(after);
  if ((was === now && (!wasFull || wasFull === now)) || !now) return after;
  let changed = false;
  const follow = (sheet: Sheet): Sheet => {
    const block = sheet.titleBlock;
    const systemsDescription = same(block.systemsDescription, was) || (wasFull && same(block.systemsDescription, wasFull)) ? now : block.systemsDescription;
    // "Beers Street School - Paging Plan": a plan titled for the old systems.
    const tail = was && was !== now ? `${was} Plan` : "";
    const retitle = (text: string): string => (tail && sheet.kind === "plan" && text.trim().toLowerCase().endsWith(tail.toLowerCase()) ? `${text.trim().slice(0, -tail.length)}${now} Plan` : text);
    const drawingTitle = retitle(block.drawingTitle);
    const name = retitle(sheet.name);
    if (systemsDescription === block.systemsDescription && drawingTitle === block.drawingTitle && name === sheet.name) return sheet;
    changed = true;
    return { ...sheet, name, titleBlock: { ...block, systemsDescription, drawingTitle } };
  };
  const sections = after.sections.map((section) => ({ ...section, sheets: section.sheets.map(follow) }));
  return changed ? { ...after, sections } : after;
}
