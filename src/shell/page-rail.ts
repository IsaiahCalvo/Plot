import { frontOf } from "../document/front-matter.ts";
import type { PlotDocument } from "../document/model.ts";
import { sameButNotesPlaces } from "../document/notes-place.ts";
import type { Sheet } from "../document/sheet.ts";
import { scaleHint, titleBlockScaleLabel } from "../document/sheet.ts";
import { sheetFloorLabel } from "../document/floor-label.ts";
import { isGeneratedPage } from "../document/page-sources.ts";
import { deskFocus, saveState } from "./contracts.ts";
import { icon } from "./icons.ts";
import { ppKit } from "./selection-panel.ts";
import { pageCardParts } from "./page-card.ts";
import { frontRailParts } from "./front-panel.ts";
import { underlayMoreHtml, underlayNeedsLook, underlayRowsHtml } from "./underlay-panel.ts";
import { titleBlockPanelHtml } from "./title-block-panel.ts";
import { floorAreasRailHtml } from "./floor-areas-rail.ts";
import { floorAreasOf } from "../document/floor-areas.ts";
import { moreHtml } from "./rail-more.ts";
import { allSheets, drawingNumber, setSheets } from "../document/sheet.ts";
import { deviceMarksOf } from "../document/new-device-clouds.ts";
import { setMark } from "../document/set-mark.ts";
import { panelJob } from "../document/panel-layout/index.ts";
import { landAllPlans } from "../document/land-all.ts";
import { closetNameIn } from "../document/closets.ts";
import { panelNeeds } from "../document/panel-layout/place-panels.ts";
import { noLengths } from "../document/issue-checks.ts";
import { deviceTypical } from "../document/view-cone-resolve.ts";
import { isPanelDevice } from "../document/panel-layout/doors.ts";
import { isWork } from "../document/device-status.ts";
import { closetSpotsOf } from "../document/links/types.ts";
import { blockLabel } from "../sheet/stencil.ts";
import type { Block } from "../document/model.ts";
import { NEXT_STEP_TARGET, nextStep, type NextStepHost } from "../document/next-step.ts";
import { deviceField } from "../document/device.ts";
import { pagingPlaces, placesSomething } from "../document/systems/place-amps.ts";
import { clockDevices, isWireless } from "../document/systems/clock-roles.ts";
import { joinsOwnersClocks } from "../document/systems/clock-check.ts";
import { isButton, isHead, isStrobe, lensDevices } from "../document/systems/lens-roles.ts";
import { isAmplifier, isIpSpeaker, isPagingSpeaker, isCommandSpeaker, isStationSpeaker } from "../document/systems/paging-zones.ts";
import { holdLate } from "./hold-late.ts";

/**
 * The rail with nothing picked (right-rail redesign, 2026-10-07; Plot audit,
 * Dec 7): this page, and only this page, in three groups. Page: name, floor,
 * building, wing, scale. Underlay: Display and Opacity. Prints: In the set and
 * Not to scale. The job's settings went to the Project window and the Tool
 * sets to the dock. Rare things go behind More. Title block mode
 * replaces the whole rail with the title block's fields.
 */

function scaleRow(document: PlotDocument, sheet: Sheet): string {
  const { row, stat, canEdit } = ppKit;
  const calibrate = sheet.viewport.underlay
    ? `<button type="button" class="pp-join" data-forward="[data-calibrate-start]" title="Calibrate the Drawing Scale off two points" aria-label="Calibrate Drawing Scale" ${canEdit() ? "" : "disabled"}>${icon("pageScale", 16)}</button>`
    : "";
  // With nothing to calibrate, Scale reads as plain words, not a half-box field (UI audit 3).
  // `data-scale-live`: a wheel zoom in Viewport mode writes the scale it will print at here as it
  // goes (status-strip.ts), as the bottom bar does; the panel said the old scale (real-user audit, Nov 17).
  const words = stat(titleBlockScaleLabel(sheet, document.printPaper === "ansiB" ? "half" : "arch-d") || "—", scaleHint(sheet), "data-scale-live");
  return row("Scale", calibrate ? `<div class="pp-joined">${words}${calibrate}</div>` : words);
}

function forRecordRow(sheet: Sheet): string {
  const on = sheet.titleBlock.forRecord;
  const off = ppKit.canEdit() ? "" : "disabled";
  const item = (value: boolean, label: string): string =>
    `<button type="button" class="seg-item" data-for-record-set="${value ? "on" : "off"}" aria-pressed="${on === value}" ${off}>${label}</button>`;
  return ppKit.row("For Record", `<div class="seg pp-seg" role="group" aria-label="For Record stamp">${item(false, "Off")}${item(true, "On")}</div>`);
}

/**
 * A plan's building, beside its floor (two building walk, 2026-11-09: the only field for it was a line in the
 * Closets pane, where nobody adding a second building's plan looks). Empty is the main building. The list offers
 * the buildings the job's plans and closets already name.
 */
function buildingRow(document: PlotDocument, sheet: Sheet): string {
  if (sheet.kind !== "plan") return "";
  const { row, input, esc } = ppKit;
  const names = [...new Set([...allSheets(document).map((item) => item.building ?? ""), ...(document.closets ?? []).map((closet) => closet.building ?? "")].map((name) => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const list = `<datalist id="pp-building-names">${names.map((name) => `<option value="${esc(name)}"></option>`).join("")}</datalist>`;
  return row("Building", `${input({ edit: "sheet-building", value: sheet.building ?? "", label: "Building this plan is in", placeholder: "Main", data: `data-sheet-id="${esc(sheet.id)}" list="pp-building-names"` })}${list}`);
}

/** A plan's wing, beside its building (#560): keeps Wing imported from Walkthru visible and editable on Your Page. */
function wingRow(document: PlotDocument, sheet: Sheet): string {
  if (sheet.kind !== "plan") return "";
  const { row, input, esc } = ppKit;
  const names = [...new Set(allSheets(document).map((item) => (item.wing ?? "").trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const list = names.length ? `<datalist id="pp-wing-names">${names.map((name) => `<option value="${esc(name)}"></option>`).join("")}</datalist>` : "";
  return row("Wing", `${input({ edit: "sheet-wing", value: sheet.wing ?? "", label: "Wing this plan is in", placeholder: "Optional", data: `data-sheet-id="${esc(sheet.id)}"${list ? ' list="pp-wing-names"' : ""}` })}${list}`);
}

/** The Sheet's own rows: name, floor (a plan he draws), scale. */
function sheetRows(document: PlotDocument, sheet: Sheet): string {
  const { row, input, esc } = ppKit;
  const who = `data-sheet-id="${esc(sheet.id)}"`;
  const name = row("Name", input({ edit: "sheet-name", value: sheet.titleBlock.drawingTitle || sheet.name, label: "Page name", data: who }));
  const floor = isGeneratedPage(document, sheet) ? "" : row("Floor", input({ edit: "sheet-floor", kind: "floor", value: sheetFloorLabel(sheet), label: "Floor", data: who }));
  const scale = sheet.kind === "plan" || sheet.viewport.underlay ? scaleRow(document, sheet) : "";
  return `${name}${floor}${buildingRow(document, sheet)}${wingRow(document, sheet)}${scale}`;
}

/** Duplicate stays a door on the phone, where there are no Sheet tabs to right-click. */
function duplicateHtml(document: PlotDocument, sheet: Sheet): string {
  if (isGeneratedPage(document, sheet)) return "";
  return `<div class="pp-actions"><button type="button" class="pp-btn" data-forward="[data-duplicate-sheet]" title="Copy this Page onto a new floor" ${ppKit.canEdit() ? "" : "disabled"}>${icon("duplicate", 14)}Duplicate Page…</button></div>`;
}

/**
 * Title block mode replaces the rail: the title block's fields, then its
 * Revisions, which move into More when the screen is short (rail-fit.ts).
 */
function titleBlockRail(document: PlotDocument, sheet: Sheet): string {
  const html = titleBlockPanelHtml(sheet, document.issues ?? [], frontOf(document).jobNumber);
  const first = html.indexOf(`<div class="pp-sect `);
  const second = html.indexOf(`<div class="pp-sect `, first + 1);
  return second < 0 ? html : html.slice(0, second) + ppKit.spill(html.slice(second), 1);
}

/**
 * Placed Devices of one Block on one Sheet that have no Typical, their own or their Block's, and none ruled out
 * (TBD and Blank are choices). This Sheet's group first, the largest of them.
 */
function kindWordOf(document: PlotDocument, block: Block): string {
  const label = blockLabel(document, block);
  const words = label.replace(/ \([^)]*\)$/, "");
  return words === label ? `${words} Block` : words.toLowerCase();
}

const noTypicalCache = new WeakMap<PlotDocument, Map<string, { sheetId: string; deviceIds: string[]; kindWord: string }>>();

export function devicesWithNoTypical(document: PlotDocument, sheetId: string): { sheetId: string; deviceIds: string[]; kindWord: string } | null {
  let groups = noTypicalCache.get(document);
  if (!groups) {
    groups = new Map();
    for (const device of document.devices) {
      if (device.placement.kind !== "placed" || device.typical !== null) continue;
      const block = document.stencil.blocks.find((item) => item.id === device.blockId);
      // Doors only: a door with no Typical has no reader, lock, cable or detail. The rebuilt jobs issue with a
      // door contact or a desk station that takes none, and the card must not hold them at this step.
      if (!block || block.figure !== "door" || deviceTypical(document, device)) continue;
      const key = `${device.placement.sheetId}|${block.id}`;
      const group = groups.get(key) ?? { sheetId: device.placement.sheetId, deviceIds: [], kindWord: kindWordOf(document, block) };
      group.deviceIds.push(device.id);
      groups.set(key, group);
    }
    noTypicalCache.set(document, groups);
  }
  const all = [...groups.values()].sort((a, b) => Number(b.sheetId === sheetId) - Number(a.sheetId === sheetId) || b.deviceIds.length - a.deviceIds.length);
  return all[0] ?? null;
}

/** What one press can set up for the speakers, in the card's words; else the speakers whose tap Plot needs first. */
function pagingToPlace(document: PlotDocument, sheetId: string): Pick<NextStepHost, "pagingToPlace" | "speakersWithNoTap"> {
  const places = pagingPlaces(document);
  if (placesSomething(places)) {
    const gear = [...(places.head ? [places.head.closet] : []), ...places.amps.map((amp) => amp.closet)];
    const closets = [...new Set(gear.map((closet) => closetNameIn(closet, document.closets ?? [])))];
    return { pagingToPlace: { speakers: places.zones.reduce((sum, zone) => sum + zone.deviceIds.length, 0), zones: places.zones.length, amps: places.amps.length, head: !!places.head, feeds: places.feeds.length, closets } };
  }
  const bySheet = new Map<string, string[]>();
  for (const device of places.noTap) if (device.placement.kind === "placed") bySheet.set(device.placement.sheetId, [...(bySheet.get(device.placement.sheetId) ?? []), device.id]);
  const first = [...bySheet].sort((a, b) => Number(b[0] === sheetId) - Number(a[0] === sheetId) || b[1].length - a[1].length)[0];
  return first ? { speakersWithNoTap: { sheetId: first[0], deviceIds: first[1] } } : {};
}

const pagingStepCache = new WeakMap<PlotDocument, { noZone: Map<string, string[]>; noAmp: number; noMaster: number; noHead: number; headBlock: string }>();

/**
 * The paging steps the card names, by the paging check's own rules (systems/paging-check.ts): speakers with no
 * Zone, by Sheet, line speakers on a job with no amplifier, and clocks on a job with no master clock. Read once a document.
 */
export function pagingSteps(document: PlotDocument, sheetId: string): { speakersWithNoZone?: { sheetId: string; deviceIds: string[] }; speakersWithNoAmp?: number; clocksWithNoMaster?: number; lensWithNoHead?: number; lensHeadBlock?: string } {
  let made = pagingStepCache.get(document);
  if (!made) {
    made = { noZone: new Map(), noAmp: 0, noMaster: 0, noHead: 0, headBlock: "block-lens-ip" };
    // The LENS check's rule (systems/lens-check.ts): strobes and buttons land on a head end.
    const lens = lensDevices(document);
    if (!lens.some((item) => isHead(item.role))) made.noHead = lens.filter((item) => isWork(item.device) && (isStrobe(item.role) || isButton(item.role))).length;
    // Hard-wired buttons land on the LENS-2 controller; a job of PoE buttons and strobes takes the LENS IP head end (lens-design.md).
    if (lens.some((item) => item.role === "ldbWired")) made.headBlock = "block-lens-2";
    // The clock check's rule (systems/clock-check.ts): wireless and wired clocks take their time from a master.
    const clocks = clockDevices(document);
    if (!clocks.some((clock) => clock.role === "mc") && !joinsOwnersClocks(document as never)) made.noMaster = clocks.filter((clock) => isWireless(clock.role) || clock.role === "cl").length;
    const speakers = document.devices.filter((device) => isWork(device) && isPagingSpeaker(document, device) && !isStationSpeaker(document, device) && !isCommandSpeaker(document, device));
    for (const device of speakers) {
      if (deviceField(device, "zone").trim() || device.placement.kind !== "placed") continue;
      made.noZone.set(device.placement.sheetId, [...(made.noZone.get(device.placement.sheetId) ?? []), device.id]);
    }
    if (speakers.length > 0 && !document.devices.some((device) => isAmplifier(document, device))) {
      made.noAmp = speakers.filter((device) => !isIpSpeaker(document, device)).length;
    }
    pagingStepCache.set(document, made);
  }
  const first = [...made.noZone.entries()].sort((a, b) => Number(b[0] === sheetId) - Number(a[0] === sheetId) || b[1].length - a[1].length)[0];
  return { ...(first ? { speakersWithNoZone: { sheetId: first[0], deviceIds: first[1] } } : {}), ...(made.noAmp > 0 ? { speakersWithNoAmp: made.noAmp } : {}), ...(made.noMaster > 0 ? { clocksWithNoMaster: made.noMaster } : {}), ...(made.noHead > 0 ? { lensWithNoHead: made.noHead, lensHeadBlock: made.headBlock } : {}) };
}

type ClosetSteps = { closetOffPlan?: string; closetOffPlanId?: string; closetOffSheet?: { closet: string; closetId: string; sheetId: string; number: string }; cablesToLand?: number; landOn?: string };

/** The closet steps of the Next card, worked out once per job object: the rail paints often and Land all's plan reads every cable. */
const closetStepCache = new WeakMap<PlotDocument, ClosetSteps>();

/**
 * While a quick edit's pages are owed (main.ts `pagesLate`), the closet steps are owed with them. They read
 * every cable's length and Land all's plan: 42 ms of the paint after each Device move on a 537 Device job,
 * for a card that almost never changes on a move. The paint shows the last answer, and the save that lays the
 * pages out asks again (`closetStepsOwed`), when the cable rows it needs are worked out anyway.
 */
let stepsLate: () => boolean = () => false;
let lastSteps: ClosetSteps | null = null;
let shownStale = false;
let lastFor: PlotDocument | null = null;

/** What changes when he only looks: nothing the closet steps read. */
const LOOK_KEYS: ReadonlySet<string> = new Set(["selection", "lastOpenSheetId", "scheduleView", "viewportViews"]);

/** The same Devices, but for where the desk set their tags (`tagKept`): written on each Device at the first look at its Page. */
function sameButTagSpots(a: PlotDocument["devices"], b: PlotDocument["devices"]): boolean {
  if (a === b) return true;
  return a.length === b.length && a.every((was, at) => {
    const now = b[at]!;
    if (was === now) return true;
    const one = was as unknown as Record<string, unknown>;
    const two = now as unknown as Record<string, unknown>;
    return [...new Set([...Object.keys(one), ...Object.keys(two)])].every((name) => name === "tagKept" || one[name] === two[name]);
  });
}

/** Every field of the job is the same object but the ones that only say what is picked or open. */
function sameJobBut(a: PlotDocument, b: PlotDocument): boolean {
  const one = a as unknown as Record<string, unknown>;
  const two = b as unknown as Record<string, unknown>;
  for (const key of new Set([...Object.keys(one), ...Object.keys(two)])) if (!LOOK_KEYS.has(key) && key !== "project" && key !== "sections" && key !== "devices" && one[key] !== two[key]) return false;
  if (!sameButNotesPlaces(a.sections, b.sections) || !sameButTagSpots(a.devices, b.devices)) return false;
  // The save stamps the Project's time; nothing else of it may differ.
  const was = a.project as unknown as Record<string, unknown>;
  const now = b.project as unknown as Record<string, unknown>;
  return was === now || [...new Set([...Object.keys(was), ...Object.keys(now)])].every((key) => key === "updatedAt" || was[key] === now[key]);
}

export function setClosetStepsLate(late: () => boolean): void {
  stepsLate = late;
}

/** After the late pages settle: true when the card on screen showed an older answer that has since changed. */
export function closetStepsOwed(document: PlotDocument): boolean {
  if (!shownStale) return false;
  shownStale = false;
  const shown = JSON.stringify(lastSteps);
  return JSON.stringify(closetSteps(document, allSheets(document))) !== shown;
}

/** What the Next card says of the access panels. */
type PanelSteps = {
  full: readonly { tag: string; lost: number }[];
  panelsToPlace?: { doors: number; closets: string[]; full: string[] };
  doorsWithNoPanel: number;
};
/**
 * The panel steps wait with the closet steps while a quick edit's pages are owed: they lay every access panel out,
 * a third of the wait after each drop. A Device put on the plan or taken off is asked at once: it can be the panel.
 */
function panelSteps(document: PlotDocument): PanelSteps {
  // The builds are the ones the H Sheets already draw from (cached); the slow circuit checks are not read here.
  const full = panelJob(document).builds.map((build) => ({ tag: build.panel.tag, lost: build.landings.filter((landing) => !landing.board).length })).filter((item) => item.lost > 0);
  const needs = (document.closets ?? []).length > 0 && document.stencil.blocks.some((block) => block.figure === "acp") ? panelNeeds(document) : [];
  return {
    full,
    ...(needs.length > 0 ? { panelsToPlace: { doors: needs.reduce((sum, need) => sum + need.doors.length, 0), closets: needs.map((need) => closetNameIn(need.closet, document.closets ?? [])), full: [...new Set(needs.flatMap((need) => (need.full ? [need.full.tag] : [])))] } } : {}),
    doorsWithNoPanel: document.devices.some((device) => isPanelDevice(document.stencil, device)) ? 0 : panelJob(document).doors.filter((door) => door.members.some((member) => isWork(member))).length,
  };
}

export function closetSteps(document: PlotDocument, sheets: readonly Sheet[]): ClosetSteps {
  const hit = closetStepCache.get(document);
  if (hit) return hit;
  // A pick, a Sheet opened, a schedule's view: a new job object with the same job in it. The answer holds
  // (it was 36 ms of every click on a Device on a 537 Device job).
  if (lastSteps && lastFor && sameJobBut(lastFor, document)) {
    closetStepCache.set(document, lastSteps);
    lastFor = document;
    return lastSteps;
  }
  if (lastSteps && stepsLate()) {
    shownStale = true;
    return lastSteps;
  }
  const closets = document.closets ?? [];
  // A job with a home run drawn measures from it; only a job with neither is asked for the tag.
  const drawn = sheets.some((sheet) => (sheet.pathways ?? []).length > 0);
  const off = drawn || document.devices.length === 0 ? undefined : closets.find((closet) => closetSpotsOf(closet).length === 0 && !closet.verify);
  // A plan whose cables print no length because it shows no home run and no closet tag (two building walk,
  // 2026-11-09: four Annex cameras ran to the main building's MDF, and only Issue said so).
  const lost = off || !document.stencil ? undefined : noLengths(document as never, sheets).flatMap((warning) => {
    if (warning.kind !== "noLength" || warning.noScale || warning.otherFloor || warning.noSpot || warning.asked || warning.closets.length !== 1) return [];
    const name = warning.closets[0]!.replace(/ \(.*\)$/, "");
    const closet = closets.find((item) => item.name === name);
    return closet ? [{ closet: closet.name, closetId: closet.id, sheetId: warning.sheetId, number: warning.number }] : [];
  })[0];
  const plans = off ? [] : landAllPlans(document);
  const made = {
    ...(off ? { closetOffPlan: off.name, closetOffPlanId: off.id } : {}),
    ...(lost ? { closetOffSheet: lost } : {}),
    ...(plans.length > 0 ? { cablesToLand: plans.reduce((sum, plan) => sum + plan.count, 0), ...(plans.length === 1 ? { landOn: plans[0]!.switchName } : {}) } : {}),
  };
  closetStepCache.set(document, made);
  lastSteps = made;
  lastFor = document;
  return made;
}

const setMarkCache = new WeakMap<PlotDocument, string>();

/** The last issue and whether the set differs from what it kept: anything that prints (set-mark.ts), or on an older issue the Devices and the Sheets in the set. */
function lastIssueOf(document: PlotDocument): { lastIssue?: { number: string; changed?: boolean } } {
  const last = document.issues?.at(-1);
  if (!last) return {};
  if (last.setMark) {
    let now = setMarkCache.get(document);
    if (!now) setMarkCache.set(document, (now = setMark(document)));
    return { lastIssue: { number: last.number, changed: now !== last.setMark } };
  }
  if (!last.deviceMarks) return { lastIssue: { number: last.number } };
  const now = deviceMarksOf(document.devices);
  const ids = Object.keys(now);
  const devices = ids.length !== Object.keys(last.deviceMarks).length || ids.some((id) => now[id] !== last.deviceMarks![id]);
  const went = last.sheetIds ?? [];
  const set = setSheets(document).map((sheet) => sheet.id);
  const pages = went.length > 0 && (went.length !== set.length || set.some((id) => !went.includes(id)));
  return { lastIssue: { number: last.number, changed: devices || pages } };
}

/**
 * The job's one next step, on top of the rail while nothing is picked. It
 * presses the control that does the step; on another Sheet it names the Sheet.
 */
export function nextStepHtml(document: PlotDocument, sheet: Sheet): string {
  // A job that takes no change has no next step here.
  if (saveState.get() === "readonly") return "";
  const sheets = allSheets(document);
  const hasAddress = sheets.some((item) => Boolean(item.titleBlock.address?.trim() || item.titleBlock.site?.trim()));
  const { full, panelsToPlace, doorsWithNoPanel } = holdLate("panel steps", document, [document.devices.length], panelSteps);
  const doorsWithNoPort = full.reduce((sum, item) => sum + item.lost, 0);
  const noTypical = devicesWithNoTypical(document, sheet.id);
  // A Sheet that already holds drawing (a Duplicate or a Detach of a page Plot drew) is not a floor waiting for its plan.
  const barePlanHere = sheet.kind === "plan" && !sheet.viewport.underlay && sheet.shapes.length === 0 && !document.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  const paging = pagingSteps(document, sheet.id);
  const power = pagingToPlace(document, sheet.id);
  const step = nextStep({ ...power, sheets, ...(barePlanHere ? { barePlanHere: sheet.id } : {}), openSheetId: sheet.id, deviceCount: document.devices.length, closetCount: (document.closets ?? []).length, hasAddress, ...lastIssueOf(document), doorsWithNoPort, doorsWithNoPanel, ...(panelsToPlace ? { panelsToPlace } : {}), ...(noTypical ? { noTypical } : {}), ...(full.length === 1 ? { fullPanel: full[0]!.tag } : {}), ...closetSteps(document, sheets), ...paging });
  // Issue is the header's own blue button, and it names the revision that goes out next: a card saying
  // "Revision 0 is out" or "Issue the set" repeated it (Plot audit, Dec 7).
  if (!step || step.kind === "issue") return "";
  const where = step.sheetId && step.sheetId !== sheet.id ? sheets.find((item) => item.id === step.sheetId) : null;
  const on = where ? ` on ${ppKit.esc(drawingNumber(where.id))}` : "";
  const off = ppKit.canEdit() && !where ? "" : "disabled";
  if (step.kind === "typical" && noTypical) {
    return `<div class="pp-next" data-next-step="typical"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-next-pick="${ppKit.esc(noTypical.deviceIds.join(","))}" data-sheet-id="${ppKit.esc(noTypical.sheetId)}" ${ppKit.canEdit() ? "" : "disabled"}>${ppKit.esc(step.label)}${on}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  if (step.kind === "panel" && panelsToPlace) {
    return `<div class="pp-next" data-next-step="panel"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-next-place-panels ${ppKit.canEdit() ? "" : "disabled"}>${ppKit.esc(step.label)}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  if (power.pagingToPlace && (step.kind === "zone" || step.kind === "amp")) {
    return `<div class="pp-next" data-next-step="${step.kind}"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-next-place-amps ${ppKit.canEdit() ? "" : "disabled"}>${ppKit.esc(step.label)}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  if (step.kind === "zone" && power.speakersWithNoTap) {
    const group = power.speakersWithNoTap;
    return `<div class="pp-next" data-next-step="zone"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-next-row="tap" data-next-pick="${ppKit.esc(group.deviceIds.join(","))}" data-sheet-id="${ppKit.esc(group.sheetId)}" ${ppKit.canEdit() ? "" : "disabled"}>${ppKit.esc(step.label)}${on}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  if (step.kind === "zone" && paging.speakersWithNoZone) {
    const group = paging.speakersWithNoZone;
    return `<div class="pp-next" data-next-step="zone"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-next-row="zone" data-next-pick="${ppKit.esc(group.deviceIds.join(","))}" data-sheet-id="${ppKit.esc(group.sheetId)}" ${ppKit.canEdit() ? "" : "disabled"}>${ppKit.esc(step.label)}${on}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  const lost = step.kind === "spot" ? closetSteps(document, sheets).closetOffSheet : undefined;
  if (lost) {
    // It names its Sheet in its own words, and presses that closet's own button.
    return `<div class="pp-next" data-next-step="spot"><span class="pp-next-word">Next</span><button type="button" class="pp-next-btn" data-forward='[data-left-panel="closets"][aria-pressed="false"], [data-cl-spot="${ppKit.esc(lost.closetId)}"]' ${ppKit.canEdit() && lost.sheetId === sheet.id ? "" : "disabled"}>${ppKit.esc(step.label)}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
  }
  // The panel step picks up the Access panel Block itself, so the next click on the plan drops it: it used to
  // open the Stencil and leave him to find the tile (hard walk, 2026-11-10).
  // The closet the card names, not the first one in the panel: "Show IDF 9 on the plan" armed the MDF (hard walk, 2026-11-10).
  const offPlan = step.kind === "spot" ? closetSteps(document, sheets).closetOffPlanId : undefined;
  const panelBlock = step.kind === "panel" ? document.stencil.blocks.find((block) => block.figure === "acp") : step.kind === "amp" ? document.stencil.blocks.find((block) => block.id === "block-amp") : step.kind === "master" ? document.stencil.blocks.find((block) => block.id === "block-mc") : step.kind === "lens" ? document.stencil.blocks.find((block) => block.id === paging.lensHeadBlock) : undefined;
  const forward = panelBlock ? `.tile[data-block-id="${ppKit.esc(panelBlock.id)}"][aria-pressed="false"]` : offPlan ? `[data-left-panel="closets"][aria-pressed="false"], [data-cl-spot="${ppKit.esc(offPlan)}"]` : NEXT_STEP_TARGET[step.kind];
  // On another Page the card's step is a way there: "Place Blocks on B01" from the Cover opens B01 (KAL-798).
  const press = where ? `data-next-go="${ppKit.esc(where.id)}"` : step.kind === "address" ? `data-next-title-field="address" data-sheet-id="${ppKit.esc(sheet.id)}"` : `data-forward='${forward}'`;
  const pressOff = where ? "" : off;
  return `<div class="pp-next" data-next-step="${step.kind}"><span class="pp-next-word">${ppKit.esc(step.word ?? "Next")}</span><button type="button" class="pp-next-btn" ${press} ${pressOff}>${ppKit.esc(step.label)}${on}</button><p class="pp-next-why">${ppKit.esc(step.why)}</p></div>`;
}

export function pageRailHtml(document: PlotDocument, sheet: Sheet): string {
  if (deskFocus.get() === "titleBlock") return titleBlockRail(document, sheet);
  const card = pageCardParts(document, sheet);
  const front = frontRailParts(document, sheet);
  const underlay = sheet.viewport.underlay;
  const underlayRows = underlay ? underlayRowsHtml(sheet) : sheet.kind === "plan" ? ppKit.row("Floor plan", ppKit.stat("None", "Place floor plan puts a PDF, a DXF or a picture here")) : "";
  const pageBody = `<div class="pp-body">${sheetRows(document, sheet)}`;
  if (card.generated) {
    // A page Plot draws: its card, with the name first.
    const moreBody = `${card.more}${front.more}${ppKit.section("page-more", "This Page", forRecordRow(sheet) + duplicateHtml(document, sheet))}${underlayMoreHtml(sheet)}`;
    const names = [underlay ? "Floor plan, Trace" : "", "For Record", "How it is made"].filter(Boolean);
    return `${nextStepHtml(document, sheet)}${card.main.replace(`<div class="pp-body">`, pageBody)}${front.main}${moreHtml("page", "More about this Page", names, moreBody, underlayNeedsLook(sheet))}${front.windows}`;
  }
  // A page he draws (Plot audit, Dec 7): three short groups, Page, Underlay and Prints, and the rare
  // things behind More: the Block count, floor areas (unless the Page has some), For Record, Duplicate.
  const page = card.main.replace(`<div class="pp-body">`, pageBody);
  const under = underlayRows ? ppKit.section("page-underlay", "Underlay", underlayRows) : "";
  const areas = floorAreasRailHtml(document, sheet);
  const hasAreas = sheet.kind === "plan" && floorAreasOf(sheet).length > 0;
  const moreBody = `${card.more}${hasAreas ? "" : areas}${front.more}${ppKit.section("page-more", "This Page", forRecordRow(sheet) + duplicateHtml(document, sheet))}${underlayMoreHtml(sheet)}`;
  const names = [underlay ? "Floor plan, Trace" : "", areas && !hasAreas ? "Floors" : "", "For Record", "Duplicate"].filter(Boolean);
  return `${nextStepHtml(document, sheet)}${page}${under}${card.prints}${hasAreas ? areas : ""}${front.main}${moreHtml("page", "More about this Page", names, moreBody, underlayNeedsLook(sheet))}${front.windows}`;
}
