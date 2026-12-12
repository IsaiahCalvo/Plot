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

type Host = Pick<PlotDocument, "devices" | "stencil" | "typicals">;

/** "Paging and Clocks", "Access Control, Video Surveillance and Intercom"; blank with no Devices. The network is named only when it is the whole job. */
export function systemsWords(host: Host): string {
  const found = new Set<RiserSystem>();
  for (const device of host.devices) {
    const system = deviceSystem(host, device);
    if (system) found.add(system);
  }
  const all = RISER_SYSTEMS.filter((system) => found.has(system));
  const named = all.length > 1 ? all.filter((system) => system !== "network") : all;
  const words = named.map((system) => WORDS[system]);
  return words.length < 2 ? words[0] ?? "" : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
}

const same = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** After an edit that changed the systems on the job: the descriptions and plan titles that read as the old systems read as the new. */
export function titlesFollowSystems<D extends PlotDocument>(before: PlotDocument, after: D): D {
  if (after.devices === before.devices && after.typicals === before.typicals) return after;
  const was = systemsWords(before);
  const now = systemsWords(after);
  if (was === now || !now) return after;
  let changed = false;
  const follow = (sheet: Sheet): Sheet => {
    const block = sheet.titleBlock;
    const systemsDescription = same(block.systemsDescription, was) ? now : block.systemsDescription;
    // "Beers Street School - Paging Plan": a plan titled for the old systems.
    const tail = was ? `${was} Plan` : "";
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
