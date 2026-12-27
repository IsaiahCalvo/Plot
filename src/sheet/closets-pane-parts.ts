import { riserLabelOffsets } from "../document/overrides.ts";
import { deviceHome, floorHome } from "../document/closet-homes.ts";
import { closetLabelIn, closetPlanOf, RISER_SYSTEM_LABELS, RISER_SYSTEMS, sameBuilding } from "../document/closets.ts";
import type { PlotDocument } from "../document/model.ts";
import { riserSystemsOnJob, type RiserModel } from "../document/riser/riser-model.ts";
import { buildingName } from "../document/riser/riser-pages.ts";
import { floorName } from "../document/riser/riser-words.ts";
import { drawingNumber } from "../document/sheet.ts";
import { CARET, closetOptions, input } from "./closets-pane.ts";
import { esc } from "./typicals-pane.ts";

/** The Closets panel's lower parts: selected Devices, floor rules, the riser filter, buildings. */

const HOME_WORDS = { override: "sent by hand", floor: "floor rule", nearest: "nearest closet", main: "main closet" } as const;

export function selectionHtml(document: PlotDocument, edit: boolean, ids: readonly string[]): string {
  const plan = closetPlanOf(document);
  if (plan.closets.length === 0 || ids.length === 0) {
    return plan.closets.length > 1 ? `<p class="ty-hint">Select Blocks on a plan to send them to another closet.</p>` : "";
  }
  const devices = document.devices.filter((device) => ids.includes(device.id));
  const homes = devices.map((device) => deviceHome(document, device));
  const same = homes.every((home) => home?.closet.id === homes[0]?.closet.id);
  const hand = homes.filter((home) => home?.reason === "override").length;
  const now = same && homes[0] ? `${closetLabelIn(homes[0].closet, plan.closets)} (${HOME_WORDS[homes[0].reason]})` : "more than one closet";
  const label = devices.length === 1 ? devices[0]!.name : `${devices.length} Blocks`;
  return `<div class="ty-section clo-section" role="group" aria-label="Selected Blocks">
      <p class="p-group">Selected: ${esc(label)}</p>
      <p class="clo-facts">Runs to ${esc(now)}.</p>
      <div class="clo-row">
        <span class="pp-select"><select data-cl-send aria-label="Send the selected Blocks to" ${edit ? "" : "disabled"}>${closetOptions(plan.closets, null, "Send to…")}</select>${CARET}</span>
        <button type="button" class="p-btn is-ghost" data-cl-clear ${edit && hand > 0 ? "" : "disabled"}>Use floor rule</button>
      </div>
    </div>`;
}

/** Each floor's closet: the rule he set, or the nearest closet Plot picks. */
export function floorsHtml(document: PlotDocument, model: RiserModel, edit: boolean): string {
  const plan = closetPlanOf(document);
  const campus = model.buildings.length > 1;
  const rows = model.buildings.flatMap((building) =>
    [...building.floors].reverse().map((floor) => {
      const rule = plan.floorRules.find((item) => sameBuilding(item.building, building.name) && item.buildingFloor === floor);
      const auto = floorHome({ ...plan, floorRules: [] }, building.name, floor);
      // "Nearest (MDF)" read as if the whole floor went to the MDF (bughunt 21). With two closets on the
      // floor each Device goes to the nearest one; with one, the choice names it.
      const onFloor = plan.closets.filter((closet) => sameBuilding(closet.building, building.name) && closet.buildingFloor === floor).length;
      const first = onFloor > 1 ? "Each Block to its nearest closet" : auto ? `Nearest closet: ${closetLabelIn(auto.closet, plan.closets)}` : "Nearest closet";
      const key = `${building.name}|${floor}`;
      const name = floorName(floor, campus ? buildingName(building.name) : "");
      return `<div class="clo-floor-row">
          <span class="clo-floor-name">${esc(name)}</span>
          <span class="pp-select"><select data-cl-floor="${esc(key)}" data-cl-key="floor-${esc(key)}" aria-label="${esc(`${name} runs to`)}" ${edit ? "" : "disabled"}>${closetOptions(plan.closets, rule?.closetId ?? null, first)}</select>${CARET}</span>
        </div>`;
    }),
  );
  return `<div class="ty-section clo-section" role="group" aria-label="Floors">
      <p class="p-group">Floors run to</p>
      ${rows.join("")}
    </div>`;
}

export function systemsHtml(document: PlotDocument, edit: boolean): string {
  const hidden = new Set(closetPlanOf(document).hiddenSystems);
  // Only the systems this job has on its riser, and any hidden ones, so each box changes the riser.
  const onJob = new Set(riserSystemsOnJob(document));
  const boxes = RISER_SYSTEMS.filter((system) => onJob.has(system) || hidden.has(system)).map((system) => `<label class="p-check clo-check"><input type="checkbox" data-cl-system="${system}" ${hidden.has(system) ? "" : "checked"} ${edit ? "" : "disabled"} /><span>${esc(RISER_SYSTEM_LABELS[system])}</span></label>`);
  const moved = Object.keys(riserLabelOffsets(document)).length;
  const reset = moved > 0
    ? `<button type="button" class="p-btn is-ghost clo-bb-add" data-cl-labels-reset ${edit ? "" : "disabled"}>Put ${moved === 1 ? "the moved label" : `all ${moved} moved labels`} back</button>`
    : `<p class="ty-hint">Drag a label on the riser to clear room for it.</p>`;
  return `<div class="ty-section clo-section" role="group" aria-label="Riser shows">
      <p class="p-group">Riser shows</p>
      <div class="clo-checks">${boxes.join("")}</div>
      ${reset}
    </div>`;
}

/** Each building typed draws the panel again, so the fold keeps the way he left it (typicals-pane.ts does the same). */
export const campusFold = { open: false };

/** Which building each plan Sheet is in. Blank on a one-building job. */
export function sheetsHtml(document: PlotDocument, edit: boolean): string {
  const plans = document.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.kind === "plan" && document.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id));
  if (plans.length === 0) return "";
  const rows = plans.map((sheet) => `<div class="clo-floor-row">
      <span class="clo-floor-name">${esc(drawingNumber(sheet.id))} · ${esc(floorName(sheet.buildingFloor))}</span>
      ${input(`sheet-${sheet.id}`, sheet.building ?? "", `Building for ${drawingNumber(sheet.id)}`, `data-cl-sheet="${esc(sheet.id)}" placeholder="Main"`, edit)}
    </div>`);
  return `<details class="ty-section p-disclosure clo-section" data-cl-campus ${campusFold.open ? "open" : ""}>
      <summary>Buildings on a campus</summary>
      <p class="ty-hint">Name the building each plan is in. Plot then draws one riser per building and a backbone page between them.</p>
      ${rows.join("")}
    </details>`;
}
