import { ALLOWANCE_LABELS, allowanceWords, DEFAULT_CLOSET_SLACK_FT, DEFAULT_FLOOR_TO_FLOOR_FT, type CableAllowanceKey } from "../document/cable-allowances.ts";
import type { PlotDocument } from "../document/model.ts";
import { doorPortList } from "../sheet/panel-fields.ts";
import { planScaleOf } from "../document/plan-furniture.ts";
import { LICENSE_YEARS, licenseTermsOf, licenseYearsOf, type LicenseSystem } from "../document/set-schedules/license-years.ts";
import { isAuthoredSheetKind, isInSet, type Sheet } from "../document/sheet.ts";
import { closetLabelIn, closetPlanOf, riserStatusesOf, RISER_SYSTEM_LABELS, RISER_SYSTEMS, type RiserSystem } from "../document/closets.ts";
import { pageSources, panelPageOf, type PageGo, type PageLink } from "../document/page-sources.ts";
import { BOARD_SHARE, boardRideOf } from "../document/panel-sheets.ts";
import { WALL_SHARE, wallRide, wallRideOffered } from "../document/wall-fields/sheets.ts";
import { isScheduleAlone } from "../document/schedule-placement.ts";
import { overridesOnSheet } from "../document/overrides-list.ts";
import { panelAction, ppKit } from "./selection-panel.ts";
import { icon } from "./icons.ts";
import { DEVICE_STATUSES, statusOf, STATUS_WORDS, type DeviceStatus } from "../document/device-status.ts";
import { riserSystemsOnJob } from "../document/riser/riser-model.ts";
import { installLockCard, lockCardHtml } from "./page-lock-card.ts";
import { createSlot, type Slot } from "./store.ts";
import { plotBusy, printDraftNow } from "./print-draft-slot.ts";
import { CABLE_ROUNDINGS, CABLE_ROUNDING_WORDS, roundingOf } from "../document/pathways.ts";
import { isDeviceHidden, isLayerHidden, LAYER_COVERAGE, LAYER_DORI, LAYER_CAMERA_COUNTS, LAYER_PLAN_LEGEND, LAYER_VIEW_CONES } from "../document/layers.ts";
import { deviceCoverage } from "../document/range-resolve.ts";

/**
 * The right panel's "Made by Plot" card (ux-architecture, slice 2): on every
 * Sheet Plot draws, what it is made from (each a link to where you change
 * it), the page's own settings, and what a double-click on it does. A Sheet
 * he draws himself gets a short "Your Sheet" card instead. Its links and the
 * desk's double-click both open through src/sheet/page-go.ts.
 */

// Read at call time: selection-panel.ts imports this file, so its kit is not ready at load.
const esc = (value: string): string => ppKit.esc(value);
const canEdit = (): boolean => ppKit.canEdit();

/** A Go as a data attribute: plain JSON, escaped for the attribute. */
export function goAttr(go: PageGo): string {
  return `data-page-go="${esc(JSON.stringify(go))}"`;
}

function linkRow(link: PageLink): string {
  const value = link.go
    ? `<button type="button" class="pp-static pc-link" ${goAttr(link.go)} title="${esc(link.words)}"><span class="pc-words">${esc(link.words)}</span>${icon("chev", 12)}</button>`
    : ppKit.stat(link.words, link.words);
  return ppKit.row(link.label, value);
}

/** The riser's own choices: the main closet, the systems it shows, its dragged labels. */
function riserSettings(document: PlotDocument): string {
  const plan = closetPlanOf(document);
  const off = canEdit() ? "" : "disabled";
  const main = plan.closets.length > 1
    ? ppKit.row("Main closet", ppKit.selectBox(`data-pc-main ${off}`, plan.closets.map((closet) => ({ value: closet.id, label: closetLabelIn(closet, plan.closets), on: closet.id === plan.mainId })), "Main closet. Backbone cables run here."))
    : "";
  const hidden = new Set<RiserSystem>(plan.hiddenSystems);
  // Only the systems this job has on its riser, and any he hid, so each box changes the page.
  const onJob = new Set(riserSystemsOnJob(document));
  const boxes = RISER_SYSTEMS.filter((system) => onJob.has(system) || hidden.has(system)).map((system) => `<label class="p-check pc-check"><input type="checkbox" data-pc-system="${system}" ${hidden.has(system) ? "" : "checked"} ${off} /><span>${esc(RISER_SYSTEM_LABELS[system])}</span></label>`).join("");
  const labels = `<p class="pp-note">Drag a label on the riser to move it. Plot keeps it there.</p>`;
  return `${main}<p class="pp-note">The riser shows these systems:</p><div class="pc-checks" role="group" aria-label="Systems the riser shows">${boxes}</div>${statusBoxes(document, off)}${labels}`;
}

/**
 * Which Devices the riser shows by status (Isaiah, 2026-11-16: "a toggle or a checklist of what we want to include
 * on the riser"). Only the statuses this job has, so each box changes the page; the others he picked ride along.
 */
function statusBoxes(document: PlotDocument, off: string): string {
  const onJob = new Set(document.devices.map((device) => statusOf(device)));
  if (onJob.size < 2 && onJob.has("new")) return "";
  const shown = new Set(riserStatusesOf(document));
  const keep = [...shown].filter((status) => !onJob.has(status)).join(",");
  const boxes = DEVICE_STATUSES.filter((status) => onJob.has(status)).map((status) => `<label class="p-check pc-check"><input type="checkbox" data-pc-status="${status}" ${shown.has(status) ? "checked" : ""} ${off} /><span>${esc(STATUS_WORDS[status])}</span></label>`).join("");
  return `<p class="pp-note">And these Blocks:</p><div class="pc-checks" role="group" aria-label="Blocks the riser shows" data-pc-status-keep="${keep}">${boxes}</div>`;
}

function riserStatusesNow(): DeviceStatus[] {
  const boxes = [...window.document.querySelectorAll<HTMLInputElement>("[data-page-card] [data-pc-status]")];
  const keep = (window.document.querySelector<HTMLElement>("[data-page-card] [data-pc-status-keep]")?.dataset.pcStatusKeep ?? "").split(",");
  return DEVICE_STATUSES.filter((status) => keep.includes(status) || boxes.some((box) => box.dataset.pcStatus === status && box.checked));
}

/**
 * The Cable Schedule's lengths, rounded the job's way (UI audit 13): Plot rounds up; a set
 * he is matching may round off a hair, or to the nearest foot. One pick for the whole job.
 */
export function cableSettings(document: PlotDocument): string {
  const off = canEdit() ? "" : "disabled";
  const now = roundingOf(document);
  const options = CABLE_ROUNDINGS.map((value) => ({ value, label: CABLE_ROUNDING_WORDS[value], on: value === now }));
  const pick = ppKit.row("Lengths", ppKit.selectBox(`data-pc-rounding ${off}`, options, "How each cable length rounds to whole feet"));
  return `${pick}<p class="pp-note">Each length rounds to whole feet. To match an old set, pick the way it rounds. With no route drawn, Pathway says Estimate and the length rounds up to 5 ft.</p>${allowanceRows(document)}`;
}

/**
 * The job's cable allowances (KAL-856), as D-Tools, Bluebeam and STACK let an estimator set them: slack at each end,
 * the drop from the ceiling, the floor height and extra for waste. A blank field is Plot's default, shown as its hint.
 */
function allowanceRows(document: PlotDocument): string {
  const set = document.cableAllowances ?? {};
  const field = (key: CableAllowanceKey, unit: string, hint: string, why: string): string =>
    ppKit.row(ALLOWANCE_LABELS[key], ppKit.input({ edit: "cable-allowance", value: set[key] === undefined ? "" : String(set[key]), label: `${ALLOWANCE_LABELS[key]}: ${why}`, unit, numeric: true, kind: "number", placeholder: hint, data: `data-allowance-key="${key}"` }));
  return [
    field("closetSlackFt", "ft", String(DEFAULT_CLOSET_SLACK_FT), "slack left at the closet end of each run"),
    field("deviceSlackFt", "ft", "0", "slack left at the Device end of each run"),
    field("ceilingFt", "ft", "None", "each run adds the drop from the ceiling to the Device's Mount Height"),
    field("floorToFloorFt", "ft", String(DEFAULT_FLOOR_TO_FLOOR_FT), "what a run or backbone climbs for each floor"),
    field("wastePct", "%", "0", "extra cable the Bill of Materials orders"),
  ].join("") + `<p class="pp-note">Each run gets ${esc(allowanceWords(document))}. Ceiling height adds the drop to each Device with a Mount Height typed. Extra for waste goes on the Bill of Materials order, not on the runs.</p>`;
}

/**
 * The Verkada licenses' term on the Bill of Materials (ClickUp rebuilds: Camden
 * buys 5-year, Hillsdale 10-year): one pick for the whole job.
 */
export function bomSettings(document: PlotDocument): string {
  const off = canEdit() ? "" : "disabled";
  const now = licenseYearsOf(document);
  const options = LICENSE_YEARS.map((years) => ({ value: String(years), label: years === 1 ? "1 year" : `${years} years`, on: years === now }));
  const pick = ppKit.row("Licenses", ppKit.selectBox(`data-pc-license-years ${off}`, options, "How many years the Verkada licenses buy"));
  // Doors, and intercoms with their desk stations, can buy their own term (Paterson gap 3: 5-year intercoms, 3-year cameras).
  const terms = licenseTermsOf(document);
  const own = { door: document.doorLicenseYears, intercom: document.intercomLicenseYears };
  const systemPick = (system: LicenseSystem, label: string, hint: string) => {
    const choices = [{ value: "same", label: "Same as above", on: !own[system] }, ...LICENSE_YEARS.map((years) => ({ value: String(years), label: years === 1 ? "1 year" : `${years} years`, on: own[system] === years }))];
    return ppKit.row(label, ppKit.selectBox(`data-pc-license-system="${system}" ${off}`, choices, hint));
  };
  const picks = systemPick("door", "Doors", "How many years the door licenses buy") + systemPick("intercom", "Intercoms", "How many years the intercom and desk station licenses buy");
  return `${pick}${picks}<p class="pp-note">The license lines buy LIC-CAM-${now}Y-CAP for cameras, LIC-AC-${terms.door}Y-CAP for doors and LIC-TD-${terms.intercom}Y-CAP for intercoms.</p>`;
}

/** "Your changes on this page": each hand change in words, with Reset, and Reset all (overrides-list.ts). */
function changesHtml(document: PlotDocument, sheet: Sheet): string {
  const rows = overridesOnSheet(document, sheet);
  if (rows.length === 0) return "";
  const off = canEdit() ? "" : "disabled";
  const list = rows.map((row) => `<li class="pc-change"><span class="pc-dot" aria-hidden="true"></span><span class="pc-change-words" title="${esc(row.words)}">${esc(row.words)}</span><button type="button" class="pp-btn pc-reset" data-pc-reset="${esc(row.key)}" title="Use Plot's value" ${off}>Reset</button></li>`).join("");
  const all = rows.length > 1 ? `<div class="pp-actions"><button type="button" class="pp-btn" data-pc-reset-all="${esc(JSON.stringify(rows.map((row) => row.key)))}" ${off}>${icon("undo", 14)}Reset all ${rows.length}</button></div>` : "";
  return `<p class="pp-note pc-changes-head">Your changes on this page</p><ul class="pc-changes" aria-label="Your changes on this page">${list}</ul>${all}`;
}

/**
 * "Board Schedule on this Sheet": on G's Enclosure Schedule Sheet while the board tables sit under it
 * (panel-sheets.ts, `boardRide`), and unticked on that Sheet and on the Board Schedule's own H Sheet
 * once he gave it one. The same switch as `plot schedule sheets <job> board --own-sheet|--share`.
 */
/**
 * "Existing walls on this Sheet": on G's Enclosure Schedule Sheet when the set has one Sheet of unsurveyed
 * walls. Ticked while they print here (wall-fields/sheets.ts, `wallRide`); unticked once he gave them their own.
 */
export function wallShareHtml(document: PlotDocument, recipe: string): string {
  if (recipe !== "enclosureSchedule" || !wallRideOffered(document)) return "";
  const alone = isScheduleAlone(document, WALL_SHARE);
  const rides = wallRide(document) !== null;
  if (!rides && !alone) return "";
  const off = canEdit() ? "" : "disabled";
  const note = rides ? "The existing walls' equipment lists print under the schedules here. Untick to give them their own Page." : "The existing walls have their own Page. Tick to print them here when there is room.";
  return `<label class="p-check pc-check" title="${esc(note)}"><input type="checkbox" data-pc-wall-share ${rides ? "checked" : ""} ${off} /><span>Existing walls on this Page</span></label><p class="pp-note">${esc(note)}</p>`;
}

/**
 * A Panel Type page's doors, each with its board and port, right on the page's card: changing where a
 * door lands meant leaving the H page for the plan and picking that door (Make panel layouts and typicals
 * easy, 2026-11-13). Locked or not drawn by Plot: nothing to change here.
 */
export function panelPortsHtml(document: PlotDocument, sheet: Sheet, recipe: string): string {
  if (recipe !== "panelType") return "";
  const page = panelPageOf(document, sheet);
  if (!page || page.kind === "schedule") return "";
  return page.type.builds.map((build) => doorPortList(document, build, `${build.panel.tag} door ports`)).join("");
}

export function boardShareHtml(document: PlotDocument, sheet: Sheet, recipe: string): string {
  if (recipe !== "enclosureSchedule" && recipe !== "boardSchedule") return "";
  const alone = isScheduleAlone(document, BOARD_SHARE);
  const rides = !alone && boardRideOf(document) !== null;
  if (!rides && !alone) return "";
  if (recipe === "boardSchedule" && !alone) return "";
  const off = canEdit() ? "" : "disabled";
  const words = recipe === "enclosureSchedule" ? "Board Schedule on this Page" : "Share the Enclosure Schedule's Page";
  const note = rides ? "The board and power supply tables print under the Enclosure Schedule. Untick to give them their own Page in H." : "The board and power supply tables have their own Page in H. Tick to print them under the Enclosure Schedule when both fit.";
  return `<label class="p-check pc-check" title="${esc(note)}"><input type="checkbox" data-pc-board-share ${rides ? "checked" : ""} ${off} /><span>${words}</span></label><p class="pp-note">${esc(note)}</p>`;
}

/**
 * The "In the set" switch (slice 19): on, the Sheet counts in Sheet N of M,
 * has a Drawing List row and goes out with Issue; off, it is a draft that
 * stays in the job and on the desk.
 */
export function inSetHtml(sheet: Sheet): string {
  if (!isAuthoredSheetKind(sheet.kind)) return "";
  const on = isInSet(sheet);
  const off = canEdit() ? "" : "disabled";
  const box = `<label class="p-check pc-check pc-in-set"><input type="checkbox" data-pc-in-set="${esc(sheet.id)}" ${on ? "checked" : ""} ${off} /><span>In the set</span></label>`;
  const note = on
    ? `<p class="pp-note pc-in-set-note">It is in the page count and the Drawing List, and Issue prints it.</p>`
    : `<p class="pp-note pc-in-set-note is-draft" data-pc-draft>Draft — not in the set. It stays here, but Issue leaves it out and the Drawing List skips it.</p><div class="pp-actions"><button type="button" class="pp-btn" data-pc-print-draft="${esc(sheet.id)}" ${plotBusy.get() ? "disabled" : ""} title="One PDF of this Page, marked DRAFT — NOT FOR CONSTRUCTION. The set stays as it is.">${icon("print", 14)}Print this draft</button></div>`;
  return `${box}${note}`;
}

/**
 * Coverage on a plan (Isaiah, 2026-11-09: "Can we toggle that on and off?"):
 * one box for the cameras' view cones and one for the wireless gateways'
 * reach circles, each the Sheet's own Layer, as CCTV Design Tool's Layers
 * button hides "Camera FOV" and AutoCAD turns a Layer off. Off, it neither
 * shows nor prints, the same as hiding the Layer in the Layers pane.
 */
export function coverageShowHtml(document: PlotDocument, sheet: Sheet): string {
  if (sheet.kind !== "plan") return "";
  const cameraBlocks = new Set(document.stencil.blocks.filter((block) => block.figure === "camera").map((block) => block.id));
  let cameras = 0;
  let gear = 0;
  for (const device of document.devices) {
    if (device.placement.kind !== "placed" || device.placement.sheetId !== sheet.id) continue;
    // A Device on a hidden Layer draws no cone or reach, so it is not counted (Existing hidden: "Camera views (2)").
    if (isDeviceHidden(sheet.layerStates, device)) continue;
    if (cameraBlocks.has(device.blockId)) cameras += 1;
    else if (deviceCoverage(document, device)) gear += 1;
  }
  const placed = document.devices.filter((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id).length;
  if (placed === 0) return "";
  const off = canEdit() ? "" : "disabled";
  const box = (layerId: string, words: string, count: number | null, tip: string, needs = false): string =>
    `<label class="p-check pc-check" title="${esc(tip)}"><input type="checkbox" data-pc-layer-show="${layerId}" data-pc-sheet="${esc(sheet.id)}" ${isLayerHidden(sheet.layerStates, layerId) ? "" : "checked"} ${needs ? "disabled" : off} /><span>${esc(words)}${count === null ? "" : ` (${count})`}</span></label>`;
  // The bands split the cones, so their box waits for Camera views (JVSG and IPVM draw the same four zones on the field of view).
  const conesOff = isLayerHidden(sheet.layerStates, LAYER_VIEW_CONES);
  const boxes = [
    cameras > 0 ? box(LAYER_VIEW_CONES, "Camera views", cameras, "Each camera's view cone, from its lens. It prints while it shows.") : "",
    cameras > 0 ? box(LAYER_DORI, "DORI bands", null, conesOff ? "Turn Camera views on first. The bands split each view cone." : "Splits each view cone into Identify, Recognize and Observe distances, darker toward the camera (IEC 62676-4). It prints while it shows.", conesOff) : "",
    gear > 0 ? box(LAYER_COVERAGE, "Gateway reach", gear, "Each wireless gateway's reach circle, from the product's data sheet. It prints while it shows.") : "",
    box(LAYER_PLAN_LEGEND, "Legend", null, "A legend on this plan: each symbol on it and how many. The Legend page lists the whole set either way. It prints while it shows."),
    cameras > 0 ? box(LAYER_CAMERA_COUNTS, "Camera counts", null, "A box on this plan that counts its cameras by kind, as shop drawings print it. It prints while it shows.") : "",
  ].join("");
  return ppKit.row("Show", `<div class="pc-checks" role="group" aria-label="What this plan shows">${boxes}</div>`);
}

/**
 * A plan that is not drawn to scale (an evacuation plan, a sketch): one box. Checked, the plan keeps its working
 * scale for cones and cable lengths, the title block prints "NTS", the bar scale goes and the Cable Schedule
 * marks its lengths approximate (`Sheet.notToScale`). Only on a plan that has a scale: with none it prints NTS already.
 */
export function notToScaleHtml(sheet: Sheet): string {
  if (sheet.kind !== "plan" || (!sheet.notToScale && planScaleOf(sheet) === null)) return "";
  const tip = "For a plan that was not drawn to scale. Cones and cable lengths still measure at the scale you set; the title block prints NTS, the bar scale is left off and the Cable Schedule marks these lengths approximate (±).";
  // Its own line, as "In the set" is: the card's Scale row above already shows what prints.
  return `<label class="p-check pc-check" title="${esc(tip)}"><input type="checkbox" data-pc-nts="${esc(sheet.id)}" ${sheet.notToScale ? "checked" : ""} ${canEdit() ? "" : "disabled"} /><span>Not to scale (prints NTS)</span></label>`;
}

/**
 * A layout he draws himself, tied to a closet (hand-gear-feed.ts): "This is
 * the wall for: MDF". Tied, its enclosures list under that closet on G01 and
 * its gear shows in that closet's box on the riser.
 */
export function handClosetHtml(document: PlotDocument, sheet: Sheet): string {
  const layout = sheet.handLayout;  if (!layout) return "";
  const plan = closetPlanOf(document);
  const label = layout.kind === "wall" ? "This is the wall for" : "This panel is in";
  if (plan.closets.length === 0) return `<p class="pp-note pc-hand-closet-note">Add a closet in the Closets pane, then pick it here. G01 and the riser then list this gear under it.</p>`;
  const tied = plan.closets.find((closet) => closet.id === layout.closet);
  const off = canEdit() ? "" : "disabled";
  const options = [{ value: "", label: "No closet", on: !tied }, ...plan.closets.map((closet) => ({ value: closet.id, label: closetLabelIn(closet, plan.closets), on: closet.id === tied?.id }))];
  // The question on its own line, so it reads whole: "This is the wall for:" then the closet.
  const pick = `<div class="pc-hand-closet"><span class="pc-hand-closet-ask">${label}:</span>${ppKit.selectBox(`data-pc-hand-closet="${esc(sheet.id)}" ${off}`, options, label)}</div>`;
  const note = tied
    ? `G01 lists its enclosures under ${tied.name}, and the riser shows its gear in ${tied.name}'s box.`
    : "G01 lists its enclosures under this page. Pick a closet to show its gear on the riser too.";
  return `${pick}<p class="pp-note pc-hand-closet-note" data-pc-hand-closet-note>${esc(note)}</p>`;
}

/** The card for one Sheet, as the panel's first section. */
export function pageCardHtml(document: PlotDocument, sheet: Sheet): string {
  shown = { document, sheet };
  const page = pageSources(document, sheet);
  const lead = `<p class="pp-note pc-lead">${esc(page.lead)}</p>`;
  const from = page.from.map(linkRow).join("");
  const settings = page.recipe === "riser" ? riserSettings(document) : /^schedule:cable:/.test(sheet.generated?.key ?? "") ? cableSettings(document) : /^schedule:bom:/.test(sheet.generated?.key ?? "") ? bomSettings(document) : "";
  const hint = page.hint ? `<p class="pp-note pc-hint">${esc(page.hint)}</p>` : "";
  // The panel's own section, marked so the card's clicks find it (no wrapper: the panel lays out sections).
  const body = ppKit.section("page-card", page.heading, `${lead}${lockCardHtml(document, sheet)}${inSetHtml(sheet)}${handClosetHtml(document, sheet)}${from}${panelPortsHtml(document, sheet, page.recipe)}${boardShareHtml(document, sheet, page.recipe)}${wallShareHtml(document, page.recipe)}${coverageShowHtml(document, sheet)}${notToScaleHtml(sheet)}${changesHtml(document, sheet)}${settings}${hint}`);
  return body.replace(`<div class="pp-sect `, `<div data-page-card="${esc(page.recipe)}" data-generated="${page.generated}" class="made-card pp-sect `);
}

/**
 * The card in two parts for the rail that never scrolls (right-rail redesign):
 * `main` is what he acts on (where it comes from, Lock, In the set, the
 * closet tie); `more` is what he reads once (the lead, his changes, the
 * page's rare settings, the double-click hint), behind the rail's More.
 */
export function pageCardParts(document: PlotDocument, sheet: Sheet): { heading: string; main: string; more: string; generated: boolean } {
  shown = { document, sheet };
  const page = pageSources(document, sheet);
  const from = page.from.map(linkRow).join("");
  const settings = page.recipe === "riser" ? riserSettings(document) : /^schedule:cable:/.test(sheet.generated?.key ?? "") ? cableSettings(document) : /^schedule:bom:/.test(sheet.generated?.key ?? "") ? bomSettings(document) : "";
  const hint = page.hint ? `<p class="pp-note pc-hint">${esc(page.hint)}</p>` : "";
  const mark = (html: string): string => html.replace(`<div class="pp-sect `, `<div data-page-card="${esc(page.recipe)}" data-generated="${page.generated}" class="made-card pp-sect `);
  const mainRows = `${lockCardHtml(document, sheet)}${inSetHtml(sheet)}${handClosetHtml(document, sheet)}${from}${panelPortsHtml(document, sheet, page.recipe)}${boardShareHtml(document, sheet, page.recipe)}${wallShareHtml(document, page.recipe)}${coverageShowHtml(document, sheet)}${notToScaleHtml(sheet)}`;
  const moreRows = `<p class="pp-note pc-lead">${esc(page.lead)}</p>${changesHtml(document, sheet)}${settings}${hint}`;
  return {
    heading: page.heading,
    main: mark(ppKit.section("page-card", page.heading, mainRows)),
    more: mark(ppKit.section("page-card-more", page.heading, moreRows)),
    generated: page.generated,
  };
}

/** The job and Sheet the card last drew, for its links. */
let shown: { document: PlotDocument; sheet: Sheet } | null = null;

/** Opens what a link names; src/sheet/page-go.ts provides it (the desk loads that file). */
export const pageGo: Slot<(go: PageGo, at: { x: number; y: number }, context: { document: PlotDocument; sheet: Sheet }) => void> = createSlot("pageGo");

function parseGo(text: string | undefined): PageGo | null {
  try {
    const go = text ? (JSON.parse(text) as PageGo) : null;
    return go && typeof go.kind === "string" ? go : null;
  } catch {
    return null;
  }
}

function riserSystemsNow(): RiserSystem[] {
  const boxes = [...window.document.querySelectorAll<HTMLInputElement>("[data-page-card] [data-pc-system]")];
  return RISER_SYSTEMS.filter((system) => boxes.some((box) => box.dataset.pcSystem === system && !box.checked));
}

/** Once: the card's links and the riser's settings, delegated so a repaint never drops them. */
export function installPageCard(): void {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (typeof window === "undefined" || marks.__plotPageCard) return;
  marks.__plotPageCard = true;
  installLockCard();
  // Print this draft greys out while Plot prints, even if the card does not repaint (UI audit 40).
  plotBusy.onChange((busy) => {
    for (const button of window.document.querySelectorAll<HTMLButtonElement>("[data-pc-print-draft]")) button.disabled = busy;
  });
  window.document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const link = target?.closest<HTMLElement>("[data-page-card] [data-page-go]");
    if (link) {
      const go = parseGo(link.dataset.pageGo);
      if (!go) return;
      event.preventDefault();
      const box = link.getBoundingClientRect();
      if (shown) pageGo.peek()?.(go, { x: box.left, y: box.bottom }, shown);
      return;
    }
    const draft = target?.closest<HTMLButtonElement>("[data-page-card] [data-pc-print-draft]");
    if (draft?.dataset.pcPrintDraft) {
      if (!draft.disabled) printDraftNow.peek()?.(draft.dataset.pcPrintDraft);
      return;
    }
    const reset = target?.closest<HTMLButtonElement>("[data-pc-reset], [data-pc-reset-all]");
    if (!reset || reset.disabled) return;
    if (reset.dataset.pcReset) {
      panelAction.peek()?.({ type: "resetOverride", key: reset.dataset.pcReset }, "Plot's value is back");
      return;
    }
    let keys: string[] = [];
    try {
      const parsed: unknown = JSON.parse(reset.dataset.pcResetAll ?? "[]");
      keys = Array.isArray(parsed) ? parsed.filter((key): key is string => typeof key === "string") : [];
    } catch {
      keys = [];
    }
    if (keys.length > 0) panelAction.peek()?.({ type: "resetOverrides", keys }, "Plot's values are back");
  });
  window.document.addEventListener("change", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLElement) || !field.closest("[data-page-card]")) return;
    if (field instanceof HTMLSelectElement && field.hasAttribute("data-pc-main")) {
      panelAction.peek()?.({ type: "setMainCloset", closetId: field.value }, "Main closet set");
    } else if (field instanceof HTMLSelectElement && field.dataset.pcHandCloset) {
      const closetId = field.value || null;
      const name = closetId ? field.selectedOptions[0]?.textContent ?? "" : "";
      panelAction.peek()?.({ type: "setHandCloset", sheetId: field.dataset.pcHandCloset, closetId }, closetId ? `G01 and the riser list this gear under ${name}` : "This layout is not tied to a closet now");
    } else if (field instanceof HTMLInputElement && field.dataset.pcLayerShow && field.dataset.pcSheet) {
      const layerId = field.dataset.pcLayerShow;
      const cones = layerId === LAYER_VIEW_CONES;
      const words = cones ? "Camera views" : layerId === LAYER_DORI ? "DORI bands" : layerId === LAYER_PLAN_LEGEND ? "Legend" : layerId === LAYER_CAMERA_COUNTS ? "Camera counts" : "Gateway reach";
      panelAction.peek()?.({ type: "setSheetLayerHidden", sheetId: field.dataset.pcSheet, layerId, hidden: !field.checked }, `${words} ${field.checked ? "shown" : "hidden"} on this Page. ${layerId === LAYER_PLAN_LEGEND || layerId === LAYER_CAMERA_COUNTS ? (field.checked ? "It prints" : "It does not print") : field.checked ? "They print" : "They do not print"}.`);
    } else if (field instanceof HTMLInputElement && field.dataset.pcNts) {
      const on = field.checked;
      panelAction.peek()?.({ type: "setSheetNotToScale", sheetId: field.dataset.pcNts, on }, on ? "This plan prints NTS. Its lengths are marked approximate." : "This plan prints its scale again");
    } else if (field instanceof HTMLInputElement && field.hasAttribute("data-pc-wall-share")) {
      const share = field.checked;
      panelAction.peek()?.({ type: "setScheduleAlone", kind: WALL_SHARE, alone: !share }, share ? "The existing walls print on the Enclosure Schedule's Page when there is room" : "The existing walls have their own Page");
    } else if (field instanceof HTMLInputElement && field.hasAttribute("data-pc-board-share")) {
      const share = field.checked;
      panelAction.peek()?.({ type: "setScheduleAlone", kind: BOARD_SHARE, alone: !share }, share ? "The Board Schedule prints under the Enclosure Schedule when both fit" : "The Board Schedule has its own Page in H");
    } else if (field instanceof HTMLInputElement && field.dataset.pcInSet) {
      const on = field.checked;
      panelAction.peek()?.({ type: "setSheetInSet", sheetId: field.dataset.pcInSet, inSet: on }, on ? "This Page is in the set again" : "This Page is a draft now. Issue leaves it out.");
    } else if (field instanceof HTMLSelectElement && field.hasAttribute("data-pc-rounding")) {
      const rounding = CABLE_ROUNDINGS.find((value) => value === field.value) ?? "up";
      panelAction.peek()?.({ type: "setCableRounding", rounding }, `Cable lengths round ${CABLE_ROUNDING_WORDS[rounding].toLowerCase()}`);
    } else if (field instanceof HTMLSelectElement && field.hasAttribute("data-pc-license-years")) {
      const years = LICENSE_YEARS.find((value) => String(value) === field.value) ?? 3;
      panelAction.peek()?.({ type: "setLicenseYears", years }, `Buy ${years}-year Verkada licenses`);
    } else if (field instanceof HTMLSelectElement && field.dataset.pcLicenseSystem) {
      const system = field.dataset.pcLicenseSystem === "door" ? "door" : "intercom";
      const years = LICENSE_YEARS.find((value) => String(value) === field.value) ?? null;
      const words = system === "door" ? "door" : "intercom";
      panelAction.peek()?.({ type: "setLicenseYears", [system]: years }, years ? `Buy ${years}-year ${words} licenses` : `Buy ${words} licenses at the job's term`);
    } else if (field instanceof HTMLInputElement && field.dataset.pcSystem) {
      panelAction.peek()?.({ type: "setRiserSystems", hidden: riserSystemsNow() }, "Riser systems changed");
    } else if (field instanceof HTMLInputElement && field.dataset.pcStatus) {
      panelAction.peek()?.({ type: "setRiserStatuses", shown: riserStatusesNow() }, "Riser changed");
    }
  });
}

