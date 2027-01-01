import type { PlotDocument } from "../document/model.ts";
import type { Sheet } from "../document/sheet.ts";

/**
 * A plan Sheet with nothing on it yet: no Devices, no Shapes. Only a plan
 * takes Devices, so a wall layout (G), a panel layout (H) or a riser never
 * opens the Blocks (bughunt 2, finding 17).
 */
export function opensStencil(document: Pick<PlotDocument, "devices">, sheet: Sheet): boolean {
  if (sheet.kind !== "plan") return false;
  const devices = document.devices.some((device) => device.placement.kind === "placed" && device.placement.sheetId === sheet.id);
  return !devices && sheet.shapes.length === 0;
}
