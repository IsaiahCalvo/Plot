import { withEnclosurePoeNote } from "./enclosure-poe-note.ts";
import { withDeviceRun } from "./camera-run-detail.ts";
import { withMonitorBoardWords } from "./monitor-board-words.ts";
import { withGatewayPanelWords } from "./gateway-panel-words.ts";
import { withFeedingAmps, withHeadEndAmps } from "./paging-head-amps.ts";
import { withBoughtSecurityRelay } from "./security-relay-printed.ts";
import { withOwnerGearRows } from "./systems/paging-owner-gear.ts";
import { withJobWords } from "./typical-job-words.ts";
import { withFreeAirCable } from "./free-air-detail.ts";
import { withScheduledLock } from "./lock-scheduled.ts";
import { withFarRadioHome } from "./radio-far-detail.ts";
import { withEdcSwitchHome } from "./switch-home-detail.ts";
import { withPagingSpeakerJob } from "./paging-speaker-detail.ts";
import { withVolumeControlJob } from "./paging-volume-detail.ts";
import { withAnalogHeadEnd } from "./paging-analog-detail.ts";
import { withSpeakerCable } from "./paging-speaker-cable.ts";
import { withLiveNotes } from "./typical-note-refs.ts";
import type { NoteRefHost } from "./note-refs.ts";
import type { Device, Stencil } from "./device.ts";
import { isWork } from "./device-status.ts";
import { PANEL_SECTION, PANEL_SECTION_TITLE, panelLayoutPages, panelPageKey, type PanelSheetHost } from "./panel-sheets.ts";
import { panelPageTitle } from "./panel-layout/pages.ts";
import { refreshPage, type PageWant } from "./recipes/generated.ts";
import { reconcilePages } from "./recipes/reconcile.ts";
import { drawingNumber, emptyTitleBlock, emptyViewport, sheetTemplateOf, titleSourceSheet, viewportBoxInches, withSetWideTitle, type Sheet, type TitleBlock } from "./sheet.ts";
import { generatedColumn } from "./typical-drawing.ts";
import { withKeptOperator } from "./operator-kept-printed.ts";
import { withLandedCloset } from "./closet-landed-words.ts";
import { typicalWiring } from "./typical-gen-input.ts";
import { artGeneration, artReady } from "./typical-gen/art.ts";
import { detailSheetScale, FLOOR_BODY_SCALE, MAX_DETAIL_SCALE, SCHNEIDER_BODY_SCALE } from "./detail-layout.ts";
import { EDC_ARCH_D_TEMPLATE } from "./template.ts";
import { compareTypicals, TYPICAL_KIND_INFO, TYPICAL_KINDS, type Typical, type TypicalKind } from "./typicals.ts";

/**
 * Detail Sheets lay themselves out (typicals decision 7): each kind's Section
 * (L doors, O cameras, K intercoms, M miscellaneous) holds only the Typicals
 * some Device uses, plus pinned ones, in code order, a few columns to a Sheet,
 * a new Sheet when one is full. Normal title block, scale None. Like the
 * Patching Sheets, a Sheet Plot made keeps his title block edits by its id.
 */

type SectionLike = { readonly letter: string; readonly title: string; readonly sheets: readonly Sheet[] };

export type DetailHost = {
  readonly sections: readonly SectionLike[];
  readonly typicals: readonly Typical[];
  readonly devices: readonly Device[];
  readonly project: { readonly name: string };
  /** With it, Section H lays out the panel layouts from the ACP Devices (panel-sheets.ts). */
  readonly stencil?: Stencil;
};

export function isDetailSheet(sheet: Pick<Sheet, "kind">): boolean {
  return sheet.kind === "detail";
}

/**
 * Typicals Plot prints: every one EDC's work points at (a New or relocated
 * Device), and every pinned one. A Typical only Existing or Remove Devices
 * name installs nothing, so it prints no detail (bughunt 25).
 */
export function typicalsInSet(host: Pick<DetailHost, "typicals" | "devices">): Typical[] {
  const used = new Set<string>();
  for (const device of host.devices) {
    if (device.typical?.kind === "ref" && isWork(device)) used.add(device.typical.typicalId);
  }
  return host.typicals.filter((typical) => typical.pinned || used.has(typical.id)).sort(compareTypicals);
}

/**
 * One kind's Typicals cut into Sheets of `columns` each. A wide Typical
 * (V17's head-end cabinet) takes a Sheet of its own, the full width, as a
 * wide riser does (bughunt 2, finding 15).
 */
export function detailPages(typicals: readonly Typical[], columns: number): Typical[][] {
  const pages: Typical[][] = [];
  const wide = new Set<Typical>();
  let page: Typical[] = [];
  const halves = new Set<Typical>();
  const all = typicals.flatMap((typical) => {
    const parts = splitParts(typical);
    if (parts) parts.forEach((one) => halves.add(one));
    return parts ?? [typical];
  });
  for (const typical of all) {
    // A detail split over two Pages takes each of them whole.
    if (halves.has(typical) || (columns > 1 && needsFullSheet(typical, columns))) {
      if (page.length > 0) pages.push(page);
      pages.push([typical]);
      wide.add(typical);
      page = [];
      continue;
    }
    // On a kind set three across (doors, intercoms), a third detail that would pull a Sheet of two
    // printing at Schneider's 5.04 pt under it starts the next Sheet (UI audit 21): the Sample School's
    // tall A3 took L01's words to 4.00 pt. A Sheet always holds two, so a set of tall details does not
    // become a Sheet each. Two-across kinds already print at size.
    if (page.length >= 2 && columns > 2 && pullsUnder(page, typical, columns)) {
      pages.push(page);
      page = [];
    }
    // No Sheet's words print under 4.5 pt on 11x17: a detail that would take a readable Sheet under that
    // starts the next one. Two tall door details side by side printed at 4.08 pt (Davion and Kent Place
    // L01, Nov 10 text audit); each on its own Sheet stands its views beside its wiring, well over the floor.
    if (page.length >= 1 && pullsUnderFloor(page, typical, columns)) {
      pages.push(page);
      page = [];
    }
    page.push(typical);
    if (page.length === columns) {
      pages.push(page);
      page = [];
    }
  }
  if (page.length > 0) pages.push(page);
  return balanced(pages, wide);
}

/**
 * One detail left alone on the last Sheet, after a Sheet of three or more, takes that Sheet's last
 * detail with it: Kent Place's four camera details printed three on O01 and one on a two-thirds
 * empty O02 (Nov 9 comparison, S4), where SE-011's O01 sets two to a sheet. A detail that takes a
 * whole Sheet by its width stays alone.
 */
function balanced(pages: Typical[][], wide: ReadonlySet<Typical>): Typical[][] {
  const last = pages.at(-1);
  const before = pages.at(-2);
  if (!last || !before || last.length !== 1 || before.length < 3 || wide.has(last[0]!)) return pages;
  return [...pages.slice(0, -2), before.slice(0, -1), [before.at(-1)!, last[0]!]];
}

/**
 * True when adding `next` would take `page` under the guide's body size. A
 * page of two already a little under it takes no third: two stacked door
 * details at 4.83 pt took a tall A3 too and fell to 4.00 pt (Schneider
 * comparison 2026-11-03, once a row stays stacked; detail-layout.ts).
 */
function pullsUnder(page: readonly Typical[], next: Typical, columns: number): boolean {
  const view = (detailView ??= viewportBoxInches(makeDetailSheet("L1", "", "")));
  const body = SCHNEIDER_BODY_SCALE * 0.999;
  const now = detailSheetScale(page, Math.min(columns, page.length), view.w, view.h);
  if (now < body) return true;
  const after = [...page, next];
  return detailSheetScale(after, Math.min(columns, after.length), view.w, view.h) < body;
}

/** True when `page` prints at or over the 4.5 pt floor and adding `next` would take it under. */
function pullsUnderFloor(page: readonly Typical[], next: Typical, columns: number): boolean {
  const view = (detailView ??= viewportBoxInches(makeDetailSheet("L1", "", "")));
  const floor = FLOOR_BODY_SCALE * 0.999;
  if (detailSheetScale(page, Math.min(columns, page.length), view.w, view.h) < floor) return false;
  const after = [...page, next];
  return detailSheetScale(after, Math.min(columns, after.length), view.w, view.h) < floor;
}

/**
 * A detail too big for a Page of its own at 4.5 pt on 11x17 (a booster or a rack whose wiring runs on
 * and on: ClickUp rebuild jobs 103, 106, 108) prints over two Pages, its wiring continued on the second,
 * as Schneider continues a drawing (typical-gen/detail.ts splitDetail). Null when it fits one Page, or
 * when two would print no larger. Both halves keep the Typical's id, so its Devices point at the first.
 */
export function splitParts(typical: Typical): readonly [Typical, Typical] | null {
  const seen = splitCache.get(typical);
  if (seen !== undefined) return seen;
  const result = findSplit(typical);
  splitCache.set(typical, result);
  return result;
}

const splitCache = new WeakMap<Typical, readonly [Typical, Typical] | null>();

function findSplit(typical: Typical): readonly [Typical, Typical] | null {
  const wiring = typicalWiring(typical);
  if (typical.drawing.kind !== "generated" || !wiring?.avLines || (wiring.context.kind !== "av" && wiring.context.kind !== "elev") || wiring.sheetPart) return null;
  const view = (detailView ??= viewportBoxInches(makeDetailSheet("L1", "", "")));
  const floor = FLOOR_BODY_SCALE * 0.999;
  const lone = detailSheetScale([typical], 1, view.w, view.h);
  if (lone >= floor) return null;
  const one = withSheetPart(typical, 1, "");
  const two = withSheetPart(typical, 2, "");
  if (generatedColumn(one)?.ok !== true || generatedColumn(two)?.ok !== true) return null;
  const split = Math.min(detailSheetScale([one], 1, view.w, view.h), detailSheetScale([two], 1, view.w, view.h));
  return split > lone * 1.02 ? [one, two] : null;
}

/** A half of a split detail: its wiring says which, and the second's heading says it goes on. */
function withSheetPart(typical: Typical, part: 1 | 2, other: string): Typical {
  const wiring = typicalWiring(typical)!;
  const subtitle = part === 2 ? `${typical.subtitle.trim() || typical.title.trim()} (Continued)`.trim() : typical.subtitle;
  return { ...typical, subtitle, wiring: { ...wiring, sheetPart: { part, other } } };
}

/** The half with the other Page's drawing number in its continuation words, made once per number. */
function withOtherPage(typical: Typical, other: string): Typical {
  const part = typical.wiring?.sheetPart;
  if (!part || part.other === other) return typical;
  let byNumber = otherCache.get(typical);
  if (!byNumber) otherCache.set(typical, (byNumber = new Map()));
  let out = byNumber.get(other);
  if (!out) byNumber.set(other, (out = { ...typical, wiring: { ...typical.wiring!, sheetPart: { part: part.part, other } } }));
  return out;
}

const otherCache = new WeakMap<Typical, Map<string, Typical>>();

/** Below this share of the size it would print across the whole Sheet, a column is too narrow for a drawing. */
const FULL_SHEET_BELOW = 0.7;
/** Under this a column's body words print under about 6 pt (the generator sets them at 5 pt). */
const MIN_COLUMN_SCALE = 1.2;
let detailView: { w: number; h: number } | null = null;

/**
 * True when a generated Typical's drawing, set in one of `columns` columns,
 * prints at under 70% of the size the whole Sheet gives it: its column, key
 * and notes would shrink to about 5 pt. The same column math detail-layout.ts uses.
 */
export function needsFullSheet(typical: Typical, columns: number): boolean {
  const generated = generatedColumn(typical);
  const view = (detailView ??= viewportBoxInches(makeDetailSheet("L1", "", "")));
  if (!generated?.ok) return false;
  const box = generated.column.box;
  const pad = 0.7;
  const tall = view.h - 1.5;
  const inColumn = Math.min((view.w / columns - pad) / box.w, tall / box.h, MAX_DETAIL_SCALE);
  const full = Math.min((view.w - pad) / box.w, tall / box.h, MAX_DETAIL_SCALE);
  // Only a drawing too small to read in its column takes a Sheet: a small clock elevation
  // already reads at full size in one (Schneider fidelity audit: Z2 sat alone on Z02).
  return inColumn < MIN_COLUMN_SCALE && inColumn < full * FULL_SHEET_BELOW;
}

export type DetailLayout = { readonly kind: TypicalKind; readonly letter: string; readonly pages: readonly (readonly Typical[])[] };

/** Where network details went until 2026-12-24 (KAL-1002). */
const OLD_NETWORK_SECTION = "T";
const NETWORK_KEY = "detail:network:";

/**
 * The Section a kind's details print in. A job that already has its network
 * details in T keeps them there, a page he detached too: its Sheet numbers may
 * be on drawings he has sent out.
 */
export function detailLetter(kind: TypicalKind, sections: readonly SectionLike[]): string {
  const old =
    kind === "network" &&
    sections.some(
      (section) =>
        section.letter === OLD_NETWORK_SECTION &&
        section.sheets.some((sheet) =>
          sheet.generated ? sheet.generated.key.startsWith(NETWORK_KEY) : sheet.detachedFrom ? sheet.detachedFrom.key.startsWith(NETWORK_KEY) : isDetailSheet(sheet),
        ),
    );
  return old ? OLD_NETWORK_SECTION : TYPICAL_KIND_INFO[kind].section;
}

/** The kind whose details print in this Section, if any. */
export function detailKindOf(letter: string | undefined, sections: readonly SectionLike[]): TypicalKind | undefined {
  return TYPICAL_KINDS.find((kind) => detailLetter(kind, sections) === letter);
}

export function detailLayout(host: Pick<DetailHost, "typicals" | "devices" | "sections">): DetailLayout[] {
  const shown = typicalsInSet(host);
  return TYPICAL_KINDS.flatMap((kind) => {
    const info = TYPICAL_KIND_INFO[kind];
    const pages = detailPages(shown.filter((typical) => typical.kind === kind), info.columns);
    return pages.length > 0 ? [{ kind, letter: detailLetter(kind, host.sections), pages }] : [];
  });
}

function detailTitle(kind: TypicalKind, index: number, count: number): string {
  const base = TYPICAL_KIND_INFO[kind].sheetTitle;
  return count > 1 ? `${base} ${index + 1} of ${count}` : base;
}

export function makeDetailSheet(id: string, name: string, projectName: string, titleFrom?: TitleBlock): Sheet {
  return {
    id,
    name,
    kind: "detail",
    template: sheetTemplateOf(EDC_ARCH_D_TEMPLATE),
    titleBlock: withSetWideTitle(emptyTitleBlock({ projectName, drawingTitle: name, template: EDC_ARCH_D_TEMPLATE }), titleFrom),
    viewport: emptyViewport(),
    buildingFloor: 1,
    notes: null,
    sheetTable: null,
    views: [],
    markers: [],
    shapes: [],
    layerStates: [],
  };
}

/**
 * The Sections with their detail Sheets rebuilt. Sections with nothing to show
 * lose theirs. The same array comes back when nothing changed, so an edit that
 * does not touch Typicals costs no new Sheets.
 */
/**
 * The detail pages each Section wants, by what they show: "detail:door:2" is
 * the second Door Details page; in H, "boardSchedule:1" and one
 * "panelType:<ACP id>" per Panel Type, keyed by the panel it draws, so a page
 * keeps its notes when the type letters close up.
 */
export function detailWants(host: Omit<DetailHost, "sections"> & { readonly sections: readonly SectionLike[] }): Map<string, { wants: PageWant[]; title: string }> {
  const wanted = new Map<string, { wants: PageWant[]; title: string }>();
  for (const item of detailLayout(host)) {
    const wants = item.pages.map((_, index): PageWant => ({ recipe: "detail", key: `detail:${item.kind}:${index + 1}`, title: detailTitle(item.kind, index, item.pages.length) }));
    wanted.set(item.letter, { wants, title: TYPICAL_KIND_INFO[item.kind].sheetTitle });
  }
  if (host.stencil) {
    const pages = panelLayoutPages(host as unknown as PanelSheetHost, (id) => typicalSheetOf(host, id));
    const wants = pages.map((page): PageWant => ({ recipe: page.kind === "type" ? "panelType" : "boardSchedule", key: panelPageKey(page), title: panelPageTitle(page) }));
    if (wants.length > 0) wanted.set(PANEL_SECTION, { wants, title: PANEL_SECTION_TITLE });
  }
  return wanted;
}

/** A title Plot wrote on a detail Sheet before pages carried their mark. */
const legacyTitle = (title: string): boolean => /^.+ (Details|Schedule)( \d+ of \d+)?$/.test(title);

/** A Section takes its details' name when it has none. D, "Schedules" for its Patching Schedule, names both while it holds network details. */
function sectionTitleWith(section: SectionLike, wanted: string | undefined): string {
  if (section.letter === "D") {
    if (wanted && section.title === D_TITLE) return `${D_TITLE} and ${wanted}`;
    if (!wanted && section.title === `${D_TITLE} and ${TYPICAL_KIND_INFO.network.sheetTitle}`) return D_TITLE;
  }
  return section.title || (wanted ?? section.title);
}
const D_TITLE = "Schedules";

export function withDetailSheets<S extends SectionLike>(host: Omit<DetailHost, "sections"> & { readonly sections: readonly S[] }): readonly S[] {
  // The paging measures the drawings: until the test site's art lands, the job keeps the pages it has (UI audit 22:
  // the site opened the Sample School without L02, because unmeasured door details all fit three to L01).
  if (!artReady()) return host.sections;
  const wanted = detailWants(host);
  const titleFrom = titleSourceSheet(host)?.titleBlock;
  let changed = false;
  const sections = host.sections.map((section): S => {
    // Section G's detail Sheets are the wall fields (wall-fields/sheets.ts).
    if (section.letter === "G") return section;
    const want = wanted.get(section.letter);
    if (!want && !section.sheets.some(isDetailSheet)) return section;
    const sheets = reconcilePages(section, {
      wants: want?.wants ?? [],
      owns: isDetailSheet,
      make: (page, id, existing) => (existing ? refreshPage(existing, id, page, legacyTitle) : { ...makeDetailSheet(id, page.title, host.project.name, titleFrom), generated: page }),
    });
    if (!sheets) return section;
    changed = true;
    return { ...section, title: sectionTitleWith(section, want?.title), sheets } as unknown as S;
  });
  return changed ? sections : host.sections;
}

/** Which Typicals print on this detail Sheet, left to right. */
export function typicalsOnDetailSheet(host: Pick<DetailHost, "typicals" | "devices" | "sections">, sheet: Sheet, raw = false): readonly Typical[] {
  if (!isDetailSheet(sheet)) return [];
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  const entry = detailLayout(host).find((item) => item.letter === section?.letter);
  // By its key ("detail:door:2"), so a page he detached does not shift the pages after it; an old page by its place.
  const keyed = sheet.generated && entry ? new RegExp(`^detail:${entry.kind}:(\\d+)$`).exec(sheet.generated.key) : null;
  const index = keyed ? Number(keyed[1]) - 1 : section?.sheets.filter(isDetailSheet).findIndex((one) => one.id === sheet.id) ?? -1;
  // Their notes as they print: a page they name is this set's page (typical-note-refs.ts), paging's wire words this job's (typical-job-words.ts).
  if (!entry || index < 0) return [];
  // A split detail's halves name each other's Page (the next one for the first half, the one before for the second).
  const pageNumber = (at: number): string => {
    const keyed = section!.sheets.find((one) => isDetailSheet(one) && one.generated?.key === `detail:${entry.kind}:${at + 1}`);
    const byPlace = section!.sheets.filter(isDetailSheet)[at];
    const other = keyed ?? byPlace;
    return other ? drawingNumber(other.id) : "";
  };
  return (entry.pages[index] ?? []).map((typical) => {
    if (raw) return typical;
    const part = typical.wiring?.sheetPart;
    const named = part ? withOtherPage(typical, pageNumber(part.part === 1 ? index + 1 : index - 1)) : typical;
    return typicalAsPrinted(host, named);
  });
}

/**
 * A Typical with this job's words, as its detail prints: page references, paging's wire words, the scheduled lock,
 * the far radio's and EDC switch's homes, a paging speaker's bought model and tie-in, and a Nyquist head end's rows the
 * owner's rack and network leave out ("(not used)"), the cable code and outdoor run its cameras really take (camera-run-detail.ts), the free-air cable callout a job's plan notes ask for, the security relay the Bill of Materials buys for an intercom door, the doors that keep their operator (operator-kept-printed.ts), and the closet its Devices land in for "in IDF" (closet-landed-words.ts). `typical show` reports the
 * same (NWR7, blind test 05 round 4 gap 3: it listed the zone words a tie-in V01 does not print).
 */
export function typicalAsPrinted(host: Pick<DetailHost, "typicals" | "devices" | "sections">, typical: Typical): Typical {
  return withOwnerGearRows(host as never, withFeedingAmps(host, withHeadEndAmps(host, withSpeakerCable(host as never, withAnalogHeadEnd(host as never, withVolumeControlJob(host, withPagingSpeakerJob(host, withEdcSwitchHome(host, withFarRadioHome(host, withScheduledLock(host, withMonitorBoardWords(host, withGatewayPanelWords(host, withJobWords(host, withLiveNotes(host as unknown as NoteRefHost, withEnclosurePoeNote(host, withDeviceRun(host, withFreeAirCable(host, withBoughtSecurityRelay(host as never, withKeptOperator(host, withLandedCloset(host as never, typical))))))))))))))))))));
}

/** Columns this detail Sheet is cut into: its kind's column count, or one for a wide Typical's own Sheet. */
export function detailColumnsOf(host: Pick<DetailHost, "sections" | "typicals" | "devices">, sheet: Sheet): number {
  const section = host.sections.find((item) => item.sheets.some((one) => one.id === sheet.id));
  const kind = detailKindOf(section?.letter, host.sections);
  const columns = kind ? TYPICAL_KIND_INFO[kind].columns : 3;
  const shown = typicalsOnDetailSheet(host, sheet);
  if (columns > 1 && shown.length === 1 && needsFullSheet(shown[0]!, columns)) return 1;
  // The last page of a kind splits its width among what it holds: one camera
  // detail no longer sits in the first of three columns (Schneider fidelity
  // audit, O02). Each still stops at the scale door details print at (MAX_DETAIL_SCALE).
  return shown.length > 0 ? Math.min(columns, shown.length) : columns;
}

/** "A1 (L01)": the Typical's code and the detail Sheet it prints on. */
export function typicalSheetOf(host: Pick<DetailHost, "typicals" | "devices" | "sections">, typicalId: string): string | null {
  return detailSheetIndex(host).get(typicalId) ?? null;
}

/**
 * Every printed Typical's first detail Sheet, worked out once per model
 * state: a schedule asks for each of its rows, and asking sheet by sheet
 * laid the details out again for every Device (each drop, set schedules).
 */
let sheetIndexCache: { key: readonly unknown[]; index: Map<string, string> } | null = null;

function detailSheetIndex(host: Pick<DetailHost, "typicals" | "devices" | "sections">): Map<string, string> {
  // The paging measures the art: an index made before it landed (the test site) put every door detail on L01.
  const key = [host.sections, host.typicals, host.devices, artGeneration()];
  if (sheetIndexCache && sheetIndexCache.key.every((item, at) => item === key[at])) return sheetIndexCache.index;
  const index = new Map<string, string>();
  for (const section of host.sections) {
    for (const sheet of section.sheets.filter(isDetailSheet)) {
      // Raw: a note that names a Typical asks this index for its page, so the index must not read the notes (KAL-631).
      for (const typical of typicalsOnDetailSheet(host, sheet, true)) if (!index.has(typical.id)) index.set(typical.id, drawingNumber(sheet.id));
    }
  }
  sheetIndexCache = { key, index };
  return index;
}
