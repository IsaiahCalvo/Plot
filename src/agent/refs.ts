import type { Block, Device } from "../document/device.ts";
import { jobCopyOfLibrary, LIBRARY_CODE, libraryCodeOf, libraryCopyDrifted } from "../document/typical-numbers.ts";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber, type Sheet } from "../document/sheet.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";
import type { CableType } from "../document/cable-types.ts";
import type { Closet } from "../document/links/types.ts";
import type { Pathway } from "../document/pathways.ts";
import { withBuilding } from "../document/closet-words.ts";

/**
 * How an agent names things in a job: the words a person reads on the
 * drawing, not internal ids. A Sheet by its drawing number (B01) or id (B1),
 * a Device by its tag (C-1-01), a Typical by its code (A1), a Block and a
 * Cable Type by name or code. Ids still work everywhere. A miss says what is
 * there, so the agent can correct itself without a second lookup.
 */

export class AgentRefError extends Error {
  readonly name = "AgentRefError";
}

const norm = (text: string): string => text.trim().toUpperCase();

function miss(what: string, ref: string, have: readonly string[]): never {
  // "MDF, Parking Lot" is one closet's name: such lists part with semicolons (bughunt 14).
  const sep = have.some((name) => name.includes(",")) ? "; " : ", ";
  const list = have.length ? ` This job has: ${have.slice(0, 40).join(sep)}${have.length > 40 ? `${sep}…` : ""}.` : ` This job has none yet.`;
  throw new AgentRefError(`There is no ${what} "${ref}".${list}`);
}

export function findSheetRef(document: PlotDocument, ref: string): Sheet {
  const want = norm(ref);
  const sheets = allSheets(document);
  const hit = sheets.find((sheet) => norm(sheet.id) === want || norm(drawingNumber(sheet.id)) === want);
  return hit ?? miss("Sheet", ref, sheets.map((sheet) => drawingNumber(sheet.id)));
}

/** A Sheet of kind plan. `what` says what goes on one: "Pathways go". A cover, schedule or detail Sheet took them with no word (KAL-973). */
export function findPlanSheetRef(document: PlotDocument, ref: string, what: string): Sheet {
  const sheet = findSheetRef(document, ref);
  if (sheet.kind !== "plan") throw new AgentRefError(`${drawingNumber(sheet.id)} is not a plan Sheet. ${what} on plan Sheets.`);
  return sheet;
}

export function findDeviceRef(document: PlotDocument, ref: string): Device {
  const want = norm(ref);
  const byId = document.devices.find((device) => device.id === ref.trim());
  if (byId) return byId;
  const named = document.devices.filter((device) => norm(device.name) === want);
  if (named.length === 1) return named[0]!;
  const sheets = allSheets(document);
  const sheetOf = (device: Device): Sheet | undefined => (device.placement.kind === "placed" ? sheets.find((sheet) => sheet.id === (device.placement as { sheetId: string }).sheetId) : undefined);
  // A plan area names a Building on the Device itself (floor-areas.ts), so four buildings on one site plan each hold
  // their own C-1-01: name them by that Building, never by the one Sheet they share (blind test 4 job 03 bug B).
  const buildingOf = (device: Device): string => device.building?.trim() || sheetOf(device)?.building?.trim() || "";
  // Each building numbers from 01 (job 150 gap 3), so two buildings can both hold C-1-01: never pick one at
  // random. Name it with its building or its Sheet: "Broad St/C-1-01" or "B02/C-1-01".
  if (named.length > 1) {
    const label = (device: Device): string => buildingOf(device) || drawingNumber(sheetOf(device)?.id ?? "") || "Unplaced";
    const labels = named.map(label);
    // Two of one tag in one building and on one Sheet: only the Device's id tells them apart.
    const where = named.map((device, at) => (labels.filter((one) => norm(one) === norm(labels[at]!)).length > 1 ? device.id : `${labels[at]}/${device.name}`));
    throw new AgentRefError(`${named[0]!.name} is in more than one building. Name the one you mean: ${where.join(", ")}.`);
  }
  const cut = ref.lastIndexOf("/");
  if (cut > 0) {
    const place = norm(ref.slice(0, cut));
    const tag = norm(ref.slice(cut + 1));
    const tagged = document.devices.filter((device) => norm(device.name) === tag);
    const inBuilding = tagged.filter((device) => norm(buildingOf(device)) === place);
    if (inBuilding.length === 1) return inBuilding[0]!;
    const hits = tagged.filter((device) => {
      const sheet = sheetOf(device);
      return !!sheet && (norm(sheet.building ?? "") === place || norm(drawingNumber(sheet.id)) === place || norm(sheet.id) === place);
    });
    if (hits.length === 1) return hits[0]!;
  }
  return miss("Device", ref, document.devices.map((device) => device.name));
}

/**
 * A Device named on a command that already names its Sheet (`pathway add --sheet B01 --devices GW-1-01`): a bare tag
 * two buildings share is the one on that Sheet, when only one is there. Any other ref reads as findDeviceRef does
 * (blind test set 4 job 01: refused as "in more than one building" though B01 named Bradley Creek's).
 */
export function findDeviceOnSheet(document: PlotDocument, ref: string, sheetId: string): Device {
  if (!ref.includes("/") && !document.devices.some((device) => device.id === ref.trim())) {
    const want = norm(ref);
    const named = document.devices.filter((device) => norm(device.name) === want);
    const here = named.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId);
    if (named.length > 1 && here.length === 1) return here[0]!;
  }
  return findDeviceRef(document, ref);
}

export function findBlockRef(document: PlotDocument, ref: string): Block {
  const want = norm(ref);
  const blocks = document.stencil.blocks;
  // "CW-2" still finds the two-sided clock, now named CWD (bughunt 19): its id is block-cw2.
  const hit = blocks.find((block) => block.id === ref.trim() || norm(block.name) === want || norm(block.id.replace(/^block-/, "")) === want.replace(/-/g, ""));
  if (hit) return hit;
  // A camera Block by its model alone: CD53 is "Verkada CD53", CB53 and CB53-E are "Verkada CB53-E" (CLI-E2E-2);
  // WV-S4576LA is "i-PRO WV-S4576LA" and QNV-C8083R "Hanwha QNV-C8083R" (blind test 03 gap 7).
  const maker = /^(VERKADA|I-PRO|HANWHA)\s+/;
  const model = (block: Block): string => norm(block.name).replace(maker, "");
  const bare = want.replace(maker, "");
  // The exact model wins: CD53 is the indoor CD53 even beside the CD53-E (Varisco, 2026-11-03).
  const exact = blocks.filter((block) => model(block) === bare);
  if (exact.length === 1) return exact[0]!;
  const byModel = blocks.filter((block) => model(block) === bare || model(block) === `${bare}-E`);
  return byModel.length === 1 ? byModel[0]! : miss("Block", ref, blocks.map((block) => block.name));
}

export function findTypicalRef(document: PlotDocument, ref: string): Typical {
  const copy = LIBRARY_CODE.test(ref) ? jobCopyOfLibrary(document.typicals, ref) : undefined;
  if (copy) return copy;
  const want = norm(ref);
  const hit = document.typicals.find((typical) => typical.id === ref.trim() || norm(typicalCode(typical)) === want)
    // A renumbered job's N2 is still found by its library code, N14 (ruling 2026-10-03).
    ?? document.typicals.find((typical) => norm(libraryCodeOf(typical)) === want && !libraryCopyDrifted(typical));
  return hit ?? miss("Typical", ref, document.typicals.map((typical) => typicalCode(typical)));
}

export function findCableTypeRef(document: PlotDocument, ref: string): CableType {
  const want = norm(ref);
  const hit = document.cableTypes.find((type) => type.id === ref.trim() || norm(type.code) === want);
  return hit ?? miss("Cable Type", ref, document.cableTypes.map((type) => type.code));
}

/** "MDF", or "IDF 1, Gym" on a campus: the words the riser prints. */
export function closetName(closet: Closet): string {
  return withBuilding(closet.name, closet.building ?? "");
}

/**
 * A Closet by name (MDF, IDF 2), name and building ("IDF 1, Gym", or a word of the building: "IDF-1, Dawes"), room, or id.
 * Two closets of one name in two buildings (each school's IDF-1, Somers Point hub job 148 gap 4) take the one in the
 * building of the Devices the command names (`near`).
 */
export function findClosetRef(document: PlotDocument, ref: string, near?: { readonly buildings: readonly string[] }): Closet {
  const want = norm(ref);
  const closets = document.closets ?? [];
  const byId = closets.find((closet) => closet.id === ref.trim());
  if (byId) return byId;
  const full = closets.filter((closet) => norm(closetName(closet)) === want);
  const comma = ref.lastIndexOf(",");
  const [namePart, where] = comma > 0 ? [norm(ref.slice(0, comma)), norm(ref.slice(comma + 1))] : ["", ""];
  const partial = full.length || !where ? [] : closets.filter((closet) => norm(closet.name) === namePart && norm(closet.building ?? "").includes(where));
  const named = full.length ? full : partial.length ? partial : closets.filter((closet) => norm(closet.name) === want || (closet.room !== "" && norm(closet.room) === want));
  if (named.length === 1) return named[0]!;
  // gear list names a closet with its room, "MDF (403), Bethany Campus", and gear add takes it: so does every closet
  // command (Amity, blind test round 4 gap 7: closet spot said "There is no closet").
  const roomed = named.length ? null : /^(.*?)\s*\(([^()]+)\)\s*(?:,(.*))?$/.exec(ref.trim());
  if (roomed) {
    const [, name, room, building] = roomed;
    const hits = closets.filter((closet) => norm(closet.name) === norm(name!) && norm(closet.room) === norm(room!) && (!building?.trim() || norm(closet.building ?? "").includes(norm(building))));
    if (hits.length === 1) return hits[0]!;
  }
  const buildings = [...new Set((near?.buildings ?? []).map(norm))];
  const here = buildings.length === 1 ? named.filter((closet) => norm(closet.building ?? "") === buildings[0]) : [];
  if (here.length === 1) return here[0]!;
  if (named.length > 1) throw new AgentRefError(`More than one closet is named "${ref}". Name one: ${named.map(closetName).join("; ")}. A word of the building is enough: "${closetName(named[0]!).split(",")[0]}, ${(named[0]!.building ?? "").split(/\s+/)[0]}".`);
  return miss("closet", ref, closets.map(closetName));
}

/** A Pathway by "B01/2" (its Sheet, then its number on that Sheet) or its id. */
export function findPathwayRef(document: PlotDocument, ref: string): { sheet: Sheet; pathway: Pathway; name: string } {
  const all = allSheets(document).flatMap((sheet) => (sheet.pathways ?? []).map((pathway, index) => ({ sheet, pathway, name: `${drawingNumber(sheet.id)}/${index + 1}` })));
  const hit = all.find((item) => item.pathway.id === ref.trim() || norm(item.name) === norm(ref));
  return hit ?? miss("pathway", ref, all.map((item) => item.name));
}

/** "10,8" or "10 8" as two numbers. */
export function parsePair(text: string, what: string): { x: number; y: number } {
  const parts = text.split(/[,\s]+/).filter(Boolean).map(Number);
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) {
    throw new AgentRefError(`${what} takes two numbers, like 12.5,8`);
  }
  return { x: parts[0]!, y: parts[1]! };
}

/**
 * The Device refs a command's words name, as the person typed them: "C-1-02,C-1-03" names two, and so does
 * "Upton MS/CR-1-19,Upton MS/DC-1-12" (blind test set 7 jobs 03 and 04: device status read the whole list as one tag).
 * A bare tag after one that names its building, as in "Upton MS/CR-1-19,DC-1-12", is in that building when the bare tag
 * alone is not one Device. A building name the shell split at its space ("Upton" "MS/C-1-16", unquoted) joins back up
 * (job 03 commands 141 to 144). `known` says whether one ref names something; it defaults to one Device.
 */
export function deviceRefWords(document: PlotDocument, words: readonly string[], known?: (ref: string) => boolean): string[] {
  const names = (ref: string): boolean => {
    try {
      findDeviceRef(document, ref);
      return true;
    } catch {
      return false;
    }
  };
  const isKnown = known ?? names;
  const joined: string[] = [];
  for (let at = 0; at < words.length; at++) {
    const word = words[at]!;
    const next = words[at + 1];
    if (next !== undefined && !word.includes("/") && !word.includes(",") && next.includes("/") && !isKnown(word) && isKnown(`${word} ${next}`.split(",")[0]!)) {
      joined.push(`${word} ${next}`);
      at++;
    } else joined.push(word);
  }
  const out: string[] = [];
  for (const word of joined) {
    if (!word.includes(",") || isKnown(word)) {
      if (word.trim()) out.push(word.trim());
      continue;
    }
    let place = "";
    for (const piece of word.split(",").map((one) => one.trim()).filter(Boolean)) {
      const cut = piece.lastIndexOf("/");
      if (cut > 0) place = piece.slice(0, cut);
      out.push(cut < 0 && place && !isKnown(piece) && isKnown(`${place}/${piece}`) ? `${place}/${piece}` : piece);
    }
  }
  return out;
}
