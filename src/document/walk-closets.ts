import { clearClosetLabel, closetSpotPt, closetSpotSize } from "./closet-spot.ts";
import { DEFAULT_SYMBOL_SIZE_IN } from "./device.ts";
import { categoryMatch, plainName } from "./field-changes.ts";
import { closetSpotsOf, sameBuildingName, type Closet } from "./links/types.ts";
import type { PlotAction, PlotDocument } from "./model.ts";
import { drawingNumber, offCanvas, type Sheet } from "./sheet.ts";
import type { WalkItem } from "./walk-import.ts";

/**
 * The IT closets of a walk (KAL-1010). A Node marked as one becomes a Closet in the job, with its tag on the same spot of
 * the plan, so the cables, the riser and the panels follow from the walk. A Node is a closet by plain rules: its Category
 * is a closet's word and this job has no such Category, or it has no Category this job knows and its name is a closet's
 * ("MDF", "IDF 2"). Walkthru writes a Node with no Category under `closets` in the job file, by the same names.
 */

/** A Node with a closet's name and no Category, as Walkthru writes it. */
export type WalkClosetNode = { readonly closetId?: string; readonly name?: string; readonly pageId?: string; readonly position?: { readonly x: number; readonly y: number }; readonly location?: string };

/** Categories that mean an IT closet, as `plainName` writes them. */
const CLOSET_CATEGORIES: ReadonlySet<string> = new Set([
  "mdf", "idf", "mdf/idf", "mdf / idf", "idf/mdf", "mdf and idf", "mdf closet", "idf closet", "mdf room", "idf room",
  "closet", "it closet", "it room", "network closet", "network room", "data closet", "data room", "telecom closet", "telecom room", "server room",
]);

/** "MDF", "IDF 2", "IDF-1A", "IDF B", "MDF Room", "IT closet 3". Walkthru's `closet-names.ts` keeps the same rule. */
const CLOSET_NAME = /^(?:(?:mdf|idf)(?:\s?\/\s?(?:mdf|idf))?(?: (?:room|closet))?|(?:it|network|data|telecom|server) (?:room|closet))(?:[\s#-]*(?:\d{1,3}[a-z]?|[a-z])(?:[.-]\d{1,3}[a-z]?)?)?$/i;

export const isClosetName = (name: string): boolean => CLOSET_NAME.test(name.trim().replace(/\s+/g, " "));

const clean = (value: unknown): string => (typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "");

/** True when this item of the walk is an IT closet, not a device. */
export function isClosetItem(document: PlotDocument, item: WalkItem): boolean {
  if (categoryMatch(document, item.library ?? {})) return false;
  return CLOSET_CATEGORIES.has(plainName(clean(item.library?.categoryName))) || isClosetName(clean(item.tag));
}

/** One closet of the walk, ready for the job: its Sheet and its spot there. */
export type WalkClosetIn = { readonly nodeId: string; readonly name: string; readonly category: string; readonly location: string; readonly sheet: Sheet; readonly at: { readonly xIn: number; readonly yIn: number } };
export type WalkClosetPlan = {
  /** The closets that come in, by name and Sheet; `had` is one the job has already and only gets its tag. */
  readonly closets: readonly { readonly name: string; readonly sheetId: string; readonly had?: true }[];
  readonly actions: readonly PlotAction[];
  /** Each walk Node and the Closet it is here, for the walk's record. */
  readonly ids: Readonly<Record<string, string>>;
};

/** The longest name and room a Closet takes (`closet-actions.ts`). */
const NAME_MAX = 40, ROOM_MAX = 40;

/** "MDF 2" for a second "MDF" in one building, and "IDF 1B" for a second "IDF 1". Two of one name would mix up the riser. */
function secondName(name: string, clash: (name: string) => boolean): string {
  const short = name.slice(0, NAME_MAX - 4).trim();
  for (let n = 2; ; n += 1) {
    const next = /\d$/.test(short) && n <= 26 ? `${short}${String.fromCharCode(64 + n)}` : `${short} ${n}`;
    if (!clash(next)) return next;
  }
}

/** A name for a closet the walk left blank: "MDF", then "IDF 1", "IDF 2"; else its Category's own word and a number. */
function freeName(category: string, taken: ReadonlySet<string>): string {
  const word = category.replace(/s$/i, "") || "IDF";
  if (/^mdf$/i.test(word) && !taken.has("mdf")) return "MDF";
  for (let n = 1; ; n += 1) if (!taken.has(`${word} ${n}`.toLowerCase())) return `${word} ${n}`;
}

/**
 * The steps that bring these closets in. A closet the job has by that name on that floor is the same one: it gets its
 * tag on the plan when it has none there. `buildings` says the walk has more than one, so each closet names its own.
 */
export function placeWalkClosets(document: PlotDocument, list: readonly WalkClosetIn[], buildings: boolean, notes: string[]): WalkClosetPlan {
  const actions: PlotAction[] = [];
  const closets: { name: string; sheetId: string; had?: true }[] = [];
  const ids: Record<string, string> = {};
  const all: Closet[] = [...(document.closets ?? [])];
  const taken = new Set([...all.map((one) => one.name.toLowerCase()), ...list.map((one) => one.name.toLowerCase()).filter(Boolean)]);
  const used = new Set<string>();
  // The first closet of a job is its main one, so an MDF goes in before the IDFs.
  const main = (one: WalkClosetIn) => /^mdf/i.test(one.name) || (!one.name && /^mdf/i.test(one.category));
  for (const one of [...list].sort((a, b) => Number(main(b)) - Number(main(a)))) {
    const { sheet } = one;
    if (offCanvas(sheet, one.at.xIn, one.at.yIn)) { notes.push(`${one.name || "A closet"} is outside its plan, so Plot left it out.`); continue; }
    const asked = (one.name || freeName(one.category, taken)).slice(0, NAME_MAX).trim();
    const building = clean(sheet.building);
    const same = all.find((closet) => !used.has(closet.id) && closet.name.toLowerCase() === asked.toLowerCase() && closet.buildingFloor === sheet.buildingFloor
      && (!closet.building?.trim() || !building || sameBuildingName(closet.building, building)));
    const own = buildings ? building : "";
    const clash = (value: string) => all.some((closet) => closet.name.toLowerCase() === value.toLowerCase() && sameBuildingName(closet.building ?? "", own));
    const name = same || !clash(asked) ? asked : secondName(asked, (value) => clash(value) || taken.has(value.toLowerCase()));
    taken.add(name.toLowerCase());
    if (name !== asked) notes.push(`The job has more than one closet named ${asked}. Plot calls the one on ${drawingNumber(sheet.id)} ${name}.`);
    const closet: Closet = same ?? { id: `closet:${one.nodeId}`, name, buildingFloor: sheet.buildingFloor, room: one.location.slice(0, ROOM_MAX).trim(), ...(own ? { building: own } : {}) };
    used.add(closet.id);
    ids[one.nodeId] = closet.id;
    if (!same) {
      all.push(closet);
      actions.push({ type: "addCloset", closet });
    } else if (closetSpotsOf(same).some((spot) => spot.sheetId === sheet.id)) continue;
    const size = closetSpotSize(closet, closetSpotPt(document));
    actions.push({ type: "placeClosetSpot", closetId: closet.id, sheetId: sheet.id, at: { xIn: one.at.xIn - size.widthIn / 2, yIn: one.at.yIn - size.heightIn / 2 } });
    closets.push({ name, sheetId: sheet.id, ...(same ? { had: true as const } : {}) });
  }
  return { closets, actions, ids };
}

/** The closets' steps, with a name that would print over one of the walk's devices stood beside its spot on a leader. */
export function closetNamesClear(document: PlotDocument, actions: readonly PlotAction[], sheets: ReadonlyMap<string, Sheet>, drops: readonly { readonly sheetId: string; readonly xIn: number; readonly yIn: number }[]): PlotAction[] {
  const byId = new Map([...sheets.values()].map((sheet) => [sheet.id, sheet]));
  const side = document.symbolSizeIn ?? DEFAULT_SYMBOL_SIZE_IN;
  const symbols = [
    ...document.devices,
    ...drops.map((drop) => ({ placement: { kind: "placed", sheetId: drop.sheetId, xIn: drop.xIn, yIn: drop.yIn, widthIn: side, heightIn: side } })),
  ];
  const names = new Map([...(document.closets ?? []), ...actions.flatMap((action) => (action.type === "addCloset" ? [action.closet as Closet] : []))].map((closet) => [closet.id, closet]));
  return actions.map((action) => {
    const sheet = action.type === "placeClosetSpot" ? byId.get(action.sheetId) : undefined;
    const closet = action.type === "placeClosetSpot" ? names.get(action.closetId) : undefined;
    if (action.type !== "placeClosetSpot" || !action.at || !sheet || !closet) return action;
    const size = closetSpotSize(closet, closetSpotPt(document));
    const clear = clearClosetLabel(symbols, sheet, { x: action.at.xIn + size.widthIn / 2, y: action.at.yIn + size.heightIn / 2 }, size);
    return clear ? { ...action, label: { xIn: clear.x - size.widthIn / 2, yIn: clear.y - size.heightIn / 2 } } : action;
  });
}

/** "2 closets" for the review's line and the message after an import. */
export const closetsWords = (n: number): string => `${n} ${n === 1 ? "closet" : "closets"}`;
