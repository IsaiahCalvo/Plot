import { typicalSheetOf } from "./detail-sheets.ts";
import { BID_NOTE, bidNoteWords } from "./alternate-note.ts";
import { tiesIntoExistingPaging } from "./systems/paging-tie-in.ts";
import type { Device } from "./device.ts";
import { frontSheetOf } from "./front-sheets.ts";
import { allSheets, drawingNumber, isInSet, type Sheet } from "./sheet.ts";
import { typicalCode, type Typical } from "./typicals.ts";
import { sameBuilding } from "./closets.ts";
import { deviceHome, type HomeHost } from "./closet-homes.ts";
import { isWork } from "./device-status.ts";
import { plansReuse } from "./reused-wiring.ts";
import { deviceChains } from "./set-schedules/device-chain.ts";
import type { SetScheduleHost } from "./set-schedules/table.ts";
import { wallPageKeyOf, wallRide } from "./wall-fields/sheets.ts";
import { pageOfFloor } from "./riser/riser-draw-links.ts";
import type { RiserHost } from "./riser/riser-model.ts";
import type { RiserPage } from "./riser/riser-pages.ts";
import { riserLayout } from "./riser/riser-sheets.ts";

/**
 * Live references in notes (BUILD-PLAN slice 15, legend-notes.md): a note
 * keeps `{sheet:riser}` as typed and prints the riser's current number, so
 * renumbering never leaves "See C01" pointing at a page that moved. Read at
 * draw and print time; the note itself stores the token.
 *
 * - `{sheet:riser}`, `{sheet:legend}`, `{sheet:cover}`, `{sheet:list}`: that page.
 * - `{sheet:diagram}`: the System Diagram, Plot's or the one he drew.
 * - `{sheet:typical:A1}`: the detail Sheet that draws Typical A1.
 * - `{sheet:wall:MDF}`: the wall layout of the closet named MDF.
 * - `{sheet:<page key>}`: any page Plot draws, by what it shows (`riser:2`, `schedule:cable:1`).
 * - `{sheets:L}`: every Sheet of Section L, "L01 through L05".
 *
 * A reference to nothing prints plain words ("the riser") and is listed by
 * `noteRefProblems`, so the Notes pane, the CLI and Issue can say so.
 *
 * A draft (Sheet.inSet false, slice 19) never goes out, so a reference finds
 * a page of the set first. One that only finds a draft prints plain words too
 * and is listed with the draft's number, so "See C02" never names a page the
 * PDF leaves out.
 */

export type NoteRefHost = {
  readonly sections: readonly { readonly letter: string; readonly sheets: readonly Sheet[] }[];
  readonly typicals?: readonly Typical[];
  readonly devices?: readonly Device[];
  readonly closets?: readonly { readonly id: string; readonly name: string; readonly building?: string }[];
};

/**
 * The one page a set may simply not have yet: a job with one closet has no
 * riser, so "See the riser" stands in without a warning. Every job starts
 * with its cover, Legend and Drawing List, so a note that points at one he
 * deleted warns (bughunt 13).
 */
/** General note 1 as Plot writes it (general-notes.ts). */
export const HOME_RUN_NOTE = "Home run each cable to the closet the Cable Schedule names for it. Label both ends with the cable tag.";
/**
 * What general note 1 prints on a plan none of whose cables lands in a closet shown on a plan: a speaker add-on
 * tied into the existing system names no closet (NWR7, blind test 05: EDC's plans print no such note).
 */
export const NO_HOME_RUN_NOTE = "Label both ends of each cable with its cable tag.";
/**
 * General note 1 on a plan whose cable is all already in the walls: takeover doors and reused drops (Mt Holly, KAL-699
 * gap 13: "Home run each cable" on three schools where EDC lands the old wiring on new controllers). Mixed: both.
 */
export const REUSED_NOTE = "Existing cable stays in place. Re-terminate each cable on the new equipment the Cable Schedule names for it, and label both ends with the cable tag.";
export const MIXED_REUSE_NOTE = "Home run each new cable to the closet the Cable Schedule names for it. Existing cable stays in place: re-terminate it on the new equipment the Cable Schedule names. Label both ends of each cable with its cable tag.";

/**
 * General note 1 on a plan whose cable is all a booster's coax trunk: it passes splitter to splitter and tap to tap,
 * never a home run each (Demarest ERCES, hub job 174; Black Horse Pike, job 169 gap 2, edited by hand on every plan).
 */
export const TRUNK_NOTE = "The coax runs from the head end as a trunk: through each splitter, then tap to tap, ending on the last antenna of each run. The Cable Schedule names where each cable starts. Label both ends of each cable with its cable tag.";

/**
 * General note 1 on a plan with NAPCO single-point modules on the BSLC loop: they run module to module, not a home run
 * each (KAL-612 fixes 167 item 5; blind test set 10 job 04 round 2 gap 1 printed "Home run each cable" on that bus job).
 * Ptarmigan E201 and E202 note 1: "connect single point zone module to the BSLC bus using new wiring".
 */
export const SLC_LOOP_NOTE = "Run each single-point module's cable from the one before it on the BSLC loop, as the Cable Schedule names it. The first on each run goes back to the panel. Home run every other cable to the closet the Cable Schedule names. Label both ends of each cable with its cable tag.";

/** True when a Device on the plan rides a NAPCO BSLC loop from the one before it (device-chain.ts kind "bslc"). */
function slcLoopOnPlan(host: NoteRefHost, from: NoteFrom | undefined): boolean {
  const sheetId = (from as { readonly id?: string } | undefined)?.id;
  const full = host as unknown as SetScheduleHost;
  if (!sheetId || !full.cableTypes || !full.stencil) return false;
  const { links } = deviceChains(full);
  return (host.devices ?? []).some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId && links.get(device.id)?.kind === "bslc");
}

/** True when every cabled Device on the plan rides a coax trunk, and at least one is an antenna or splitter on it. */
function allTrunk(host: NoteRefHost, from: NoteFrom | undefined): boolean {
  const sheetId = (from as { readonly id?: string } | undefined)?.id;
  const full = host as unknown as SetScheduleHost;
  if (!sheetId || !full.cableTypes || !full.stencil) return false;
  const cabled = (host.devices ?? []).filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId && isWork(device) && device.cable?.kind !== "none");
  const { heads, antennas } = deviceChains(full);
  return cabled.some((device) => antennas.has(device.id)) && cabled.every((device) => antennas.has(device.id) || heads.has(device.id));
}

/** How much of the cable on the plan is reused, or null when the note has no plan or the plan has no cable. */
function planReuse(host: NoteRefHost, from: NoteFrom | undefined): "all" | "some" | "none" | null {
  const sheetId = (from as { readonly id?: string } | undefined)?.id;
  const full = host as unknown as SetScheduleHost;
  if (!sheetId || !full.cableTypes || !full.stencil) return null;
  return plansReuse(full, (host.devices ?? []).filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId && isWork(device) && device.cable?.kind !== "none"));
}

/**
 * True when the plan holds Devices with cable and none of it lands in a closet whose place is known: every one runs
 * to no closet, or to a closet marked verify in field.
 */
function noClosetRuns(host: NoteRefHost, from: NoteFrom | undefined): boolean {
  const sheetId = (from as { readonly id?: string } | undefined)?.id;
  if (!sheetId) return false;
  const work = (host.devices ?? []).filter((device) => device.placement.kind === "placed" && isWork(device) && device.cable?.kind !== "none");
  const here = work.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId);
  // A plan with no Devices of its own (NWR7's empty Ag Ed lower level, blind test 05 gap 4) says what the job's plans say.
  const cabled = here.length ? here : work;
  if (cabled.length === 0) return false;
  return cabled.every((device) => {
    // A speaker-only add-on's speaker ties into the owner's paging near it, not into a closet (KAL-695).
    if ("stencil" in host && host.typicals && tiesIntoExistingPaging(host as never, device)) return true;
    const home = deviceHome(host as unknown as HomeHost, device);
    return !home || home.closet.verify === true;
  });
}

/**
 * True when every cabled Device on the plan (the job's, on a plan with none) is a speaker that ties into the owner's
 * existing paging: no closet or head end of EDC's for general note 3 to point at (NWR7, blind test 05 round 3 gap 3).
 */
function allTieIn(host: NoteRefHost, from: NoteFrom | undefined): boolean {
  const sheetId = (from as { readonly id?: string } | undefined)?.id;
  if (!sheetId || !("stencil" in host) || !host.typicals) return false;
  const work = (host.devices ?? []).filter((device) => device.placement.kind === "placed" && isWork(device) && device.cable?.kind !== "none");
  const here = work.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheetId);
  const cabled = here.length ? here : work;
  return cabled.length > 0 && cabled.every((device) => tiesIntoExistingPaging(host as never, device));
}

/** General note 3 on a speaker-only add-on: where the new speakers tie in, in place of the closets. */
export const TIE_IN_NOTE = "Tie each new speaker into the nearest existing paging line. Field verify the line before you connect it.";

/** General note 3 as Plot writes it (general-notes.ts). */
export const RISER_NOTE = "See {sheet:riser} for closets, backbones and head-end equipment.";
/** What general note 3 prints on a job with no riser page. */
export const NO_RISER_NOTE = "See {sheet:schedule:cable} for the closet and head-end equipment each cable lands on.";
const NAMED_PAGES = new Set(["riser", "diagram", "system diagram"]);
/** His own Sheet takes the place of Plot's System Diagram by its title (system-page/diagram-sheets.ts). */
const DIAGRAM_TITLE = /\bsystems? diagram\b/i;

const TOKEN = /\{(sheets?):([^{}\n]{1,80})\}/g;

export function hasNoteRefs(text: string): boolean {
  TOKEN.lastIndex = 0;
  return TOKEN.test(text);
}

/** The first page of the set that matches, else the first draft (so the warning can name it). */
const bySetOrder = (host: NoteRefHost, test: (sheet: Sheet) => boolean): Sheet | undefined => {
  const sheets = allSheets(host).filter(test);
  return sheets.find(isInSet) ?? sheets[0];
};

/** The Sheet a note sits on, so "the riser" can mean its own building's riser page on a campus. */
export type NoteFrom = Pick<Sheet, "building" | "buildingFloor"> & Partial<Pick<Sheet, "floorAreas">>;

/**
 * The building a note on this Sheet reads for: the Sheet's own, else the one every floor area names (KAL-719: a page
 * that shows only Burke's floors, each area named Burke, points at Burke's riser). Areas of two buildings name none.
 */
export function noteBuilding(from: NoteFrom | undefined): string | undefined {
  const own = from?.building?.trim();
  if (own || !from?.floorAreas?.length) return own;
  const named = new Set(from.floorAreas.map((area) => area.building?.trim() ?? ""));
  const [only] = [...named];
  return named.size === 1 && only ? only : undefined;
}

/**
 * On a job of several buildings, the riser page that draws this plan's building and floor
 * (bughunt 29): C01 shows only the backbones, or another school, so a building's plans point at
 * their own building's riser. Undefined with one building or for a plan with no building.
 */
function buildingRiserFor(host: NoteRefHost, from: NoteFrom | undefined): Sheet | undefined {
  const building = noteBuilding(from);
  if (!building) return undefined;
  const full = host as unknown as Partial<RiserHost>;
  if (!full.devices || !full.closets) return undefined;
  const pages = riserLayoutOf({ ...full, typicals: full.typicals ?? [], cableTypes: full.cableTypes ?? [] } as RiserHost, host);
  // Two or more buildings, whether or not a campus page joins them: separate sites (South Amboy, Hazlet; Nov 9
  // audit) draw no campus page, and their plans printed "See C01", the first school's riser.
  if (new Set(pages.flatMap((page) => (page.kind === "building" ? page.bands.map((band) => band.building.trim().toLowerCase()) : []))).size < 2) return undefined;
  let at = pageOfFloor(pages, building, from!.buildingFloor);
  if (at < 0) at = pages.findIndex((page) => page.kind === "building" && page.bands.some((band) => sameBuilding(band.building, building)));
  return at < 0 ? undefined : bySetOrder(host, (sheet) => sheet.generated?.key === `riser:${at + 1}`);
}

const riserCache = new WeakMap<object, readonly RiserPage[]>();
function riserLayoutOf(full: RiserHost, key: object): readonly RiserPage[] {
  const hit = riserCache.get(key);
  if (hit) return hit;
  const pages = riserLayout(full).pages;
  riserCache.set(key, pages);
  return pages;
}

/** The Sheet one `{sheet:...}` names, or undefined. */
function sheetFor(host: NoteRefHost, what: string, from?: NoteFrom): Sheet | undefined {
  const key = what.trim();
  const lower = key.toLowerCase();
  if (lower === "riser") {
    const own = buildingRiserFor(host, from);
    if (own) return own;
  }
  // A page he detached is still that page to whoever reads the note (control sweep 2): Plot's own page first, then the detached one.
  // A one-closet job has no riser: its wall layout shows the closet and its head end instead (bughunt 27).
  if (lower === "riser") return bySetOrder(host, (sheet) => sheet.kind === "riser" || sheet.generated?.recipe === "riser") ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.recipe === "riser") ?? bySetOrder(host, (sheet) => isInSet(sheet) && sheet.generated?.recipe === "wallLayout");
  if (lower === "diagram" || lower === "system diagram")
    return (
      bySetOrder(host, (sheet) => sheet.kind === "diagram" || sheet.generated?.recipe === "systemDiagram") ??
      bySetOrder(host, (sheet) => sheet.detachedFrom?.recipe === "systemDiagram") ??
      bySetOrder(host, (sheet) => !sheet.generated && DIAGRAM_TITLE.test(`${sheet.name} ${sheet.titleBlock.drawingTitle}`))
    );
  if (lower === "legend" || lower === "cover") return frontSheetOf(host.sections, lower) ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.recipe === lower);
  if (lower === "list" || lower === "drawing list") return frontSheetOf(host.sections, "drawingList") ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.recipe === "drawingList") ?? frontSheetOf(host.sections, "legend");
  const typical = /^typical:(.+)$/i.exec(key);
  if (typical && host.typicals && host.devices) {
    const code = typical[1]!.trim().toUpperCase();
    const found = host.typicals.find((item) => typicalCode(item).toUpperCase() === code);
    const id = found ? typicalSheetOf({ typicals: host.typicals, devices: host.devices, sections: host.sections as never }, found.id) : null;
    // typicalSheetOf gives the drawing number ("L01"); a Sheet's id is "L1".
    return id ? bySetOrder(host, (sheet) => drawingNumber(sheet.id) === id) : undefined;
  }
  const wall = /^wall:(.+)$/i.exec(key);
  if (wall) {
    const name = wall[1]!.trim().toLowerCase();
    // "IDF 1, Building C" picks Building C's IDF 1 when two buildings each have one (bughunt 16).
    const comma = name.lastIndexOf(",");
    const inBuilding = comma > 0 ? { name: name.slice(0, comma).trim(), building: name.slice(comma + 1).trim() } : null;
    const closet =
      host.closets?.find((item) => item.name.trim().toLowerCase() === name || item.id === wall[1]!.trim()) ??
      (inBuilding ? host.closets?.find((item) => item.name.trim().toLowerCase() === inBuilding.name && (item.building ?? "").trim().toLowerCase() === inBuilding.building) : undefined);
    if (closet) {
      const own = bySetOrder(host, (sheet) => sheet.generated?.key === `wall:${closet.id}`) ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.key === `wall:${closet.id}`);
      if (own) return own;
      const drawn = "stencil" in host && host.devices !== undefined;
      // A closet that shares another closet's Sheet is found on that Sheet (wall-fields/sheets.ts, `wallPageGroups`).
      const shared = drawn ? wallPageKeyOf(host as unknown as Parameters<typeof wallPageKeyOf>[0], closet.id) : null;
      const beside = shared ? bySetOrder(host, (sheet) => sheet.generated?.key === shared) : undefined;
      if (beside) return beside;
      // An unsurveyed wall that prints on the Enclosure Schedule's Sheet (wall-fields/sheets.ts, `wallRide`).
      const rides = drawn && wallRide(host as unknown as Parameters<typeof wallRide>[0])?.entries.some((entry) => entry.id.startsWith(`${closet.id}:`));
      return rides ? bySetOrder(host, (sheet) => sheet.generated?.recipe === "enclosureSchedule") : undefined;
    }
  }
  const exact = bySetOrder(host, (sheet) => sheet.generated?.key === key) ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.key === key);
  if (exact) return exact;
  // "schedule:intrusion" with no page number is its first page (ClickUp rebuilds, Davion gap 23).
  const first = /:\d+$/.test(key) ? key : `${key}:1`;
  const own = first === key ? undefined : bySetOrder(host, (sheet) => sheet.generated?.key === first) ?? bySetOrder(host, (sheet) => sheet.detachedFrom?.key === first);
  if (own) return own;
  // A short schedule that shares a Sheet has no page of its own: it prints on the Sheet it sits under
  // (set-schedules/sheets.ts). Watchung's notes pointed at {sheet:schedule:zones} and found nothing (Nov 9 re-issue).
  const riding = /^schedule:([a-z]+):1$/i.exec(first);
  if (riding) {
    const kind = riding[1]!.toLowerCase();
    // A page he detached keeps the words of the schedules that rode it (recipes/detach.ts).
    return bySetOrder(host, (sheet) => [...(sheet.alsoSchedules ?? []), ...(sheet.detachedFrom?.riders ?? [])].some((one) => one.toLowerCase() === kind));
  }
  // The Board Schedule under the Enclosure Schedule (panel-sheets.ts): its page is that Sheet.
  if (/^boardSchedule:1$/i.test(first)) return bySetOrder(host, (sheet) => sheet.generated?.recipe === "enclosureSchedule");
  return undefined;
}

/** The words a reference to nothing prints: "the riser", "the A1 detail". */
function plainWords(what: string): string {
  const key = what.trim();
  const lower = key.toLowerCase();
  if (lower === "riser") return "the riser";
  if (lower === "diagram" || lower === "system diagram") return "the system diagram";
  if (lower === "legend") return "the Legend";
  if (lower === "cover") return "the cover";
  if (lower === "list" || lower === "drawing list") return "the Drawing List";
  const typical = /^typical:(.+)$/i.exec(key);
  if (typical) return `the ${typical[1]!.trim().toUpperCase()} detail`;
  const wall = /^wall:(.+)$/i.exec(key);
  if (wall) return `the ${wall[1]!.trim()} wall layout`;
  const schedule = /^schedule:([a-z]+)/i.exec(key);
  if (schedule) return `the ${schedule[1]!.toLowerCase()} schedule`;
  return "the drawing";
}

/** One reference as it prints, and whether it found its page; `draft` names the draft it found instead. */
export function resolveRef(host: NoteRefHost, kind: "sheet" | "sheets", what: string, from?: NoteFrom): { text: string; ok: boolean; draft?: string } {
  if (kind === "sheets") {
    const letter = what.trim().toUpperCase();
    const all = host.sections.find((section) => section.letter.toUpperCase() === letter)?.sheets ?? [];
    const sheets = all.filter(isInSet);
    if (sheets.length === 0) return { text: `the ${letter} Pages`, ok: false, ...(all.length > 0 ? { draft: drawingNumber(all[0]!.id) } : {}) };
    const first = drawingNumber(sheets[0]!.id);
    const last = drawingNumber(sheets[sheets.length - 1]!.id);
    return { text: first === last ? first : `${first} through ${last}`, ok: true };
  }
  const sheet = sheetFor(host, what, from);
  if (sheet && !isInSet(sheet)) return { text: plainWords(what), ok: false, draft: drawingNumber(sheet.id) };
  if (!sheet) return { text: plainWords(what), ok: false };
  // A schedule named with no page number is all its pages: "K01 through K09", not K01 alone, when it runs on
  // (look pass 11: Watchung's plan note sent the reader to K01 for a zone printed on K07).
  const whole = /^schedule:[a-z]+$/i.exec(what.trim());
  const run = whole && sheet.generated?.key.toLowerCase() === `${whole[0].toLowerCase()}:1` ? allSheets(host).filter((one) => isInSet(one) && new RegExp(`^${whole[0]}:\\d+$`, "i").test(one.generated?.key ?? "")) : [];
  const last = run.length > 1 ? drawingNumber(run[run.length - 1]!.id) : "";
  const first = drawingNumber(sheet.id);
  return { text: last && last !== first ? `${first} through ${last}` : first, ok: true };
}

/**
 * A note's words as they print, the references in it that found nothing, and
 * the ones that found only a draft (`drafts`, token and the draft's number).
 */
export function resolveNoteText(host: NoteRefHost, text: string, from?: NoteFrom): { text: string; bad: string[]; drafts: { token: string; sheet: string }[] } {
  // Plot's own general note 3 on a job with no riser page pointed at "the riser", a page the set never has
  // (hub, Rutgers Prep gap 11: reworded by hand on all three plans). It names the Cable Schedule instead.
  // The bid note prints the plan's own alternate words (alternate-note.ts).
  if (text.trim() === BID_NOTE) {
    const sheetId = (from as { readonly id?: string } | undefined)?.id;
    return { text: (sheetId ? bidNoteWords(host.devices ?? [], sheetId) : null) ?? BID_NOTE, bad: [], drafts: [] };
  }
  const reuse = text.trim() === HOME_RUN_NOTE ? planReuse(host, from) : null;
  if (reuse === "all") return { text: REUSED_NOTE, bad: [], drafts: [] };
  if (text.trim() === HOME_RUN_NOTE && noClosetRuns(host, from)) return { text: NO_HOME_RUN_NOTE, bad: [], drafts: [] };
  if (reuse === "some") return { text: MIXED_REUSE_NOTE, bad: [], drafts: [] };
  if (text.trim() === HOME_RUN_NOTE && allTrunk(host, from)) return { text: TRUNK_NOTE, bad: [], drafts: [] };
  if (text.trim() === HOME_RUN_NOTE && slcLoopOnPlan(host, from)) return { text: SLC_LOOP_NOTE, bad: [], drafts: [] };
  if (text.trim() === RISER_NOTE && allTieIn(host, from)) return { text: TIE_IN_NOTE, bad: [], drafts: [] };
  if (text.trim() === RISER_NOTE && !resolveRef(host, "sheet", "riser", from).ok && !resolveRef(host, "sheet", "riser", from).draft && resolveRef(host, "sheet", "schedule:cable", from).ok) text = NO_RISER_NOTE;
  const bad: string[] = [];
  const drafts: { token: string; sheet: string }[] = [];
  const out = text.replace(TOKEN, (token, kind: string, what: string) => {
    const hit = resolveRef(host, kind === "sheets" ? "sheets" : "sheet", what, from);
    if (hit.draft) drafts.push({ token, sheet: hit.draft });
    // "See the riser" reads right before a job has one (general note 3 on a new plan): only a named item that is missing is a problem.
    else if (!hit.ok && !(kind === "sheet" && NAMED_PAGES.has(what.trim().toLowerCase()))) bad.push(token);
    return hit.text;
  });
  return { text: out, bad, drafts };
}

/** The drawing number a bad `{sheet:B04}` names when B04 is a page he draws, else undefined. */
export function yourPageIn(host: NoteRefHost, token: string): string | undefined {
  const typed = /^\{sheet:\s*([A-Za-z]\d{2,3})\s*\}$/.exec(token)?.[1]?.toUpperCase();
  return typed && allSheets(host).some((one) => drawingNumber(one.id) === typed) ? typed : undefined;
}

/** What the Notes pane says under a reference that finds nothing. */
export function badRefWords(host: NoteRefHost, token: string): string {
  const yours = yourPageIn(host, token);
  return yours
    ? `${token} names ${yours}, a page you draw. A keynote follows only pages Plot draws, so it prints plain words. Type ${yours} as plain words.`
    : `${token} finds no Page in this set. It prints plain words.`;
}

/** What a reference to a draft says, by writing-rules.md. */
export function draftRefWords(token: string, sheet: string): string {
  return `${token} points at ${sheet}, a draft that is not in the set. It prints plain words until you put ${sheet} in the set.`;
}

/** A note's words as they print. */
export function noteText(host: NoteRefHost, text: string, from?: NoteFrom): string {
  return printsOtherwise(text) ? resolveNoteText(host, text, from).text : text;
}

/** True when a note's printed words can differ from its typed ones: it holds a reference, or it is general note 1. */
export function printsOtherwise(text: string): boolean {
  return hasNoteRefs(text) || text.trim() === HOME_RUN_NOTE || text.trim() === BID_NOTE;
}

/** `yours`: the token names a page he draws by its number ({sheet:B04}), which a reference cannot follow. */
export type NoteRefProblem = { readonly sheetId: string; readonly noteId: string; readonly number: number; readonly token: string; readonly draft?: string; readonly yours?: string };

/** Every reference in every note of the set that finds no page. */
export function noteRefProblems(host: NoteRefHost): NoteRefProblem[] {
  return allSheets(host).flatMap((sheet) =>
    (sheet.notes?.notes ?? []).flatMap((note) => {
      if (!hasNoteRefs(note.text)) return [];
      const refs = resolveNoteText(host, note.text, sheet);
      return [
        ...refs.bad.map((token) => {
          const yours = yourPageIn(host, token);
          return { sheetId: sheet.id, noteId: note.id, number: note.number, token, ...(yours ? { yours } : {}) };
        }),
        ...refs.drafts.map((item) => ({ sheetId: sheet.id, noteId: note.id, number: note.number, token: item.token, draft: item.sheet })),
      ];
    }),
  );
}

/** What a problem says, by writing-rules.md. */
export function noteRefProblemWords(problem: NoteRefProblem): string {
  if (problem.draft) return `Keynote ${problem.number} on ${drawingNumber(problem.sheetId)} points at ${problem.draft}, a draft that is not in the set. It prints plain words instead.`;
  // "the set has no such Sheet" was wrong for {sheet:B04} when B04 is his own plan (bughunt 13).
  if (problem.yours) return `Keynote ${problem.number} on ${drawingNumber(problem.sheetId)} points at ${problem.token}, a page you draw. A keynote follows only pages Plot draws, so it prints "the drawing". Type ${problem.yours} as plain words.`;
  const named = /^\{sheet:(legend|cover|list|drawing list)\}$/i.exec(problem.token);
  if (named) {
    const words = plainWords(named[1]!);
    return `Keynote ${problem.number} on ${drawingNumber(problem.sheetId)} points at ${words}, and the set has none. It prints "${words}" instead.`;
  }
  return `Keynote ${problem.number} on ${drawingNumber(problem.sheetId)} points at ${problem.token}, and the set has no such Page. It prints plain words instead.`;
}
