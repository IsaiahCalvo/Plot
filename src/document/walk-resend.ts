import { deviceField, deviceSuiteId, type Device } from "./device.ts";
import { acceptActions, fieldSuggestions, planAt, surveyEvidence, type FieldPackage, type FieldSuggestion, type IncomingFieldEvidence } from "./field-changes.ts";
import { previewAction, type PlotAction, type PlotDocument } from "./model.ts";
import { underlayToViewport } from "./scale.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import { libraryWords, type SuiteLibrary } from "./suite-category.ts";
import { shownSpot, walkPageKey } from "./walk-page.ts";
import type { WalkSent } from "./walk-record.ts";

/**
 * What a walk sent again changed on the devices it brought before (KAL-1005). The differences are Import field
 * changes' own (`fieldSuggestions`), kept to what the walk itself changed since its last send. Each starts ticked
 * when the job still says what the walk last sent, and not ticked when the designer has changed it here since.
 */

type Item = IncomingFieldEvidence & { readonly tag?: string; readonly pageId?: string; readonly position?: { readonly x: number; readonly y: number }; readonly location?: string; readonly library?: SuiteLibrary; readonly mediaIds?: readonly string[] };
/** An item under the shared id its device has here, and its page's `Sheet.suitePage`. */
export type ResentItem = { readonly suiteId: string; readonly item: Item; readonly page?: string };

export type WalkChange = {
  /** Its tick's name: the kind and the device's shared id, or the page's. */
  readonly id: string;
  readonly kind: "move" | "tag" | "block" | "location" | "note" | "building" | "wing" | "floor" | "name" | "marks" | "plan" | "media";
  /** The device's Tag, or the page's drawing number. */
  readonly tag: string;
  readonly words: string;
  readonly ticked: boolean;
  /** Why it does not start ticked. */
  readonly why?: string;
  /** Plot can't make it here (the Tag is taken, the Layer is locked): the row has no tick to give. */
  readonly blocked?: boolean;
};

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");
const clip = (value: string): string => { const line = value.replace(/\s+/g, " "); return line.length > 80 ? `${line.slice(0, 79).trimEnd()}…` : line; };
/** 1 PDF pt on the walk's page, as Import field changes takes for the same spot. */
const SAME_SPOT_PT = 1;

export const itemNote = (item: Item): string => surveyEvidence(item).newDescription;

/** The device as the walk sends it now, for the job's record. `tagHere` is the Tag Plot gave it when it could not have the walk's. */
export function sentOf({ item, page }: ResentItem, tagHere: string | undefined): WalkSent {
  const tag = clean(item.tag), location = clean(item.location), note = itemNote(item), category = libraryWords(item.library);
  const at = item.position && Number.isFinite(item.position.x) && Number.isFinite(item.position.y) ? item.position : undefined;
  return {
    ...(tag ? { tag } : {}), ...(tagHere && tagHere !== tag ? { tagHere } : {}), ...(page ? { page } : {}),
    ...(at ? { x: at.x, y: at.y } : {}), ...(location ? { location } : {}), ...(category ? { category } : {}), ...(note ? { note } : {}),
  };
}

export function resentChanges(input: {
  /** The job with the walk's new pages on it. */
  document: PlotDocument;
  pkg: FieldPackage & { readonly pages?: readonly { readonly pageId?: string; readonly widthPt?: number; readonly heightPt?: number }[] };
  items: readonly ResentItem[];
  turns: ReadonlyMap<string, number>;
  /** The same turns by the walk's own key of the page, those of pages this file has nothing on, or no longer has, with them. */
  turnOfPage?: ReadonlyMap<string, number>;
  sent: ReadonlyMap<string, WalkSent>;
  ticks: Readonly<Record<string, boolean>>;
  /** The file is from before the walk's last send: nothing in it starts ticked. */
  older?: boolean;
}): { changes: WalkChange[]; actions: PlotAction[]; document: PlotDocument; notes: readonly string[]; renamed: ReturnType<typeof fieldSuggestions>["renamed"] } {
  const { document, sent } = input;
  const here = new Map<string, Device[]>();
  for (const device of document.devices) here.set(deviceSuiteId(device), [...(here.get(deviceSuiteId(device)) ?? []), device]);
  const back = input.items.filter((one) => here.has(one.suiteId));
  if (back.length === 0) return { changes: [], actions: [], document, notes: [], renamed: new Map() };

  const pkg: FieldPackage = { ...input.pkg, annotations: [], items: back.map((one) => ({ ...one.item, suiteId: one.suiteId })) as FieldPackage["items"] };
  const first = fieldSuggestions(document, pkg, input.turns, {}, { acrossPages: true });
  // A copy made here keeps the shared id: the walk's changes are for the one it brought, the first.
  const picks = Object.fromEntries(first.choices.map((one) => [one.pickKey, one.candidates[0]!.deviceId]));
  const { suggestions, noBlock, renamed } = first.choices.length ? fieldSuggestions(document, pkg, input.turns, picks, { acrossPages: true }) : first;

  const sheets = allSheets(document);
  const items = new Map(back.map((one) => [one.suiteId, one]));
  const deviceById = new Map(document.devices.map((one) => [one.id, one]));
  const sizeOf = new Map((input.pkg.pages ?? []).map((page) => [clean(page.pageId), page]));
  const farOnPage = (a: { x: number; y: number }, b: { x: number; y: number }, pageId: string): boolean => {
    const page = sizeOf.get(pageId);
    return Math.hypot((a.x - b.x) * (page?.widthPt || 612), (a.y - b.y) * (page?.heightPt || 792)) > SAME_SPOT_PT;
  };
  /** Whether the device still sits where the walk last put it. */
  const untouchedSpot = (device: Device, was: WalkSent, turn: number): boolean => {
    const own = input.pkg.pages?.find((page) => page.ownSheet && walkPageKey(page) === was.page);
    const sheet = sheets.find((one) => (own ? one.id === own.ownSheet : one.suitePage === was.page));
    const plan = sheet?.viewport.underlay;
    if ((!plan && !own) || device.placement.kind !== "placed" || device.placement.sheetId !== sheet!.id || was.x === undefined || was.y === undefined) return false;
    const spot = shownSpot({ x: was.x, y: was.y }, turn);
    const at = own?.source?.app === "plot" ? planAt(sheet!, own, { x: was.x, y: was.y }) : underlayToViewport({ u: spot.x, v: spot.y }, plan!.placement);
    return Math.hypot(at.xIn - device.placement.xIn, at.yIn - device.placement.yIn) <= 0.02;
  };
  type Found = { readonly change: Omit<WalkChange, "ticked">; readonly suggestion: FieldSuggestion };
  const found: Found[] = [];
  const add = (kind: WalkChange["kind"], suiteId: string, device: Device, suggestion: FieldSuggestion, words: string, state: "same" | "mine" | "unknown") => found.push({
    suggestion,
    change: { id: `${kind}:${suiteId}`, kind, tag: device.name, words, ...(input.older ? { why: "This file is older than the last one." } : state === "mine" ? { why: "You changed this here." } : state === "unknown" ? { why: "Plot can't tell if you changed this here." } : {}) },
  });
  for (const suggestion of suggestions) {
    if (!("deviceId" in suggestion)) continue;
    const device = deviceById.get(suggestion.deviceId)!;
    const suiteId = deviceSuiteId(device);
    const { item, page } = items.get(suiteId)!;
    const was = sent.get(suiteId);
    const known = was?.page !== undefined;
    const state = (same: boolean) => (same ? "same" as const : known ? "mine" as const : "unknown" as const);
    if (suggestion.kind === "move") {
      if (known && was.page === page && was.x !== undefined && was.y !== undefined && !farOnPage(item.position!, { x: was.x, y: was.y }, clean(item.pageId))) continue;
      const to = drawingNumber(suggestion.sheetId);
      add("move", suiteId, device, suggestion, suggestion.fromSheetId ? `Move ${device.name} from ${drawingNumber(suggestion.fromSheetId)} to ${to}` : `Move ${device.name} on ${to}`,
        state(known && untouchedSpot(device, was, input.turnOfPage?.get(was.page!) ?? 0)));
    } else if (suggestion.kind === "tag") {
      if (known && clean(item.tag) === (was.tag ?? "")) continue;
      add("tag", suiteId, device, suggestion, `Rename ${device.name} to ${suggestion.newTag}`, state(known && device.name === (was.tagHere ?? was.tag)));
    } else if (suggestion.kind === "block") {
      add("block", suiteId, device, suggestion, suggestion.words, suggestion.mine ? "mine" : was?.category || device.walkCategory ? "same" : "unknown");
    } else if (suggestion.kind === "location") {
      if (known && clean(item.location) === (was.location ?? "")) continue;
      add("location", suiteId, device, suggestion, `${device.name} Location: ${said(clean(deviceField(device, "location")))} to "${suggestion.newLocation}"`, // With no last send to go by, a blank here is filled: nothing typed in the job is lost.
        state(clean(deviceField(device, "location")) === (was?.location ?? "") && (known || !clean(deviceField(device, "location")))));
    } else if (suggestion.kind === "description") {
      const note = itemNote(item);
      // A note the walk took off is listed below, with a Location it took off.
      if ((!note && was?.note) || note === clean(device.description) || (known && note === (was.note ?? ""))) continue;
      add("note", suiteId, device, suggestion, noteWords(device, suggestion.newDescription), state(known ? !changedByBoth(was.note ?? "", clean(device.description), note) : clean(device.description) === lastNote(device)));
    }
  }
  // What the walk took off: a blank says nothing to Import field changes, but here the last send tells.
  for (const { suiteId, item } of back) {
    const was = sent.get(suiteId);
    const device = here.get(suiteId)![0]!;
    if (was?.location && !clean(item.location) && clean(deviceField(device, "location"))) {
      add("location", suiteId, device, { n: 0, kind: "location", deviceId: device.id, newLocation: "", words: "" }, `${device.name} Location: "${clean(deviceField(device, "location"))}" to blank`, clean(deviceField(device, "location")) === was.location ? "same" : "mine");
    }
    if (was?.note && !itemNote(item) && clean(device.description)) {
      const { structured, newDescription } = surveyEvidence({ ...item, was: { notes: was.note, answers: {} } }, device);
      if (newDescription !== device.description) add("note", suiteId, device, { n: 0, kind: "description", deviceId: device.id, newDescription, evidence: structured, words: "" }, noteWords(device, newDescription), changedByBoth(was.note, clean(device.description), "") ? "mine" : "same");
    }
  }

  // Take the ticked ones, all together first, so two devices can swap Tags; then one by one, to find what can't be made.
  let now = document;
  const actions: PlotAction[] = [];
  const take = (list: readonly Found[]): boolean => {
    if (list.length === 0) return true;
    try {
      const steps = acceptActions(now, list.map((one) => one.suggestion));
      now = steps.reduce((doc, action) => previewAction({ document: doc, action }), now);
      actions.push(...steps);
      return true;
    } catch {
      return false;
    }
  };
  const wanted = found.filter(({ change }) => input.ticks[change.id] ?? !change.why);
  const refused = new Set<Found>();
  if (!take(wanted)) for (const one of wanted) if (!take([one])) refused.add(one);
  return {
    actions,
    document: now,
    notes: input.older ? [] : noBlock,
    renamed: input.older ? new Map() : renamed,
    changes: found.map((one) => ({
      ...one.change,
      ticked: wanted.includes(one) && !refused.has(one),
      ...(refused.has(one) ? { blocked: true, why: one.change.kind === "tag" ? "That Tag is taken in this job." : "Its Layer is locked here." } : {}),
    })),
  };
}

/**
 * Whether the job and the walk both changed the same line of a note. Lines the two only added join (`surveyEvidence`),
 * so nothing written here is lost; a line the walk changed that is not here as it was is for the designer to look at.
 */
const changedByBoth = (was: string, here: string, now: string): boolean => {
  const linesOf = (text: string) => text.split("\n").map((line) => line.trim()).filter(Boolean);
  const [old, own, walk] = [linesOf(was), linesOf(here), linesOf(now)];
  return old.some((line) => !walk.includes(line) && !own.includes(line));
};
const noteWords = (device: Device, to: string): string => `${device.name} note: ${said(clip(clean(device.description)))} to ${said(clip(to))}`;
/** A value in quotes, or the plain word blank. */
const said = (value: string): string => (value ? `"${value}"` : "blank");

/** The Description the last walk wrote, read back from what it left on the Device. */
const lastNote = (device: Device): string => (device.fieldEvidence ? surveyEvidence(device.fieldEvidence as Item).newDescription : "");
