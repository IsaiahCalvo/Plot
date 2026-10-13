import type { PlotAction, PlotDocument } from "../document/model.ts";
import { DeviceLinkError, parseCableText } from "../document/device-links.ts";
import { linkDeviceIds } from "./typical-fields.ts";

/**
 * The Cable field for several picked Devices of one kind (bughunt 21
 * follow-up): what he types goes to all of them, one undo step. The rail
 * keeps the job it last drew, to read the job's cable codes.
 */

let shown: PlotDocument | null = null;

export function rememberCableDocument(document: PlotDocument): void {
  shown = document;
}

export function groupCableAction(field: HTMLInputElement | HTMLTextAreaElement): { action: PlotAction; done: string } | string | null {
  const deviceIds = linkDeviceIds(field);
  if (!shown || deviceIds.length === 0) return null;
  const text = field.value.trim();
  const who = `${deviceIds.length} Devices`;
  if (/^(default|auto)$/i.test(text)) return { action: { type: "setDeviceCable", deviceIds, value: "default" }, done: `${who} take their Typical's cable` };
  try {
    const value = parseCableText(text, shown.cableTypes);
    return { action: { type: "setDeviceCable", deviceIds, value }, done: text ? `Cable set on ${who}` : `Cable left blank on ${who}` };
  } catch (error) {
    if (error instanceof DeviceLinkError) return error.message;
    throw error;
  }
}
