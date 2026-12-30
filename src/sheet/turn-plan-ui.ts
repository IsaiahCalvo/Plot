import { planTurnRefusal, turnedPdfBytes, type PlanTurn } from "../document/turn-plan.ts";
import { decodeUnderlayBytes, encodeUnderlayBytes } from "../document/underlay.ts";
import { editDesk } from "./edit-command.ts";
import { editHost } from "./edit-spec.ts";
import { keepKeysOn } from "../shell/keep-keys.ts";

/**
 * Rotate plan 90° on the desk (Davion gap 24, turn-plan.ts): the plan's
 * right-click menu and the Floor plan section of More. A PDF page turns by its
 * /Rotate entry (pdf-lib), a picture on a canvas, then one undo step turns it and everything on it.
 */

/** The picture's bytes turned by quarters, in the format it came in. */
export async function turnedPictureBytes(source: { readonly bytesBase64: string; readonly mimeType: string }, deg: number): Promise<string> {
  const mime = source.mimeType === "image/jpeg" ? "image/jpeg" : "image/png";
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(decodeUnderlayBytes(source.bytesBase64))], { type: source.mimeType }));
  try {
    const canvas = document.createElement("canvas");
    const upright = deg % 180 === 0;
    canvas.width = upright ? bitmap.width : bitmap.height;
    canvas.height = upright ? bitmap.height : bitmap.width;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas is unavailable");
    context.translate(canvas.width / 2, canvas.height / 2);
    context.rotate((deg * Math.PI) / 180);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, 0.95));
    if (blob?.type !== mime) throw new Error("Encoding failed");
    return encodeUnderlayBytes(new Uint8Array(await blob.arrayBuffer()));
  } finally {
    bitmap.close();
  }
}

let busy = false;

/** Why the plan on the open Sheet cannot turn, or null. */
export function turnPlanBlocked(): string | null {
  const d = editDesk();
  return d ? planTurnRefusal(d.sheet, true) : "Open a Page first";
}

export async function turnPlan(deg: PlanTurn): Promise<void> {
  const d = editDesk();
  const blocked = turnPlanBlocked();
  if (!d || blocked) {
    editHost.peek()?.say(blocked ?? "Open a Page first", "error");
    return;
  }
  if (busy) return;
  busy = true;
  const sheetId = d.sheet.id;
  const underlay = d.sheet.viewport.underlay!;
  try {
    const bytesBase64 = await (underlay.source.kind === "pdf" ? turnedPdfBytes(underlay, deg) : turnedPictureBytes(underlay.source, deg));
    // Clean scan keeps the picture as scanned: it turns too, or "As scanned" put it back lying the old way, squeezed into the turned box.
    const scan = underlay.source.asScanned;
    const scanBase64 = scan ? await turnedPictureBytes(scan, deg) : null;
    // He may have changed Sheets or replaced the plan while the page turned: then nothing happens.
    const now = editDesk();
    if (!now || now.sheet.id !== sheetId || now.sheet.viewport.underlay?.source.bytesBase64 !== underlay.source.bytesBase64) return;
    editHost.peek()?.run({ type: "turnPlan", sheetId, deg, bytesBase64, ...(scanBase64 ? { scanBase64 } : {}), fit: true }, deg === 90 ? "Rotated the plan 90° right" : "Rotated the plan 90° left");
  } catch {
    editHost.peek()?.say(underlay.source.kind === "pdf" ? "Plot couldn't turn this PDF page. Turn it in the PDF and replace the plan." : "Plot couldn't turn this picture. Turn it in a picture app and replace the plan.", "error");
  } finally {
    busy = false;
  }
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-turn-plan]:not(:disabled)") : null;
  if (!target) return;
  event.preventDefault();
  // Pressed by key, the button keeps the keys through the turn's paint, so Enter again turns it again:
  // they went to the plan, and a second Enter did nothing (round four, fault 92). The page turns a moment
  // after the press, so the watch runs longer than a plain button's.
  if (event.detail === 0) keepKeysOn(`[data-turn-plan="${CSS.escape(target.dataset.turnPlan ?? "")}"]`, 400);
  void turnPlan(target.dataset.turnPlan === "-90" ? -90 : 90);
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotTurnPlan) {
    marks.__plotTurnPlan = true;
    window.addEventListener("click", onClick);
  }
}
