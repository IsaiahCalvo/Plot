import { deviceSuiteId, type Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import type { Sheet } from "./sheet.ts";

/**
 * What each walk last sent this job (KAL-1005), kept on the job (`PlotDocument.walks`). When the walk comes again it
 * tells a change made in Walkthru from one the designer made here, and a new device from one the designer deleted.
 * An import only ever adds to it: a device or page stays listed after it is deleted here.
 */

/** One device as the walk last sent it. All blank on a job from before Plot kept this: the device came from a walk, and no more is known. */
export type WalkSent = {
  /** The Tag the walk gave it, and the Tag it took here when that one was blank or taken. */
  readonly tag?: string;
  readonly tagHere?: string;
  /** Its page (`Sheet.suitePage`) and its spot there, 0 to 1 on the page upright. */
  readonly page?: string;
  readonly x?: number;
  readonly y?: number;
  readonly location?: string;
  /** Its Category, with its Type (`libraryWords`). */
  readonly category?: string;
  /** Its notes as the Device's Description had them. */
  readonly note?: string;
  /** The photos, videos and voice notes it had, by media id. A device from before Plot kept this has none. */
  readonly media?: readonly string[];
};
/** A page's Building, Wing and Floor, in the walk's own words. */
export type PagePlace = { readonly building?: string; readonly wing?: string; readonly floor?: string; /** What the walk calls the page. A page from before Plot kept this has none. */ readonly title?: string };
/** A drawn mark as the walk last sent it, and as it then stood here: each a short print (walk-marks.ts). */
export type MarkSent = { readonly sent: string; readonly here: string; /** Its parts as last sent, a short print each. A mark from before Plot kept these has none. */ readonly parts?: readonly string[]; /** The parts a crew in Survey had changed, when it came through there: one they put back is news too. */ readonly crew?: readonly string[] };
/** A page's plan as the walk last sent it, and as it then stood here: each a short print (walk-plans.ts). `here` is blank when Plot can't tell. */
export type PlanSent = { readonly sent: string; readonly here: string; /** What was typed into its form boxes, a short print. A plan from before Plot kept this has none. */ readonly typed?: string; /** The /Rotate of the page as it came. A plan from before Plot kept this has none. */ readonly rotate?: number };
export type WalkRecord = {
  /** The walk's id (`job.suiteJobId`); blank on a job from before Plot kept this. */
  readonly id: string;
  /** Set when it is a drawing that started in Survey, sent from there. */
  readonly app?: "survey";
  readonly sentAt?: string;
  /** When the walk sent the photos kept here (`WalkSent.media`), when they came by way of Survey since `sentAt` (KAL-1055). */
  readonly mediaAt?: string;
  /** What the person wrote about the whole walk (`job.note`). It goes on to Survey with the job. */
  readonly note?: string;
  /** The title of each page it brought, by `Sheet.suitePage`. */
  readonly pages: Readonly<Record<string, string>>;
  /** The place of each page as the walk last sent it. A page from before Plot kept this has none. */
  readonly places?: Readonly<Record<string, PagePlace>>;
  readonly devices: Readonly<Record<string, WalkSent>>;
  /** The Categories the designer left out the last time. */
  readonly leftOut?: readonly string[];
  /** Each IT closet it brought (KAL-1010): the walk's Node and the Closet it is here. */
  readonly closets?: Readonly<Record<string, string>>;
  /** Each drawn mark it brought (KAL-1055), by the walk's own id for it. A mark from before Plot kept this has none. */
  readonly marks?: Readonly<Record<string, MarkSent>>;
  /** The plan of each page it brought (KAL-1055), by `Sheet.suitePage`. */
  readonly plans?: Readonly<Record<string, PlanSent>>;
  /** The drawing in Survey each page started as (KAL-1055), by `Sheet.suitePage`: "<document id>:<page>", as Survey named it. */
  readonly fromSurvey?: Readonly<Record<string, string>>;
};

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
const text = <K extends string>(value: Record<string, unknown>, key: K): { [P in K]?: string } => (typeof value[key] === "string" && value[key] ? { [key]: value[key] } as { [P in K]?: string } : {});

/** The job file's walks. A job from before Plot kept them starts with the devices and pages its Sheets say a walk brought. */
export function parseWalks(raw: unknown, sheets: readonly Sheet[], devices: readonly Device[]): readonly WalkRecord[] | undefined {
  if (!Array.isArray(raw)) return walksSoFar(sheets, devices);
  const out = raw.filter(isRecord).map((one): WalkRecord => ({
    id: typeof one.id === "string" ? one.id : "",
    ...(one.app === "survey" ? { app: "survey" as const } : {}),
    ...text(one, "sentAt"),
    ...text(one, "mediaAt"),
    ...text(one, "note"),
    pages: isRecord(one.pages) ? Object.fromEntries(Object.entries(one.pages).filter((entry): entry is [string, string] => typeof entry[1] === "string")) : {},
    ...(isRecord(one.places) ? { places: Object.fromEntries(Object.entries(one.places).filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1])).map(([key, place]) => [key, { ...text(place, "building"), ...text(place, "wing"), ...text(place, "floor"), ...text(place, "title") }])) } : {}),
    devices: isRecord(one.devices) ? Object.fromEntries(Object.entries(one.devices).filter((entry): entry is [string, Record<string, unknown>] => isRecord(entry[1])).map(([id, sent]) => [id, {
      ...text(sent, "tag"), ...text(sent, "tagHere"), ...text(sent, "page"), ...text(sent, "location"), ...text(sent, "category"), ...text(sent, "note"),
      ...(Number.isFinite(sent.x) && Number.isFinite(sent.y) ? { x: sent.x as number, y: sent.y as number } : {}),
      ...(Array.isArray(sent.media) ? { media: sent.media.filter((id): id is string => typeof id === "string") } : {}),
    }])) : {},
    ...(Array.isArray(one.leftOut) ? { leftOut: one.leftOut.filter((name): name is string => typeof name === "string") } : {}),
    ...(isRecord(one.closets) ? { closets: Object.fromEntries(Object.entries(one.closets).filter((entry): entry is [string, string] => typeof entry[1] === "string")) } : {}),
    ...(isRecord(one.marks) ? { marks: Object.fromEntries(Object.entries(one.marks).filter((entry): entry is [string, MarkSent] => isRecord(entry[1]) && typeof entry[1].sent === "string" && typeof entry[1].here === "string").map(([id, { sent, here, parts, crew }]) => [id, { sent, here, ...(Array.isArray(parts) && parts.every((part) => typeof part === "string") ? { parts } : {}), ...(Array.isArray(crew) && crew.every((part) => typeof part === "string") ? { crew } : {}) }])) } : {}),
    ...(isRecord(one.plans) ? { plans: Object.fromEntries(Object.entries(one.plans).filter((entry): entry is [string, PlanSent] => isRecord(entry[1]) && typeof entry[1].sent === "string" && typeof entry[1].here === "string").map(([id, { sent, here, typed, rotate }]) => [id, { sent, here, ...(rotate === 0 || rotate === 90 || rotate === 180 || rotate === 270 ? { rotate } : {}), ...(typeof typed === "string" ? { typed } : {}) }])) } : {}),
    ...(isRecord(one.fromSurvey) ? { fromSurvey: Object.fromEntries(Object.entries(one.fromSurvey).filter((entry): entry is [string, string] => typeof entry[1] === "string")) } : {}),
  }));
  return out.length > 0 ? out : undefined;
}

function walksSoFar(sheets: readonly Sheet[], devices: readonly Device[]): readonly WalkRecord[] | undefined {
  const pages = new Map(sheets.filter((sheet) => /^(walkthru|survey):/.test(sheet.suitePage ?? "")).map((sheet) => [sheet.id, sheet]));
  if (pages.size === 0) return undefined;
  const came = devices.filter((device) => device.suiteId && device.placement.kind === "placed" && pages.has(device.placement.sheetId));
  return [{
    id: "",
    pages: Object.fromEntries([...pages.values()].map((sheet) => [sheet.suitePage!, sheet.name])),
    devices: Object.fromEntries(came.map((device) => [deviceSuiteId(device), {}])),
  }];
}

/** What a job's listing says of its walks: their ids, or nothing. */
export function walkIdsOf(document: PlotDocument): { readonly walkIds?: readonly string[] } {
  const ids = (document.walks ?? []).filter((one) => one.app !== "survey").map((one) => one.id).filter(Boolean);
  return ids.length > 0 ? { walkIds: ids } : {};
}
/** The Survey documents and Projects a job was made from, for its listing here. They are no walks, so no job file names them. */
export function surveyIdsOf(document: PlotDocument): { readonly surveyIds?: readonly string[] } {
  const ids = (document.walks ?? []).filter((one) => one.app === "survey").map((one) => one.id).filter(Boolean);
  return ids.length > 0 ? { surveyIds: ids } : {};
}

/**
 * What the walks last said of each Device, for a job file, and when each walk was sent (KAL-1055). The same walk can go
 * straight to Survey too: a word Plot had from it first, and that somebody changed since, is no news when it comes there.
 * `from` is the walk's place in `walkIds`. A Device two walks brought has none.
 */
export function walkSaid(document: PlotDocument): { readonly times: { readonly walkSentAt?: readonly string[]; readonly walkMediaAt?: readonly string[] }; readonly of: (suiteId: string) => { readonly walk?: { readonly from: number; readonly location?: string; readonly note?: string; readonly media?: readonly string[] } } } {
  const walks = (document.walks ?? []).filter((one) => one.app !== "survey" && one.id);
  const times = walks.map((one) => one.sentAt ?? "");
  return {
    times: times.some(Boolean) ? { walkSentAt: times, ...(walks.some((one) => one.mediaAt) ? { walkMediaAt: walks.map((one) => one.mediaAt ?? "") } : {}) } : {},
    of: (suiteId) => {
      const [from, ...others] = walks.flatMap((one, index) => (one.devices[suiteId]?.page && times[index] ? [index] : []));
      if (from === undefined || others.length) return {};
      const { location, note, media } = walks[from]!.devices[suiteId]!;
      return { walk: { from, ...(location ? { location } : {}), ...(note ? { note } : {}), ...(media ? { media } : {}) } };
    },
  };
}

/** Keep what a walk sent: over its last record, taking nothing off it. */
export function withWalk(walks: readonly WalkRecord[] | undefined, next: WalkRecord): readonly WalkRecord[] {
  const list = walks ?? [];
  const before = list.find((one) => one.id === next.id);
  const merged = { ...next, pages: { ...before?.pages, ...next.pages }, devices: { ...before?.devices, ...next.devices }, ...(before?.places || next.places ? { places: { ...before?.places, ...next.places } } : {}), ...(before?.closets || next.closets ? { closets: { ...before?.closets, ...next.closets } } : {}), ...(before?.marks || next.marks ? { marks: { ...before?.marks, ...next.marks } } : {}), ...(before?.plans || next.plans ? { plans: { ...before?.plans, ...next.plans } } : {}), ...(before?.fromSurvey || next.fromSurvey ? { fromSurvey: { ...before?.fromSurvey, ...next.fromSurvey } } : {}) };
  return before ? list.map((one) => (one === before ? merged : one)) : [...list, merged];
}

/** The notes of the job's walks, for the job file Survey reads: one as it is, several under each other. */
export function walkNotes(document: PlotDocument): string {
  return [...new Set((document.walks ?? []).map((one) => one.note?.trim() ?? "").filter(Boolean))].join("\n\n");
}

/** A walk's word can come by way of Survey first. Once it is taken here, it is what the walk last said (KAL-1055). */
function withWordsBySurvey(document: PlotDocument, devices: Map<string, WalkSent>): Map<string, WalkSent> {
  for (const device of document.devices) {
    const sent = device.fieldTaken && devices.get(deviceSuiteId(device));
    if (!sent) continue;
    const later = (one: NonNullable<Device["fieldTaken"]>["notes"]) => (one?.walk && Date.parse(one.walk.at) > Date.parse(document.walks?.find((walk) => walk.id === one.walk!.id)?.sentAt ?? "") ? one.walk.said : undefined);
    const location = later(device.fieldTaken!.location), note = later(device.fieldTaken!.notes);
    if (location ?? note) devices.set(deviceSuiteId(device), { ...sent, ...(location ? { location } : {}), ...(note ? { note } : {}) });
  }
  return devices;
}

/**
 * The photos each walk brought straight to Survey, as Survey tells them with its changes (KAL-1055): the walk's own
 * list, so one the walker moves or deletes next comes off here too. `off` are the ones the crew took off since: the
 * walk doesn't put those on again. Undefined for what is no such list.
 */
export type WalkMediaBySurvey = readonly { readonly id?: string; readonly sentAt?: string; readonly devices?: Readonly<Record<string, { readonly ids?: readonly string[]; readonly off?: readonly string[] }>> }[];
export function mediaBySurvey(document: PlotDocument, said: unknown): { readonly walks: readonly WalkRecord[]; readonly off: readonly { readonly suiteId: string; readonly ids: readonly string[] }[] } {
  const walks: WalkRecord[] = [];
  const off: { suiteId: string; ids: string[] }[] = [];
  const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((id): id is string => typeof id === "string" && id !== "") : []);
  for (const one of Array.isArray(said) ? said.filter(isRecord) : []) {
    const record = (document.walks ?? []).find((walk) => walk.id && walk.id === one.id);
    const at = typeof one.sentAt === "string" ? Date.parse(one.sentAt) : NaN;
    if (!record || !isRecord(one.devices) || !(at > Date.parse(record.mediaAt ?? record.sentAt ?? ""))) continue;
    const devices = { ...record.devices };
    for (const [suiteId, media] of Object.entries(one.devices)) {
      const sent = devices[suiteId];
      if (!sent || !isRecord(media)) continue;
      // One the walk took off since stays listed, so it comes off here when the walk comes.
      devices[suiteId] = { ...sent, media: [...new Set([...names(media.ids), ...(sent.media ?? [])])] };
      const has = new Set(document.devices.filter((device) => deviceSuiteId(device) === suiteId).flatMap((device) => (device.jobAttachments ?? []).map((entry) => entry.mediaId)));
      const gone = names(media.off).filter((id) => !has.has(id));
      if (gone.length) off.push({ suiteId, ids: gone });
    }
    walks.push({ ...record, devices, mediaAt: one.sentAt as string });
  }
  return { walks, off };
}

/** What this job knows of a walk. Ids are the suite's own, so what another record says of one holds for this walk too. */
export function walkMemory(document: PlotDocument, id: string): { readonly record: WalkRecord | undefined; readonly pages: ReadonlyMap<string, string>; readonly places: ReadonlyMap<string, PagePlace>; readonly devices: ReadonlyMap<string, WalkSent>; readonly closets: ReadonlyMap<string, string>; readonly marks: ReadonlyMap<string, MarkSent>; readonly plans: ReadonlyMap<string, PlanSent>; readonly fromSurvey: ReadonlyMap<string, string> } {
  const walks = document.walks ?? [];
  const record = id ? walks.find((one) => one.id === id) : undefined;
  const ordered = [...walks.filter((one) => one !== record), ...(record ? [record] : [])];
  return {
    record,
    pages: new Map(ordered.flatMap((one) => Object.entries(one.pages))),
    places: new Map(ordered.flatMap((one) => Object.entries(one.places ?? {}))),
    devices: withWordsBySurvey(document, new Map(ordered.flatMap((one) => Object.entries(one.devices)))),
    closets: new Map(ordered.flatMap((one) => Object.entries(one.closets ?? {}))),
    marks: new Map(ordered.flatMap((one) => Object.entries(one.marks ?? {}))),
    plans: new Map(ordered.flatMap((one) => Object.entries(one.plans ?? {}))),
    fromSurvey: new Map(ordered.flatMap((one) => Object.entries(one.fromSurvey ?? {}))),
  };
}
