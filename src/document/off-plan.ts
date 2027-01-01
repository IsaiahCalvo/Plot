import type { Device } from "./device.ts";
import type { PlotDocument } from "./model.ts";
import { allSheets, drawingNumber, viewportBoxInches } from "./sheet.ts";

const round = (value: number) => Math.round(value * 100) / 100;

/**
 * Devices a step put past their plan's frame, a line for each Sheet. They print nowhere there, and the Schedules and the
 * Bill of Materials still count them (KAL-973: `device move --to 9000,1` replied ok, and so did `job check`).
 */
export function putOffPlan(before: PlotDocument, after: PlotDocument): string[] {
  const was = new Map(before.devices.map((device) => [device.id, device.placement]));
  const moved = after.devices.filter((device) => device.placement !== was.get(device.id));
  return allSheets(after).flatMap((sheet) => {
    const { w, h } = viewportBoxInches(sheet);
    const off = moved.filter(({ placement: at }: Device) => at.kind === "placed" && at.sheetId === sheet.id && !(at.xIn >= 0 && at.yIn >= 0 && at.xIn <= w && at.yIn <= h));
    if (off.length === 0) return [];
    const names = off.slice(0, 6).map((device) => device.name).join(", ") + (off.length > 6 ? ` and ${off.length - 6} more` : "");
    return [`${names} ${off.length === 1 ? "is" : "are"} off ${drawingNumber(sheet.id)}, so ${off.length === 1 ? "it prints" : "they print"} on no plan. The plan runs from 0 to ${round(w)} across and 0 to ${round(h)} down.`];
  });
}
