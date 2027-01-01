import type { PlotDocument } from "../document/model.ts";
import { selectionItems } from "../document/select.ts";
import { drawingNumber, type Sheet } from "../document/sheet.ts";
import { markDate, markPerson } from "../sheet/mark-who.ts";
import { selection } from "./contracts.ts";
import { shapeWord } from "./selection-panel.ts";

/**
 * The Properties panel's title, Survey's (SelectionPropertiesPanel.jsx,
 * KAL-1001): what is picked, its kind, who drew it and when. With nothing
 * picked it is the open Page.
 */
export function propsTitleOf(document: PlotDocument, sheet: Sheet | null): { readonly title: string; readonly lines: readonly string[]; readonly picked: boolean } {
  const items = selectionItems(selection.get() ?? document.selection);
  if (!sheet || items.length === 0) {
    return { title: sheet ? `${drawingNumber(sheet.id)} ${sheet.name}`.trim() : "No Page open", lines: [], picked: false };
  }
  const blocks = items.filter((item) => item.kind === "device").length;
  const many = items.length === 1 ? "" : "s";
  const what = blocks === items.length ? `block${many}` : blocks === 0 ? `annotation${many}` : "items";
  const title = `${items.length} ${what} selected`;
  if (blocks > 0) return { title, lines: items.length === 1 ? [document.devices.find((device) => device.id === items[0]!.id)?.name ?? ""].filter(Boolean) : [], picked: true };
  const ids = new Set(items.map((item) => item.id));
  const shapes = sheet.shapes.filter((shape) => ids.has(shape.id));
  const words = [...new Set(shapes.map(shapeWord))];
  const lone = shapes.length === 1 && items.length === 1 ? shapes[0]! : null;
  const who = lone && (lone.by !== undefined || lone.at !== undefined) ? [markPerson(lone), markDate(lone.at)].filter(Boolean).join(" · ") : "";
  return { title, lines: [words.length === 1 ? words[0]! : words.length > 1 ? "Different kinds" : "", who].filter(Boolean), picked: true };
}
