import { appWords } from "../document/app-words.ts";
import "../styles/links.css";
import type { PlotDocument } from "../document/model.ts";
import { modelFindings } from "../document/links/document.ts";
import { unusedOverrides } from "../document/overrides-list.ts";
import { equipmentOf, isDataCode, runsOf, type ModelFinding } from "../document/links/index.ts";
import { findBlock } from "../document/device.ts";
import { landAllPlans, type LandAllPlan } from "../document/land-all.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { createSlot } from "../shell/store.ts";
import { icon } from "../shell/icons.ts";

/**
 * The Links pane: the model checker's findings for the whole job, one
 * headline each, the way the terminal editor's Circuit section shows the
 * circuit checker. Show opens the Device's Sheet with it picked.
 */

/** main.ts fills this: open the Device's Sheet with it picked. */
export const showLinkedDevice = createSlot<(deviceId: string) => void>("showLinkedDevice");

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** "Port taken: ..." with the label in bold, as the circuit checker reads. */
export function findingHtml(said: string): string {
  const text = appWords(said);
  const colon = text.indexOf(":");
  return colon < 0 ? esc(text) : `<b>${esc(text.slice(0, colon + 1))}</b>${esc(text.slice(colon + 1))}`;
}

type Target = { readonly value: string; readonly label: string };

/** Where a cable can land: the job's equipment, and each placed panel or switch Device not yet one. */
function targetsOf(doc: PlotDocument): Target[] {
  const equipment = equipmentOf(doc);
  const tied = new Set(equipment.map((item) => item.deviceId).filter(Boolean));
  const words = { switch: "switch", patchPanel: "patch panel", panel: "panel", power: "power supply", amplifier: "amplifier", other: "equipment" } as const;
  const own = equipment.map((item) => ({ value: `eq:${item.id}`, label: `${item.name || "Unnamed"} (${words[item.kind]})` }));
  const panels = doc.devices
    .filter((device) => !tied.has(device.id) && ["acp", "switch"].includes(findBlock(doc.stencil, device.blockId)?.figure ?? ""))
    .map((device) => ({ value: `dev:${device.id}`, label: device.name }));
  return [...own, ...panels];
}

function landHtml(item: ModelFinding, doc: PlotDocument, targets: readonly Target[]): string {
  if (!item.runId || item.label !== "Not landed") return "";
  const run = runsOf(doc).find((one) => one.id === item.runId);
  if (!run) return "";
  if (run.b.kind === "port" && run.b.port === "") {
    return `<label class="lk-land">Port <input class="lk-port" data-link-port="${esc(run.id)}" data-kind="name" inputmode="text" aria-label="Port for this cable" /></label>`;
  }
  if (run.b.kind !== "open" || targets.length === 0) return "";
  const options = targets.map((target) => `<option value="${esc(target.value)}">${esc(target.label)}</option>`).join("");
  return `<label class="lk-land">Land on <span class="pp-select"><select data-link-land="${esc(run.id)}" aria-label="Land this cable on"><option value="">Pick one</option>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>`;
}

function rowHtml(item: ModelFinding, doc: PlotDocument, targets: readonly Target[]): string {
  const show = item.deviceId
    ? `<button type="button" class="p-btn is-ghost lk-show" data-link-show="${esc(item.deviceId)}">${icon("route", 14)}Show</button>`
    : "";
  return `<li class="lk-row${item.level === "note" ? " is-note" : ""}" data-link-finding="${esc(item.key)}">${icon(item.level === "note" ? "info" : "warn", 14)}<div class="lk-body"><span>${findingHtml(item.text)}</span>${landHtml(item, doc, targets)}</div>${show}</li>`;
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/**
 * What the job holds, in one line: "12 Blocks, 18 data cables (14 landed), 2 switches." Only a data cable lands on
 * a port here: a door's cables and a speaker line land on their panel and amplifier, so counting those made a
 * finished job read "61 cables (11 landed)" beside the Cable Schedule's 152 (KAL-1016).
 */
export function linksSummary(doc: PlotDocument): string {
  const codes = new Map(doc.cableTypes.map((type) => [type.id, type.code]));
  const cables = runsOf(doc).filter((run) => !run.cord && (run.b.kind !== "open" || isDataCode(run.cableTypeId ? codes.get(run.cableTypeId) : undefined)));
  const landed = cables.filter((run) => run.b.kind !== "open").length;
  // A switch is closet equipment or a Switch Device on the plan not tied to one.
  const equipment = equipmentOf(doc);
  const tied = new Set(equipment.map((item) => item.deviceId).filter(Boolean));
  const switchDevices = doc.devices.filter((device) => !tied.has(device.id) && findBlock(doc.stencil, device.blockId)?.figure === "switch").length;
  const switches = equipment.filter((item) => item.kind === "switch").length + switchDevices;
  const closets = doc.closets?.length ?? 0;
  const parts = [plural(doc.devices.length, "Block"), `${plural(cables.length, "data cable")} (${landed} landed)`, plural(switches, "switch", "switches")];
  if (closets > 0) parts.push(plural(closets, "closet"));
  return `${parts.join(", ")}.`;
}

/** "Land all 5 on SW-1-01": one button per closet whose data cables wait for a far end. */
export function landAllButton(plan: LandAllPlan): string {
  const what = `${plural(plan.count, "cable")}`;
  // "Land all 1 cable" reads wrong; one cable is "Land 1 cable" (bughunt 6).
  const words = plan.isNew ? `Land ${what} on a new ` : plan.count === 1 ? `Land ${what} on ` : `Land all ${what} on `;
  // The switch's tag never breaks at its hyphen ("SW-" over "MDF").
  return `<button type="button" class="p-btn lk-land-all" data-link-land-all="${esc(plan.closet.id)}">${icon("route", 14)}<span>${esc(words)}<span class="lk-nowrap">${esc(plan.switchName)}</span></span></button>`;
}

function landAllHtml(doc: PlotDocument): string {
  const plans = landAllPlans(doc);
  if (plans.length === 0) return "";
  return `<div class="lk-land-alls">${plans.map(landAllButton).join("")}</div>`;
}

/** Land every waiting data cable in one closet: one undo step. */
export function runLandAll(doc: PlotDocument, closetId: string): void {
  const plan = landAllPlans(doc).find((item) => item.closet.id === closetId);
  if (!plan) return;
  panelAction.peek()?.(plan.action, `${plural(plan.count, "cable")} landed on ${plan.switchName}`);
}

/** The job the pane last showed, so the port box can find its cable. */
let lastDoc: PlotDocument | null = null;

/** The Closets pane shows Land all too; it tells the pane which job its buttons act on. */
export function rememberLinksDocument(doc: PlotDocument): void {
  lastDoc = doc;
}

/** One pane per job object: every paint builds the hidden pane too, and a tool button or a Sheet switch leaves the job alone. */
const built = new WeakMap<PlotDocument, string>();

export function renderLinksListHtml(doc: PlotDocument): string {
  lastDoc = doc;
  const hit = built.get(doc);
  if (hit !== undefined) return hit;
  const html = buildLinksList(doc);
  built.set(doc, html);
  return html;
}

function buildLinksList(doc: PlotDocument): string {
  const found = modelFindings(doc);
  const targets = targetsOf(doc);
  const row = (item: ModelFinding): string => rowHtml(item, doc, targets);
  const problems = found.filter((item) => item.level === "problem");
  const notes = found.filter((item) => item.level === "note");
  const ok = `<li class="lk-ok">${icon("check", 14)}<span>Every link checks out: each Block, Typical, cable and port points at something real.</span></li>`;
  const head = problems.length === 0 ? "No problems" : plural(problems.length, "problem");
  const noteList = notes.length > 0
    ? `<p class="lk-group">${plural(notes.length, "note")}</p><ul class="lk-list">${notes.map(row).join("")}</ul>`
    : "";
  return `<div class="lk" data-links>
    <p class="lk-summary">${esc(linksSummary(doc))}</p>
    ${landAllHtml(doc)}
    <p class="lk-group">${head}</p>
    <ul class="lk-list" aria-live="polite">${problems.length > 0 ? problems.map(row).join("") : ok}</ul>
    ${noteList}
    ${unusedHtml(doc)}
  </div>`;
}

/** Hand changes whose item is gone (slice 8): the store keeps them, so they come back if it does; Clear drops them. */
function unusedHtml(doc: PlotDocument): string {
  const rows = unusedOverrides(doc);
  if (rows.length === 0) return "";
  const item = (row: (typeof rows)[number]): string => `<li class="lk-row lk-unused"><span class="ov-dot" aria-hidden="true"></span><div class="lk-body"><span>${esc(row.words)}</span></div><button type="button" class="pp-btn" data-pc-reset="${esc(row.key)}">Clear</button></li>`;
  return `<p class="lk-group">${plural(rows.length, "unused change")}</p><p class="pp-note">You changed these on a page, but what they change is gone. Plot keeps them in case it comes back.</p><ul class="lk-list">${rows.map(item).join("")}</ul>`;
}

let bound = false;

export function bindLinksPanel(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-link-show]") : null;
    if (!button?.dataset.linkShow) return;
    showLinkedDevice.peek()?.(button.dataset.linkShow);
  });
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-link-land-all]") : null;
    if (!button?.dataset.linkLandAll || !lastDoc) return;
    runLandAll(lastDoc, button.dataset.linkLandAll);
  });
  document.addEventListener("change", (event) => {
    const pick = event.target instanceof HTMLSelectElement ? event.target : null;
    const runId = pick?.dataset.linkLand;
    if (!pick || !runId || !pick.value) return;
    const colon = pick.value.indexOf(":");
    const [kind, id] = [pick.value.slice(0, colon), pick.value.slice(colon + 1)];
    const sw = kind === "dev" && findBlock(lastDoc?.stencil ?? { categories: [], series: [], blocks: [] }, lastDoc?.devices.find((device) => device.id === id)?.blockId ?? "")?.figure === "switch";
    const on = kind === "dev" ? { deviceId: id, ...(sw ? { asKind: "switch" as const } : {}) } : { equipmentId: id };
    panelAction.peek()?.({ type: "landRun", runId, on }, "Cable landed");
  });
  document.addEventListener("keydown", (event) => {
    const box = event.target instanceof HTMLInputElement ? event.target : null;
    const runId = box?.dataset.linkPort;
    if (!box || !runId) return;
    // The plan's keys stay out of the port box.
    event.stopPropagation();
    if (event.key !== "Enter" || !box.value.trim()) return;
    const run = runsOf(lastDoc ?? ({} as PlotDocument)).find((one) => one.id === runId);
    if (run?.b.kind !== "port") return;
    panelAction.peek()?.({ type: "landRun", runId, on: { equipmentId: run.b.equipmentId }, port: box.value }, `Cable landed on port ${box.value.trim()}`);
  }, true);
}
