import { LAYER_PLAN_FURNITURE } from "./layers.ts";
import { isHandhole } from "./site-work.ts";
import { printsLayer } from "./layer-print.ts";
import { deviceField, type Device } from "./device.ts";
import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFName, PDFRawStream, PDFRef, PDFString, decodePDFRawStream } from "pdf-lib";
import { STRIP_HEIGHT_IN, STRIP_RIGHT_IN } from "../sheet/title-block-layout.ts";
import type { PlotDocument } from "./model.ts";
import { pageTexts, readSheetLinks } from "./pdf-links.ts";
import { ARCH_D_WIDTH_IN, PT_PER_IN } from "./pdf-write.ts";
import { halfSizeTransform } from "./print-paper.ts";
import { legendRows, placedCounts } from "./front-data.ts";
import { isFloorPlanSheet, northDegOf, planScaleOf } from "./plan-furniture.ts";
import { bomSchedule } from "./set-schedules/bom.ts";
import { cableRunsOf, EXISTING_NOT_MEASURED } from "./set-schedules/cable.ts";
import { TIE_IN_PATHWAY } from "./systems/paging-tie-in.ts";
import { pagingZones } from "./systems/paging-zones.ts";
import { tagBuildingOf } from "./tag-buildings.ts";
import { deviceChains } from "./set-schedules/device-chain.ts";
import { isWork } from "./device-status.ts";
import { isHeadEnd } from "./closet-homes.ts";
import { titleLinePools } from "./issue-better.ts";
import { doorOfHardware } from "./door-schedule.ts";
import { allSheets, drawingNumber, setSheets, SET_WIDE_TITLE_FIELDS } from "./sheet.ts";
import { aimOptics, deviceViewCone } from "./view-cone-resolve.ts";

/**
 * The checks of an issued set a machine can run, from the "better than SE-011" list
 * (docs/reference/beat-schneider.md): links, bookmarks, text height, stray template
 * words, and title block lines that agree on every Sheet; and, with the job in hand,
 * plans with no north arrow or bar scale, cameras with no cone, and cables with no
 * length or far end, symbols the Legend leaves out, and Devices the Legend and the
 * Device Count do not both hold.
 */

/** The smallest text a drawing field may hold on 11x17: 1/8 in on Arch D (LANL CSM200 212.1D). */
export const MIN_TEXT_PT = 4.5;

/** Words a template leaves behind. SE-011 prints "Title goes here" and leaves "Systems Description" as typed. */
const TEMPLATE_WORDS = /\b(title goes here|lorem ipsum|placeholder|your (?:company|project|text) (?:name )?here|click to add|untitled)\b/i;

/**
 * How narrow a word may be pressed and still count as easy to read. No drawing standard we found gives a number;
 * 0.8 is the common CAD floor for a text style's width factor, and Arial Narrow, a face made to be read, is 82% of Arial.
 * Reported, never a fault: the height rule is the one with a source.
 */
export const PRESS_FLOOR = 0.8;

export type SmallText = { readonly page: string; readonly pageIndex: number; readonly text: string; readonly pt: number };

export type SetCheck = {
  readonly pages: number;
  /** Check 1: places that open another Sheet. */
  readonly links: number;
  /** Check 2: pages with no bookmark of their own. */
  readonly pagesWithoutBookmark: readonly number[];
  /** Check 8: drawing field text under 4.5 pt on 11x17, smallest first. */
  readonly smallText: readonly SmallText[];
  /** Drawing field words pressed narrower than PRESS_FLOOR, narrowest first. For the eye, not a fault. */
  readonly pressedText: readonly { readonly page: string; readonly text: string; readonly stretch: number }[];
  /** Check 9: template words left in the text. */
  readonly templateWords: readonly { readonly page: string; readonly text: string }[];
  /** Check 9: set-wide title block lines that read more than one way. */
  readonly titleLines: readonly { readonly field: string; readonly values: readonly string[] }[];
  /** Check 3: plan Sheets in the set that print no north arrow or no bar scale. */
  readonly plans: readonly { readonly sheet: string; readonly missing: readonly ("north arrow" | "bar scale")[] }[];
  /** Check 6: placed cameras that show no cone. */
  readonly camerasWithoutCone: readonly string[];
  /** Of those, the camera models Plot has no lens figures for: they draw only once aimed, on a 90° stand-in (aimOptics). */
  readonly conesNoLens?: readonly string[];
  /** Check 7: cables with no length, or no far end. */
  /** `tbd`: rows that print TBD for length because their closet is marked verify in field. They pass: the set says what it does not know. */
  readonly cables: { readonly rows: number; readonly noLength: readonly string[]; readonly noEnd: readonly string[]; readonly tbd?: number; /** Cable tags two Devices' cables share, as "C-01-01: C-1-01, IR-1-01". */ readonly sameTag?: readonly string[]; /** Printed rows the check passes over: cable by others, and the legs of a composite cable. */ readonly notChecked?: number };
  /** Check 5, the part a machine can read: symbols on the plans that the Legend leaves out (a row hidden by hand). */
  readonly notInLegend: readonly { readonly symbol: string; readonly placed: number }[];
  /**
   * Check 5: the Legend counts what the plans show, the Device Count what the job buys. They agree when every
   * Device the job buys is on a plan of the set, and every new Device on a plan is counted. Existing Devices
   * are on the Legend only, by design.
   */
  readonly counts: { readonly onPlans: number; readonly counted: number; readonly countedNotOnPlan: readonly string[]; readonly onPlanNotCounted: readonly string[] };
  /** Check 4: placed Devices whose tag a search does not find on their plan page, or on any other page. */
  readonly tags: { readonly devices: number; readonly notOnPlan: readonly string[]; readonly onNoOtherPage: readonly string[] };
};

/** The words of a page a search would land on, and its tag ranges ("ACP-1-01 to ACP-1-23"). */
export type PageWords = { readonly words: ReadonlySet<string>; readonly ranges: readonly { prefix: string; from: number; to: number }[] };

const TAG_END = /^(.*?)(\d+)$/;

export function pageWords(texts: readonly string[]): PageWords {
  const words = new Set<string>();
  const ranges: { prefix: string; from: number; to: number }[] = [];
  for (const text of texts) {
    for (const word of text.split(/[^A-Za-z0-9.\-]+/)) if (word) words.add(word);
    // "C-1-01 to C-1-11", and the System Diagram's "GW-1-01 thru GW-1-05", also inside a longer line (Haledon, hub job 88).
    for (const range of text.matchAll(/([^\s,;()]+)\s+(?:to|thru)\s+([^\s,;()]+)/g)) {
      const a = TAG_END.exec(range[1]!);
      const b = TAG_END.exec(range[2]!);
      if (a && b && a[1] === b[1]) ranges.push({ prefix: a[1]!, from: Number(a[2]), to: Number(b[2]) });
    }
  }
  return { words, ranges };
}

export function pageHolds(page: PageWords | undefined, tag: string): boolean {
  if (!page) return false;
  if (page.words.has(tag)) return true;
  const end = TAG_END.exec(tag);
  return Boolean(end && page.ranges.some((range) => range.prefix === end[1] && Number(end[2]) >= range.from && Number(end[2]) <= range.to));
}

function tagChecks(document: PlotDocument, pages: readonly PageWords[], titles: readonly string[]): SetCheck["tags"] {
  const pageOf = new Map(setSheets(document).map((sheet) => [sheet.id, titles.findIndex((title) => title.split(" ")[0] === drawingNumber(sheet.id))]));
  const placed = document.devices.filter((device) => device.placement.kind === "placed" && (pageOf.get(device.placement.sheetId) ?? -1) >= 0 && device.name.trim());
  const notOnPlan: string[] = [];
  const onNoOtherPage: string[] = [];
  // Door hardware under a reader prints no tag of its own: the door's row and bubble carry the reader's (Sample School's six contacts).
  const rides = doorOfHardware(document.stencil, document.devices, allSheets(document));
  for (const device of placed) {
    if (rides.has(device.id)) continue;
    const own = pageOf.get(device.placement.kind === "placed" ? device.placement.sheetId : "")!;
    // Head-end gear is a labelled box on its plan with no bubble (tag ruling, Nov 3): its tag is in the schedules only.
    if (!isHeadEnd(document, device) && !pageHolds(pages[own], device.name)) notOnPlan.push(device.name);
    // An Existing Device is shown on its plan and kept off every schedule (device-status.ts), so its plan is its only page.
    // The GC's hand-hole is the GC's to buy: its plan and the Legend's Site Work count are its only pages (site-work.ts).
    if (isWork(device) && !isHandhole(document.stencil, device) && !pages.some((page, index) => index !== own && pageHolds(page, device.name))) onNoOtherPage.push(device.name);
  }
  return { devices: placed.length, notOnPlan, onNoOtherPage };
}

/** A Location that says the spot is not EDC's to pick yet: "Location by owner", "By District", "Owner to locate", "Client to designate". */
export const SPOT_BY_OWNER = /\bby (the )?(owner|district|customer|client|others)\b|\b(owner|district|customer|client|tenant) to (locate|pick|place|designate|decide|choose)\b|\blocation (TBD|to be determined)\b/i;

/** What the job itself says about checks 3, 6 and 7. */
function countChecks(document: PlotDocument): SetCheck["counts"] {
  const setIds = new Set(setSheets(document).map((sheet) => sheet.id));
  const furniture = new Set(document.stencil.blocks.filter((block) => block.categoryId === "furniture").map((block) => block.id));
  // A hand-hole is the GC's, not EDC's to count or buy: the Legend's Site Work lists it (site-work.ts).
  const real = document.devices.filter((device) => !furniture.has(device.blockId) && !isHandhole(document.stencil, device));
  const onPlans = real.filter((device) => device.placement.kind === "placed" && setIds.has(device.placement.sheetId));
  const counted = new Set(bomSchedule(document).groups.flatMap((group) => group.rows.flatMap((row) => row.deviceIds ?? [])));
  const shown = new Set(onPlans.map((device) => device.id));
  const rides = doorOfHardware(document.stencil, document.devices, allSheets(document));
  return {
    onPlans: onPlans.length,
    counted: real.filter((device) => counted.has(device.id)).length,
    // A job with no plan in the set (schedules only) has nothing to compare against.
    // A Device whose spot the sources leave to the owner (a desk station "Location by owner", hub job 35) is counted
    // and on no plan on purpose: its Location says so, and the check does not ask for a spot nobody knows.
    countedNotOnPlan: onPlans.length === 0 ? [] : real.filter((device) => counted.has(device.id) && !shown.has(device.id) && !SPOT_BY_OWNER.test(deviceField(device, "location"))).map((device) => device.name),
    // A door is one row and one bubble, at its reader (tag ruling, Nov 3): its contact and lock ride on that row.
    onPlanNotCounted: onPlans.filter((device) => isWork(device) && !counted.has(device.id) && !rides.has(device.id)).map((device) => device.name),
  };
}

/**
 * Devices grouped by the Building their tags count in, each with the Building's name: a Device with no Building
 * could be anywhere, so it joins every group (tag-buildings.ts). Only groups of two or more.
 */
function byBuilding<T extends Device>(devices: readonly T[], sections: PlotDocument["sections"]): { readonly building: string; readonly devices: readonly T[] }[] {
  const named = new Map<string, { building: string; devices: T[] }>();
  const loose: T[] = [];
  for (const device of devices) {
    const building = tagBuildingOf(device, sections);
    if (!building) loose.push(device);
    else named.set(building.toUpperCase(), { building, devices: [...(named.get(building.toUpperCase())?.devices ?? []), device] });
  }
  const groups = named.size === 0 ? [{ building: "", devices: loose }] : [...named.values()].map((group) => ({ building: named.size > 1 ? group.building : "", devices: [...group.devices, ...loose] }));
  return groups.filter((group) => group.devices.length > 1);
}

/**
 * The Devices on each one cable line, by id: a paging zone's speakers and the amplifier that feeds it, and each bus
 * or coax chain from its head. Their cables carry one tag on purpose.
 */
function lineSets(document: PlotDocument): Set<string>[] {
  const zones = pagingZones(document as unknown as Parameters<typeof pagingZones>[0]).map((zone) => new Set([...zone.speakers.map((one) => one.device.id), ...(zone.amp ? [zone.amp.device.id] : [])]));
  const { links } = deviceChains(document);
  const root = new Map<string, string>();
  const find = (id: string): string => {
    const up = root.get(id);
    return up === undefined || up === id ? id : find(up);
  };
  for (const [id, link] of links) root.set(find(id), find(link.prev.id));
  const chains = new Map<string, Set<string>>();
  for (const id of [...links.keys(), ...[...links.values()].map((link) => link.prev.id)]) chains.set(find(id), (chains.get(find(id)) ?? new Set<string>()).add(id));
  return [...zones, ...chains.values()];
}

function jobChecks(document: PlotDocument): Pick<SetCheck, "plans" | "camerasWithoutCone" | "conesNoLens" | "cables" | "notInLegend" | "counts"> {
  const onPlans = placedCounts(document);
  const notInLegend = legendRows(document)
    .filter((row) => row.hidden && (onPlans.get(row.blockId) ?? 0) > 0)
    .map((row) => ({ symbol: row.code || row.name, placed: onPlans.get(row.blockId) ?? 0 }));
  const sheets = setSheets(document);
  // A site Sheet with no plan under it (a pole in a lot, Camden) is blank paper on purpose: nothing to point north on or measure.
  // A plan marked not to scale prints NTS and no bar scale on purpose, with a working scale or none (hub, Hazlet's scanned plans).
  // A plan marked "north not known" (`sheet north --unknown`: the sources give none) is not asked for an arrow it would have to make up.
  // A plan that shows its own north arrow (`sheet north --on-plan`) is not asked for a second.
  // An elevation or photo Sheet (Harrington Park's street photo) has no north to point or plan scale to bar.
  const plans = sheets.filter((sheet) => isFloorPlanSheet(sheet) && sheet.viewport.underlay && !sheet.elevation).flatMap((sheet) => {
    // The plan furniture Layer hidden or set not to print takes the arrow and the bar off the paper.
    const off = !printsLayer(sheet, document.layers, LAYER_PLAN_FURNITURE);
    const missing = [...((off || northDegOf(sheet) === null) && !sheet.north?.unknown && !sheet.north?.onPlan ? (["north arrow"] as const) : []), ...((off || planScaleOf(sheet) === null) && !sheet.notToScale ? (["bar scale"] as const) : [])];
    return missing.length ? [{ sheet: drawingNumber(sheet.id), missing }] : [];
  });
  const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const camerasWithoutCone = document.devices.flatMap((device) => {
    const sheet = device.placement.kind === "placed" ? byId.get(device.placement.sheetId) : undefined;
    if (!sheet || !sheet.viewport.underlay || sheet.elevation || aimOptics(document, device).kind !== "lens") return [];
    return deviceViewCone(document, sheet, device) ? [] : [device.name];
  });
  // A model with no lens figures (OneKey's XNP-C9253R) draws no cone until it is aimed: say which, so the fix is known.
  const noLens = [...new Set(document.devices.filter((device) => camerasWithoutCone.includes(device.name)).flatMap((device) => {
    const optics = aimOptics(document, device);
    return optics.kind === "lens" && optics.assumed ? [optics.product.replace(/ \(90° lens assumed\)$/, "")] : [];
  }))];
  const everyRun = cableRunsOf(document);
  const runs = everyRun.filter((run) => !run.byOthers && !run.part);
  const name = (run: (typeof runs)[number]): string => run.tag || `${run.device} ${run.code}`;
  // One cable tag on two Devices' cables: an IR illuminator's Typical kept a camera's rule and its cable printed C-01-01
  // beside camera C-1-01's (blind test 11 job 04, KAL-612 fixes 173 item 6). A Device's own legs may share its tag, and
  // so may the Devices on one line: a 70 V zone loops speaker to speaker on its amplifier channel's tag, one cable run
  // (paging-loop.ts; Bogen's design guide, "To Next Speaker"), as does a bus or coax chain (device-chain.ts). Blind test
  // set 1 job 04 and set 11 job 03: every zone loop failed the check (KAL-612 fixes 178 item 1).
  // Tags restart in each Building (tag-buildings.ts, KAL-632), and a cable tag is its Device's: DS-01-08 in two schools is
  // two runs, not one clash (blind test set 11 job 02 bug B3: 86 tags across four schools failed the check).
  const lines = lineSets(document);
  const deviceById = new Map(document.devices.map((device) => [device.id, device]));
  const byTag = new Map<string, Set<string>>();
  for (const run of everyRun) if (run.tag.trim()) byTag.set(run.tag.trim(), (byTag.get(run.tag.trim()) ?? new Set<string>()).add(run.deviceId));
  const sameTag = [...byTag].flatMap(([tag, ids]) => {
    if (ids.size < 2) return [];
    const devices = [...ids].flatMap((id) => deviceById.get(id) ?? []);
    return byBuilding(devices, document.sections)
      .filter((group) => !lines.some((line) => group.devices.every((device) => line.has(device.id))))
      .map((group) => `${tag}: ${[...new Set(group.devices.map((device) => device.name))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).join(", ")}${group.building ? ` (${group.building})` : ""}`);
  });
  return {
    notInLegend,
    counts: countChecks(document),
    plans,
    camerasWithoutCone,
    ...(noLens.length ? { conesNoLens: noLens } : {}),
    cables: { rows: runs.length, ...(everyRun.length > runs.length ? { notChecked: everyRun.length - runs.length } : {}), noLength: runs.filter((run) => run.feet === null && !run.tbd && run.pathway !== EXISTING_NOT_MEASURED && run.pathway !== TIE_IN_PATHWAY).map(name), ...(runs.some((run) => run.tbd) ? { tbd: runs.filter((run) => run.tbd).length } : {}), // A switch by others leaves To blank, and the row still names the closet the cable ends in (Englewood).
      noEnd: runs.filter((run) => !run.to.trim() && !run.closet.trim()).map(name), ...(sameTag.length ? { sameTag } : {}) },
  };
}

function latin1(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return out;
}

function contentOf(doc: PDFDocument, pageNode: PDFDict): string {
  const contents = pageNode.get(PDFName.of("Contents"));
  const resolved = contents instanceof PDFRef ? doc.context.lookup(contents) : contents;
  const parts = resolved instanceof PDFArray ? resolved.asArray().map((item) => (item instanceof PDFRef ? doc.context.lookup(item) : item)) : [resolved];
  return parts
    .map((stream) => {
      if (!(stream instanceof PDFRawStream)) return "";
      return latin1(stream.dict.get(PDFName.of("Filter")) !== undefined ? decodePDFRawStream(stream).decode() : stream.getContents());
    })
    .join("\n");
}

/** Each page's bookmark title, in page order; "" for a page with none. */
/** Each page's bookmark title, "B01 First Floor Plan", or blank when no bookmark points at it. */
export function bookmarkTitles(doc: PDFDocument): string[] {
  const pages = doc.getPages();
  const titles = pages.map(() => "");
  const root = doc.catalog.lookupMaybe(PDFName.of("Outlines"), PDFDict);
  let ref = root?.get(PDFName.of("First"));
  for (let guard = 0; ref instanceof PDFRef && guard < 10000; guard += 1) {
    const entry = doc.context.lookupMaybe(ref, PDFDict);
    if (!entry) break;
    const dest = entry.lookupMaybe(PDFName.of("Dest"), PDFArray);
    const target = dest?.get(0);
    const index = target instanceof PDFRef ? pages.findIndex((page) => page.ref === target) : -1;
    const title = entry.get(PDFName.of("Title"));
    if (index >= 0 && !titles[index]) titles[index] = title instanceof PDFString || title instanceof PDFHexString ? title.decodeText() : "?";
    ref = entry.get(PDFName.of("Next"));
  }
  return titles;
}

/** The scale and shift the paper step put on the page (print-paper.ts): none on the layout's own Arch D. */
function paperStep(operators: string): { scale: number; tx: number } {
  const match = /^\s*q\s+([\d.]+)\s+0\s+0\s+[\d.]+\s+(-?[\d.]+)\s+-?[\d.]+\s+cm/.exec(operators);
  return match ? { scale: Number(match[1]), tx: Number(match[2]) } : { scale: 1, tx: 0 };
}

export async function checkIssuedSet(bytes: Uint8Array, document?: PlotDocument): Promise<SetCheck> {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  const pages = doc.getPages();
  const titles = bookmarkTitles(doc);
  const half = halfSizeTransform().scale;
  const smallText: SmallText[] = [];
  const pressedText: { page: string; text: string; stretch: number }[] = [];
  const templateWords: { page: string; text: string }[] = [];
  const words: PageWords[] = [];
  pages.forEach((page, index) => {
    const operators = contentOf(doc, page.node);
    const step = paperStep(operators);
    // Left of the title block strip is the drawing field; the strip's notice and address are as small on SE-011.
    const fieldRight = (ARCH_D_WIDTH_IN - STRIP_RIGHT_IN - STRIP_HEIGHT_IN) * PT_PER_IN * step.scale + step.tx;
    const name = titles[index] || `page ${index + 1}`;
    const runs = pageTexts(operators);
    words.push(pageWords(runs.map((run) => run.text)));
    for (const run of runs) {
      if (TEMPLATE_WORDS.test(run.text)) templateWords.push({ page: name, text: run.text.trim() });
      if (run.x >= fieldRight) continue;
      if (run.stretch < PRESS_FLOOR - 0.005) pressedText.push({ page: name, text: run.text.trim(), stretch: Number(run.stretch.toFixed(2)) });
      const pt = (run.sizePt / step.scale) * half;
      if (pt < MIN_TEXT_PT - 0.01) smallText.push({ page: name, pageIndex: index, text: run.text.trim(), pt: Number(pt.toFixed(2)) });
    }
  });
  smallText.sort((a, b) => a.pt - b.pt);
  pressedText.sort((a, b) => a.stretch - b.stretch);
  const titleLines: { field: string; values: string[] }[] = [];
  if (document) {
    for (const field of [...SET_WIDE_TITLE_FIELDS, "projectName"] as const) {
      for (const sheets of titleLinePools(allSheets(document), field)) {
        const values = [...new Set(sheets.map((sheet) => sheet.titleBlock[field].trim()))];
        if (values.length > 1) titleLines.push({ field, values });
      }
    }
  }
  return {
    pages: pages.length,
    links: readSheetLinks(doc).reduce((sum, list) => sum + list.length, 0),
    pagesWithoutBookmark: titles.flatMap((title, index) => (title ? [] : [index + 1])),
    smallText,
    pressedText,
    templateWords,
    titleLines,
    ...(document ? jobChecks(document) : { notInLegend: [], counts: { onPlans: 0, counted: 0, countedNotOnPlan: [], onPlanNotCounted: [] }, plans: [], camerasWithoutCone: [], cables: { rows: 0, noLength: [], noEnd: [] } }),
    tags: document ? tagChecks(document, words, titles) : { devices: 0, notOnPlan: [], onNoOtherPage: [] },
  };
}
