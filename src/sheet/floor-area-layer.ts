import "../styles/floor-areas.css";
import { areaBox, floorAreasOf } from "../document/floor-areas.ts";
import { areaLabel } from "../document/floor-area-edit.ts";
import type { Sheet } from "../document/sheet.ts";
import { kitHandlesHtml } from "./kit-html.ts";

/**
 * Floor areas on the desk (KAL-719; floor-areas.ts): a dashed box over each part of the plan that shows another
 * floor, with a tag at its top left that names the floor ("Level P1", "Floor 2, Burke"). Desk only, never printed.
 * It sits in the plan's world, so Viewport mode's camera moves it with the plan. In Viewport mode the tag and the
 * edges pick and drag it, and a picked one shows the box kit's grabbers to resize it (floor-area-bind.ts). The
 * inside never takes a press, so the Devices and the plan under it work as before. In Sheet mode it only shows.
 */

let pickedId: string | null = null;

export function pickedFloorArea(): string | null {
  return pickedId;
}

export function pickFloorArea(id: string | null): void {
  pickedId = id;
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const SIDES = ["top", "right", "bottom", "left"] as const;

export function renderFloorAreaLayerHtml(input: { sheet: Sheet; pxPerIn: number }): string {
  const { sheet, pxPerIn: px } = input;
  const areas = sheet.kind === "plan" ? floorAreasOf(sheet) : [];
  if (areas.length === 0) return "";
  const body = areas
    .map((area, index) => {
      const box = areaBox(sheet, area);
      if (!(box.widthIn > 0 && box.heightIn > 0)) return "";
      const picked = area.id === pickedId;
      const fixed = Boolean(area.viewId);
      const id = esc(area.id);
      const label = areaLabel(area);
      const grab = fixed ? "" : ` data-floor-area-grab="${id}"`;
      const sides = SIDES.map((side) => `<span class="floor-area-side is-${side}"${grab} data-floor-area-pick="${id}" aria-hidden="true"></span>`).join("");
      const handles = picked && !fixed ? kitHandlesHtml((handle) => `data-floor-area-resize="${handle}" data-floor-area-id="${id}"`, "floor-area-handle") : "";
      return (
        `<div class="floor-area${picked ? " is-picked" : ""}${fixed ? " is-fixed" : ""}" data-floor-area="${id}" data-kit-box style="left:${box.xIn * px}px;top:${box.yIn * px}px;width:${box.widthIn * px}px;height:${box.heightIn * px}px">` +
        sides +
        `<button type="button" class="floor-area-tag"${grab} data-floor-area-pick="${id}" aria-pressed="${picked}" aria-label="Floor area ${index + 1}: ${esc(label)}">${esc(label)}</button>` +
        handles +
        `</div>`
      );
    })
    .join("");
  return `<div class="floor-area-layer" data-floor-area-layer>${body}</div>`;
}
