import type { PlotAction, PlotDocument } from "./model.ts";
import { allSheets, drawingNumber } from "./sheet.ts";
import { tableSpec } from "./tables/index.ts";
import { RISER_SYSTEM_LABELS, type RiserSystem } from "./closets.ts";
import { floorName } from "./riser/riser-words.ts";
import { CABLE_ROUNDING_WORDS } from "./pathways.ts";
import { heightKind, mountWords, refWords } from "./mounting-heights.ts";
import { pageOutOfDate } from "./recipes/out-of-date.ts";
import { panelAddedKey } from "./panel-layout/hand.ts";
import { buildRiserModel } from "./riser/riser-model.ts";

/**
 * UI audit 37 (ROUND-36 Left 2 and 3): these steps read as code, named from
 * the action ("Place Sheet Table", "Set Main Closet"), or named both ways
 * ("Put Sheet in or out of the set", "Hide or show board"). Each now says what
 * changed and which way: "Place the Camera Schedule on B01", "Resize the
 * Camera Schedule on B01", "Make MDF the main closet", "Take B01 out of the
 * set", "Hide board B on ACP-1". Null keeps the action's own label.
 */
export function plainStepName(action: PlotAction, before: PlotDocument, next: PlotDocument): string | null {
  const sheetIn = (document: PlotDocument, id: string) => allSheets(document).find((sheet) => sheet.id === id);
  const pages = (ids: readonly string[]): string => (ids.length === 1 ? drawingNumber(ids[0]!) : `${ids.length} pages`);
  switch (action.type) {
    case "placeSheetTable":
      return `Place the ${tableSpec(action.kind).title} on ${drawingNumber(action.sheetId)}`;
    case "moveSheetTable": {
      const was = sheetIn(before, action.sheetId)?.sheetTable;
      const now = sheetIn(next, action.sheetId)?.sheetTable;
      if (!was || !now) return null;
      const resized = was.widthIn !== now.widthIn || was.heightIn !== now.heightIn;
      return `${resized ? "Resize" : "Move"} the ${tableSpec(now.kind).title} on ${drawingNumber(action.sheetId)}`;
    }
    case "putScheduleOnSheets": {
      const had = new Set(allSheets(before).map((sheet) => sheet.id));
      const made = allSheets(next).filter((sheet) => !had.has(sheet.id)).map((sheet) => drawingNumber(sheet.id));
      const title = tableSpec(action.kind).title;
      return made.length ? `Put the ${title} on ${made.join(", ")}` : `Put the ${title} on Pages`;
    }
    case "lockPages": {
      const revision = action.revision?.trim();
      return `Lock ${pages(action.sheetIds)}${revision ? ` for Revision ${revision}` : ""}`;
    }
    case "updatePages": {
      // The page's card says Update when the job has moved on, and Unlock when it has not.
      const one = action.sheetIds.length === 1 ? sheetIn(before, action.sheetIds[0]!) : undefined;
      return `${one && pageOutOfDate(before, one) ? "Update" : "Unlock"} ${pages(action.sheetIds)}`;
    }
    case "detachPage":
      return `Detach ${drawingNumber(action.sheetId)}`;
    case "duplicatePage":
      return `Duplicate ${drawingNumber(action.sheetId)}`;
    case "setSheetInSet":
      return action.inSet ? `Put ${drawingNumber(action.sheetId)} in the set` : `Take ${drawingNumber(action.sheetId)} out of the set`;
    case "editTitleBlockField":
      return action.edit.field === "forRecord" ? `Turn For Record ${action.edit.value ? "on" : "off"}` : null;
    case "setMainCloset": {
      const closet = (before.closets ?? []).find((item) => item.id === action.closetId);
      return closet?.name.trim() ? `Make ${closet.name.trim()} the main closet` : null;
    }
    case "setFloorRule": {
      const floor = floorName(action.buildingFloor, action.building?.trim() ?? "");
      if (!action.closetId) return `Send ${floor} back to the nearest closet`;
      const closet = (before.closets ?? []).find((item) => item.id === action.closetId);
      return closet?.name.trim() ? `Send ${floor} to ${closet.name.trim()}` : null;
    }
    case "setRiserStatuses":
      return "Change which Devices the riser shows";
    case "setRiserSystems": {
      const was = new Set<RiserSystem>(before.riser?.hiddenSystems ?? []);
      const now = new Set<RiserSystem>(action.hidden);
      const hid = [...now].filter((system) => !was.has(system));
      const showed = [...was].filter((system) => !now.has(system));
      if (hid.length + showed.length !== 1) return "Change what the riser shows";
      return hid.length ? `Hide ${RISER_SYSTEM_LABELS[hid[0]!]} on the riser` : `Show ${RISER_SYSTEM_LABELS[showed[0]!]} on the riser`;
    }
    case "setLicenseYears": {
      // A system on its own term says so: "Buy 3-year Verkada licenses, 5-year intercom licenses" (Paterson gap 3).
      const own = (["door", "intercom"] as const).flatMap((system) => (action[system] === undefined ? [] : [action[system] ? `${action[system]}-year ${system} licenses` : `${system} licenses at the job's term`]));
      if (!action.years) return own.length ? `Buy ${own.join(", ")}` : "Change the Verkada licenses";
      return [`Buy ${action.years}-year Verkada licenses`, ...own].join(", ");
    }
    case "setFireAlarmTieIn":
      return action.tie === "yes" ? "Tie the access control into the fire alarm" : action.tie === "no" ? "Leave the fire alarm tie-in out" : "Let the doors decide the fire alarm tie-in";
    case "setDeskStations":
      return action.mode === "off" ? "Buy no desk stations for the intercoms" : action.mode === "on" ? "Buy a desk station for each site's intercoms" : "Buy desk stations for school intercoms";
    case "setCableRounding": {
      const words = CABLE_ROUNDING_WORDS[action.rounding];
      return `Round cable lengths ${words[0]!.toLowerCase()}${words.slice(1)}`;
    }
    case "setMountingHeight": {
      const item = heightKind(action.kind);
      if (!item) return null;
      // "Above the floor" goes without saying; a height off the door frame or the ceiling says so.
      const ref = action.ref ?? item.mount.ref ?? "floor";
      return `Set the ${item.name} to ${action.heightIn} in${ref === "floor" ? "" : ` ${refWords(item, ref)}`}`;
    }
    case "resetMountingHeight": {
      // UI audit 38 (ROUND-37 Left 4): the reset button's own words, "Put the card reader back on 42 in".
      // "Above the floor" goes without saying, as in the Set step above.
      const item = heightKind(action.kind);
      if (!item) return null;
      return `Put the ${item.name} back on ${mountWords(item.mount, item.to).replace(/ above the floor$/, "")}`;
    }
    case "setSheetBuilding": {
      const building = action.building.trim();
      const page = drawingNumber(action.sheetId);
      return building ? `Set ${page}'s building to ${building}` : `Clear ${page}'s building`;
    }
    case "moveRiserLabel":
      return riserLabelStep(before, action.key);
    case "moveRiserLabels":
      return action.moves.length === 1 ? riserLabelStep(before, action.moves[0]!.key) : `Move ${action.moves.length} riser labels`;
    case "setRiserLabelWords": {
      const step = riserLabelStep(before, action.key);
      return step.replace(/^Move (the|a) /, "Retype $1 ");
    }
    case "placeRiserCloset":
    case "moveRiserCloset": {
      const name = (before.closets ?? []).find((closet) => closet.id === action.closetId)?.name;
      return name ? `Move ${name} on the riser` : "Move a closet on the riser";
    }
    case "resetRiserLabels":
      return "Put the riser labels back";
    case "setPanelBoard": {
      const wanted = action.panelId.trim().toUpperCase();
      const panel = before.devices.find((device) => device.id === action.panelId || device.name.toUpperCase() === wanted);
      const name = panel?.name ?? action.panelId;
      const letter = action.position.trim().toUpperCase();
      // Hiding a board he added takes it out, as the panel's pick says ("Take out").
      const key = panel ? panelAddedKey(panel.id) : "";
      const tookOut = action.hidden && JSON.stringify(before.overrides?.[key]) !== JSON.stringify(next.overrides?.[key]);
      return `${tookOut ? "Take out" : action.hidden ? "Hide" : "Show"} board ${letter} on ${name}`;
    }
    default:
      return null;
  }
}

/** "Move the To Cameras (Typ. of 4) label on the riser": the label's own first line. */
function riserLabelStep(document: PlotDocument, key: string): string {
  let head = "";
  try {
    head = buildRiserModel(document).groups.find((group) => group.key === key)?.head ?? "";
  } catch {
    head = "";
  }
  const words = head.trim().replace(/:$/, "");
  return words ? `Move the ${words} label on the riser` : "Move a label on the riser";
}
