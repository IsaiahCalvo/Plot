import { closetSpotOn, closetSpotsOf, sameBuildingName } from "../document/links/types.ts";
import { isSitePlanSheet } from "../document/plan-furniture.ts";
import { floorLabel, floorText } from "../document/floor-label.ts";
import "../styles/closets.css";
import { deviceHome } from "../document/closet-homes.ts";
import { closetLabel, closetPlanOf, RISER_SYSTEM_LABELS, RISER_SYSTEMS, type Closet } from "../document/closets.ts";
import { cableSpecText } from "../document/device-links.ts";
import type { PlotDocument, Sheet } from "../document/model.ts";
import { buildRiserModel } from "../document/riser/riser-model.ts";
import { buildingName } from "../document/riser/riser-pages.ts";
import { isRiserSheet } from "../document/riser/riser-sheets.ts";
import { floorName } from "../document/riser/riser-words.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { drawingNumber } from "../document/sheet.ts";
import { icon } from "../shell/icons.ts";
import { esc } from "./typicals-pane.ts";
import { landAllPlan } from "../document/land-all.ts";
import { landAllButton, rememberLinksDocument } from "./links-panel.ts";
import { floorsHtml, selectionHtml, sheetsHtml, systemsHtml } from "./closets-pane-parts.ts";
import { closetsOf as wallClosetsOf, type WallFieldHost } from "../document/wall-fields/closets.ts";

/**
 * The Closets panel (left rail): the job's closets, their backbone cables,
 * which closet each floor runs to, the selected Devices' closet, the
 * building each plan Sheet is in, and which systems the riser shows. Every
 * write is one Plot action, so each is one undo step.
 */

export const CARET = `<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`;

export function input(key: string, value: string, label: string, attrs: string, edit: boolean, type = "text"): string {
  return `<label class="pp-input"><input type="text" ${type === "number" ? `data-kind="whole" data-min="1" data-max="200" data-step="1" inputmode="numeric"` : `data-kind="${/-floor$/.test(key) ? "floor" : "name"}"`} ${attrs} data-cl-key="${esc(key)}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(label)}" spellcheck="false" autocomplete="off" ${edit ? "" : "readonly"} /></label>`;
}

export function closetOptions(closets: readonly Closet[], selected: string | null, first?: string): string {
  const head = first === undefined ? "" : `<option value="" ${selected === null ? "selected" : ""}>${esc(first)}</option>`;
  return head + closets.map((closet) => `<option value="${esc(closet.id)}" ${closet.id === selected ? "selected" : ""}>${esc(closetLabel(closet))}${closet.building ? `, ${esc(closet.building)}` : ""}</option>`).join("");
}

function statusHtml(document: PlotDocument): string {
  const plan = closetPlanOf(document);
  const risers = document.sections.flatMap((section) => section.sheets).filter(isRiserSheet).map((sheet) => drawingNumber(sheet.id));
  if (plan.closets.length === 0) return foundClosetsHtml(document) || `<p class="ty-hint">Add the main closet (MDF) first, then each IDF. Once Blocks are placed, Plot draws the riser on the C Pages.</p>`;
  const more = foundClosetsHtml(document);
  if (risers.length === 0) return `<p class="ty-hint">Place a Block and Plot draws the riser for this closet.</p>${more}`;
  return `<p class="ty-hint">Plot draws the riser on ${esc(risers.join(", "))} from the Blocks. It changes when they do.</p>${more}`;
}

/**
 * A job with no closets of its own still has the rooms its panels and switches
 * sit in, and the G Pages draw them ("Floor 1 closet"). The panel names each
 * one and adds it in a click, instead of asking for a closet the job already
 * shows (real-user audit, Nov 17).
 */
function foundClosetsHtml(document: PlotDocument): string {
  let found: ReturnType<typeof wallClosetsOf> = [];
  try {
    // Read as if the job had no closets, so the ones not added yet still show once one is.
    const bare = { ...document, closets: [], closetFloorRules: [], riser: undefined } as unknown as WallFieldHost;
    found = wallClosetsOf(bare).filter((closet) => !closet.implicit && closet.headEnds.length > 0);
  } catch {
    return "";
  }
  const key = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");
  const closets = closetPlanOf(document).closets;
  const have = new Set(closets.flatMap((closet) => [closet.name, closet.room ?? "", closetLabel(closet), `${closet.name} ${closet.room ?? ""}`].map(key)).filter(Boolean));
  const ids = new Set(closets.map((closet) => closet.id));
  // "Floor 2 closet" is Plot's stand-in when a panel has no room of its own, not a named second closet like "IDF 110".
  const isStandIn = (item: ReturnType<typeof wallClosetsOf>[number]): boolean => key(item.name) === key(`${floorText(item.floor)} closet`);
  const homed = (device: PlotDocument["devices"][number], standIn: boolean): boolean => {
    if (device.homeClosetId && ids.has(device.homeClosetId)) return true;
    if (!standIn) return false;
    const home = deviceHome(document, device);
    if (!home || !ids.has(home.closet.id)) return false;
    return home.reason === "override" || home.reason === "floor" || home.closet.buildingFloor === device.buildingFloor;
  };
  // Already in the job: its name or room matches one ("IDF 110" is IDF 1 in room 110), or its panels are homed in one.
  const covered = (item: ReturnType<typeof wallClosetsOf>[number]): boolean =>
    have.has(key(item.name)) ||
    closets.some((closet) => closet.room && key(item.name).split(" ").includes(key(closet.room))) ||
    item.headEnds.every((device) => homed(device, isStandIn(item)));
  const left = found
    .filter((closet) => !covered(closet))
    // The MDF first: the first closet added is the main one.
    .sort((a, b) => Number(/^mdf\b/i.test(b.name)) - Number(/^mdf\b/i.test(a.name)));
  if (left.length === 0) return "";
  const first = closets.length === 0;
  const rows = left.map((closet) => {
    const standIn = isStandIn(closet);
    const waiting = closet.headEnds.filter((device) => !homed(device, standIn));
    const shown = waiting.length > 0 ? waiting : closet.headEnds;
    const gear = shown.slice(0, 3).map((device) => device.name).join(", ") + (shown.length > 3 ? "…" : "");
    // "IDF 110" names the closet; "Floor 1 closet" is only Plot's stand-in, so that one takes Plot's next name (MDF, IDF 1…).
    const name = standIn ? "" : closet.name;
    return `<div class="clo-found" data-cl-found>
        <span class="clo-found-name">${esc(closet.name)}</span>
        <span class="ty-hint">${esc(gear)}</span>
        <button type="button" class="p-btn" data-cl-adopt="${closet.floor}" data-cl-adopt-name="${esc(name)}">${icon("plus", 14)}Add it</button>
      </div>`;
  });
  const words = left.length === 1 ? "this closet" : "these closets";
  const how = first ? ` Add ${left.length === 1 ? "it" : "each one"} here to name it and draw the riser. The first one you add is the main closet.` : ` Add ${left.length === 1 ? "it" : "each one"} so the riser shows ${left.length === 1 ? "it" : "them"} too.`;
  return `<p class="ty-hint">The G Pages draw ${words} from where the panels sit.${how}</p>${rows.join("")}`;
}

function backboneRows(document: PlotDocument, closet: Closet, edit: boolean): string {
  const plan = closetPlanOf(document);
  const others = plan.closets.filter((item) => item.id !== closet.id);
  const rows = plan.backbones.filter((item) => item.fromClosetId === closet.id).map((backbone) => {
    const text = cableSpecText({ kind: "list", items: backbone.cables }, document.cableTypes);
    return `<div class="clo-bb-row">
        <span class="clo-bb-to">To</span>
        <span class="pp-select"><select data-cl-bb="${esc(backbone.id)}" data-cl-bb-field="to" data-cl-key="bb-${esc(backbone.id)}-to" aria-label="${esc(`${closet.name} backbone runs to`)}" ${edit ? "" : "disabled"}>${closetOptions(others, backbone.toClosetId)}</select>${CARET}</span>
        ${input(`bb-${backbone.id}-cables`, text, `${closet.name} backbone cables, like N1 or (2)N1, A4`, `data-cl-bb="${esc(backbone.id)}" data-cl-bb-field="cables" placeholder="N1"`, edit)}
        <button type="button" class="p-btn is-icon" data-cl-bb-delete="${esc(backbone.id)}" aria-label="${esc(`Delete ${closet.name} backbone`)}" ${edit ? "" : "disabled"}>${icon("trash", 16)}</button>
        <span class="clo-bb-to">Feet</span>
        ${input(`bb-${backbone.id}-length`, backbone.lengthFt ? String(backbone.lengthFt) : "", `${closet.name} backbone length in feet, when no plan shows both closets`, `data-cl-bb="${esc(backbone.id)}" data-cl-bb-field="length" placeholder="From the plans" inputmode="decimal" title="Length in feet. Type it when no plan shows both closets, so the Cable Schedule can count it."`, edit)}
        <span class="clo-bb-to clo-bb-by">By</span>
        <span class="pp-select"><select data-cl-bb="${esc(backbone.id)}" data-cl-bb-field="existing" data-cl-key="bb-${esc(backbone.id)}-existing" aria-label="${esc(`${closet.name} backbone: new or the owner's existing cable`)}" ${edit ? "" : "disabled"}><option value="new"${backbone.existing ? "" : " selected"}>New, by you</option><option value="existing"${backbone.existing ? " selected" : ""}>Existing (By Others)</option></select>${CARET}</span>
      </div>`;
  });
  const add = others.length > 0 ? `<button type="button" class="p-btn is-ghost clo-bb-add" data-cl-bb-add="${esc(closet.id)}" ${edit ? "" : "disabled"}>${icon("plus", 14)}Add backbone</button>` : "";
  return `<div class="clo-bb">${rows.join("")}${add}</div>`;
}

/** "Show on plan": the closet's tag, "MDF (120)", on the plan open now, so home runs have a place to go. */
function spotRow(document: PlotDocument, closet: Closet, sheet: Sheet | null, edit: boolean): string {
  const onPlan = sheet && document.sections.some((section) => section.letter === "B" && section.sheets.some((item) => item.id === sheet.id));
  const raw = (document.closets ?? []).find((item) => item.id === closet.id);
  const spots = raw ? closetSpotsOf(raw) : [];
  // A closet can show on several plans (the site aerial and its building's plan, S21-7).
  const where = spots.filter((spot) => allSheetsOf(document).some((item) => item.id === spot.sheetId)).map((spot) => drawingNumber(spot.sheetId));
  const fact = where.length > 0 ? `<span class="clo-cap">On ${esc(where.join(", "))}</span>` : "";
  if (!onPlan) return fact ? `<div class="clo-row">${fact}</div>` : "";
  const here = sheet && raw ? closetSpotOn(raw, sheet.id) : undefined;
  // A plan of another floor of the closet's building takes a riser tag, where the cables leave the floor (Mt Vernon gap 8).
  const riser = !!sheet && !!raw && sheet.buildingFloor !== raw.buildingFloor && !isSitePlanSheet(sheet) && (raw.kind ?? "room") === "room" && (!raw.building?.trim() || !sheet.building?.trim() || sameBuildingName(raw.building, sheet.building));
  if (riser) {
    const label = here ? "Move riser tag" : "Show riser on plan";
    return `<div class="clo-row">${fact}<button type="button" class="p-btn is-ghost" data-cl-spot="${esc(closet.id)}" data-cl-riser="1" ${edit ? "" : "disabled"} title="Puts a tag like RISER DOWN TO ${esc(closet.name)} where this floor's cables go down or up to the closet: click to set it down. Esc cancels.">${icon(here ? "move" : "plus", 14)}${label}</button></div>`;
  }
  const words = here ? "Move on this plan" : "Show on plan";
  return `<div class="clo-row">${fact}<button type="button" class="p-btn is-ghost" data-cl-spot="${esc(closet.id)}" ${edit ? "" : "disabled"} title="Puts a tag like ${esc(closet.name)} (120) on the plan: click in the room to set it down. Esc cancels.">${icon(here ? "move" : "plus", 14)}${words}</button></div>`;
}

function allSheetsOf(document: PlotDocument): Sheet[] {
  return document.sections.flatMap((section) => section.sheets);
}

/** "Land all 5 cables on SW-1-01" when this closet's data cables wait for a far end. */
function landAllRow(document: PlotDocument, closet: Closet, edit: boolean): string {
  const plan = edit ? landAllPlan(document, closet) : null;
  return plan ? `<div class="clo-row">${landAllButton(plan)}</div>` : "";
}

/** "PP (C6), SW (By Others)" in plain words: "Patch panel on C6 cable. Switch by others." */
export function insideWords(contents: readonly string[]): string {
  const words = contents.map((item) => {
    const m = /^\s*(PP|SW)\s*(?:\((.*)\))?\s*$/i.exec(item);
    if (!m) return item;
    const what = m[1]!.toUpperCase() === "PP" ? "Patch panel" : "Switch";
    const note = (m[2] ?? "").trim();
    if (!note) return what;
    if (/^by others$/i.test(note)) return `${what} by others`;
    // An old job's "SW (By EDC)" prints "SW (By Contractor)" on the riser (closet-network.ts), so it reads the same here.
    if (/^by\s+(?:edc|contractor)$/i.test(note)) return `${what} by contractor`;
    if (/^owner furnished/i.test(note)) return `${what}: the owner furnishes it and you install it`;
    const by = /^by\s+(.+)$/i.exec(note);
    if (by) return `${what} by ${by[1]}`;
    return what === "Patch panel" ? `Patch panel on ${note} cable` : `${what}, ${note}`;
  });
  return words.length ? `The riser shows: ${words.join("; ")}.` : "";
}

const KIND_WORDS: Readonly<Record<string, string>> = { room: "Room (wall and rack)", pole: "Pole enclosure", outdoor: "Outdoor enclosure" };

/** Room, pole enclosure or outdoor enclosure: a pole or outdoor one draws its enclosure on Section G (bughunt 14). */
function kindRow(document: PlotDocument, closet: Closet, who: string, edit: boolean): string {
  const kind = (document.closets ?? []).find((item) => item.id === closet.id)?.kind ?? "room";
  const options = Object.entries(KIND_WORDS).map(([value, words]) => `<option value="${value}" ${value === kind ? "selected" : ""}>${esc(words)}</option>`).join("");
  const hint = kind === "room" ? "" : `<p class="ty-hint clo-inside-hint">${esc(kind === "pole" ? "Section G draws the NetWay pole switch with a surge protector for each camera." : "Section G draws a NEMA 4X box with its switch, power supply and surge protectors.")}</p>`;
  return `<div class="clo-row"><span class="clo-cap">Kind</span><span class="pp-select"><select ${who} data-cl-field="kind" data-cl-key="${esc(closet.id)}-kind" aria-label="What kind of closet" ${edit ? "" : "disabled"}>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></div>${hint}`;
}

/**
 * "Place: not known yet (verify in field)", for a closet no plan shows: the request names none, or nobody has
 * seen it (Rahway). A closet on a plan has a place, so the row shows there only to clear an old mark.
 */
function placeRow(document: PlotDocument, closet: Closet, who: string, edit: boolean): string {
  const raw = (document.closets ?? []).find((item) => item.id === closet.id);
  const marked = raw?.verify === true;
  // A room that is a guess (EDC's "Assumption Per Seo", Amity Bethany): it may stand on a plan, so the row stays.
  const assumed = !marked && raw?.assumed === true;
  if (!marked && !assumed && raw && closetSpotsOf(raw).length > 0) return "";
  const now = marked ? "yes" : assumed ? "assumed" : "no";
  const options = [["no", "Known"], ["assumed", "Assumed: the room is a guess"], ["yes", "Not known yet (verify in field)"]].map(([value, words]) => `<option value="${value}" ${value === now ? "selected" : ""}>${esc(words!)}</option>`).join("");
  const hint = marked ? `<p class="ty-hint clo-inside-hint">The riser says verify in field, and its cables print TBD for length until a plan shows it.</p>` : assumed ? `<p class="ty-hint clo-inside-hint">The riser says assumed, and the Pending RFI Log asks to confirm the room.</p>` : "";
  return `<div class="clo-row"><span class="clo-cap">Place</span><span class="pp-select"><select ${who} data-cl-field="verify" data-cl-key="${esc(closet.id)}-verify" aria-label="Whether this closet's place is known" ${edit ? "" : "disabled"}>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></div>${hint}`;
}

function closetCard(document: PlotDocument, closet: Closet, edit: boolean, counts: Map<string, { all: number; hand: number }>, sheet: Sheet | null): string {
  const plan = closetPlanOf(document);
  const main = plan.mainId === closet.id;
  const who = `data-cl-closet="${esc(closet.id)}"`;
  const count = counts.get(closet.id) ?? { all: 0, hand: 0 };
  const facts = `${count.all} Block${count.all === 1 ? "" : "s"} run here${count.hand ? `, ${count.hand} sent by hand` : ""}`;
  return `<div class="clo-card" role="group" aria-label="${esc(closetLabel(closet))}">
      <div class="clo-row clo-head">
        ${input(`${closet.id}-name`, closet.name, "Closet name", `${who} data-cl-field="name"`, edit)}
        <button type="button" class="p-btn ${main ? "" : "is-ghost"} clo-main" data-cl-main="${esc(closet.id)}" aria-pressed="${main}" ${edit ? "" : "disabled"} title="${main ? "The main closet. Backbone cables run here." : "Make this the main closet"}">${main ? "Main" : "Make main"}</button>
        <button type="button" class="p-btn is-icon" data-cl-delete="${esc(closet.id)}" aria-label="${esc(`Delete ${closet.name}`)}" ${edit ? "" : "disabled"}>${icon("trash", 16)}</button>
      </div>
      <div class="clo-row clo-grid">
        <span class="clo-cap">Room</span><span class="clo-cap">Floor</span><span class="clo-cap">Building</span>
        ${input(`${closet.id}-room`, closet.room, "Room number off the plan, like 120", `${who} data-cl-field="room" placeholder="Like 120"`, edit)}
        ${input(`${closet.id}-floor`, floorLabel(closet.buildingFloor), "Floor", `${who} data-cl-field="floor"`, edit)}
        ${input(`${closet.id}-building`, closet.building, "Building", `${who} data-cl-field="building" placeholder="Main"`, edit)}
      </div>
      ${kindRow(document, closet, who, edit)}
      ${placeRow(document, closet, who, edit)}
      <div class="clo-row"><span class="clo-cap">Inside</span>${input(`${closet.id}-contents`, closet.contents.join(", "), "What is inside, separated by commas", `${who} data-cl-field="contents" title="The words the riser prints in this closet's box. PP is the patch panel and C6 its cable. SW is the switch; By Others means someone else supplies it."`, edit)}</div>
      <p class="ty-hint clo-inside-hint">${esc(insideWords(closet.contents))}</p>
      <p class="clo-facts">${esc(facts)} · ${esc(floorName(closet.buildingFloor, closet.building ? buildingName(closet.building) : ""))}</p>
      ${spotRow(document, closet, sheet, edit)}
      ${landAllRow(document, closet, edit)}
      ${backboneRows(document, closet, edit)}
    </div>`;
}

export function renderClosetsPaneHtml(document: PlotDocument, sheet: Sheet | null, edit: boolean): string {
  rememberLinksDocument(document);
  const plan = closetPlanOf(document);
  const counts = new Map<string, { all: number; hand: number }>();
  for (const device of document.devices) {
    const home = deviceHome(document, device);
    if (!home) continue;
    const count = counts.get(home.closet.id) ?? { all: 0, hand: 0 };
    counts.set(home.closet.id, { all: count.all + 1, hand: count.hand + (home.reason === "override" ? 1 : 0) });
  }
  const model = plan.closets.length > 0 ? buildRiserModel(document) : null;
  return `<div class="clo-pane" data-closets-pane>
      ${statusHtml(document)}
      <div class="clo-list">${plan.closets.map((closet) => closetCard(document, closet, edit, counts, sheet)).join("")}</div>
      <div class="pp-actions"><button type="button" class="p-btn" data-cl-add ${edit ? "" : "disabled"}>${icon("plus", 14)}Add closet${sheet ? ` on ${esc(floorName(sheet.buildingFloor))}` : ""}</button></div>
      ${selectionHtml(document, edit, selectedDeviceIds(document.selection))}
      ${model ? floorsHtml(document, model, edit) : ""}
      ${plan.closets.length > 0 ? systemsHtml(document, edit) : ""}
      ${sheetsHtml(document, edit)}
    </div>`;
}

export { RISER_SYSTEMS, RISER_SYSTEM_LABELS };
