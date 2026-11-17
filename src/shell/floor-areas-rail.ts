import { floorAreasOf } from "../document/floor-areas.ts";
import { areaLabel, devicesInArea } from "../document/floor-area-edit.ts";
import { floorLabel } from "../document/floor-label.ts";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, type Sheet } from "../document/sheet.ts";
import { pickedFloorArea } from "../sheet/floor-area-layer.ts";
import { icon } from "./icons.ts";
import { ppKit } from "./selection-panel.ts";

/**
 * Floors on this Page in the right rail (KAL-719): one box of fields per floor area, Floor, Building and Name, a
 * count of the Devices in it and a button to take it off, then Draw a floor area. A row picks its area on the plan,
 * and the area picked on the plan shows its row picked. Each field is one undo step (selection-panel.ts area-*).
 */

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

export function floorAreasRailHtml(document: PlotDocument, sheet: Sheet): string {
  if (sheet.kind !== "plan") return "";
  const { row, input, esc, section, canEdit } = ppKit;
  const off = canEdit() ? "" : "disabled";
  const areas = floorAreasOf(sheet);
  const picked = pickedFloorArea();
  const names = [...new Set([...allSheets(document).map((item) => item.building ?? ""), ...(document.closets ?? []).map((closet) => closet.building ?? ""), ...areas.map((area) => area.building ?? "")].map((name) => name.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const list = `<datalist id="fa-building-names">${names.map((name) => `<option value="${esc(name)}"></option>`).join("")}</datalist>`;
  const rows = areas
    .map((area, index) => {
      const who = `data-sheet-id="${esc(sheet.id)}" data-area-id="${esc(area.id)}"`;
      const count = devicesInArea(document.devices, sheet, area);
      const title = `Area ${index + 1}`;
      const head = `<div class="fa-head"><span class="fa-title">${esc(title)}</span><span class="fa-count">${esc(plural(count, "Device"))}</span><button type="button" class="fa-remove" data-floor-area-remove="${esc(area.id)}" aria-label="Remove ${esc(title)}, ${esc(areaLabel(area))}" title="Remove this area. Its Devices take the Page's floor." ${off}>${icon("trash", 14)}</button></div>`;
      const fields =
        row("Floor", input({ edit: "area-floor", kind: "floor", value: floorLabel(area.buildingFloor), label: `${title} floor`, data: who })) +
        row("Building", input({ edit: "area-building", value: area.building ?? "", label: `${title} building`, placeholder: sheet.building?.trim() || "Same as the Page", data: `${who} list="fa-building-names"` })) +
        row("Name", input({ edit: "area-name", value: area.name ?? "", label: `${title} name`, placeholder: "Basement Floor Plan", data: who }));
      const view = area.viewId ? `<p class="pp-note">This area follows its view. Move the view to move it.</p>` : "";
      return `<div class="fa-row${area.id === picked ? " is-picked" : ""}" data-floor-area-row="${esc(area.id)}">${head}${fields}${view}</div>`;
    })
    .join("");
  const note = areas.length
    ? `<p class="pp-note">Double-click the plan, then drag an area's tag to move it or its corners to resize it.</p>`
    : `<p class="pp-note">One Page can show several floor plans. Draw a box round each one, and the Devices in it take its floor.</p>`;
  const draw = `<div class="pp-actions"><button type="button" class="pp-btn" data-floor-area-draw ${off}>${icon("zone", 14)}Draw a floor area</button></div>`;
  return `<div data-floor-areas>${section("floor-areas", "Floors on this Page", `${rows}${note}${draw}${list}`)}</div>`;
}
