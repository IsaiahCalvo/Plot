import { saveState } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";
import { tagFieldEdit } from "../shell/tag-field.ts";
import { editDesk, say } from "./edit-command.ts";
import { openTextEditor } from "./text-edit.ts";

/**
 * A Device's Tag typed over its label on the plan, as Rayon edits a label in
 * place. Double-click the Tag's words (Enter or F2 on one picked Block does
 * the same). It goes through the Block panel's own rename (tag-field.ts),
 * which is the Schedule's, so every rule still holds: no blank, no Tag another
 * Block in the job has, and cable tags follow. Enter or a click away keeps
 * it, Esc keeps it too (the text editor's rule); an emptied Tag asks for
 * Plot's own number back.
 */

/** Slack round a Tag's words, in screen px: they are small, and a double-click lands near, not on. */
const REACH_PX = 3;

function labelOf(deviceId: string): HTMLElement | null {
  const d = editDesk();
  const mark = d?.viewport.querySelector<HTMLElement>(`.device-mark[data-device-id="${CSS.escape(deviceId)}"]`);
  const label = mark?.querySelector<HTMLElement>(".device-label") ?? null;
  return label && !mark?.hasAttribute("data-tag-hidden") && label.offsetWidth > 0 ? label : null;
}

/** The Device whose Tag words are under the point, or null. */
export function tagAt(clientX: number, clientY: number): string | null {
  const d = editDesk();
  if (!d) return null;
  for (const label of d.viewport.querySelectorAll<HTMLElement>(".device-mark[data-device-id] .device-label")) {
    const box = label.getBoundingClientRect();
    if (box.width === 0) continue;
    const inside = clientX >= box.left - REACH_PX && clientX <= box.right + REACH_PX && clientY >= box.top - REACH_PX && clientY <= box.bottom + REACH_PX;
    if (inside) return label.closest<HTMLElement>(".device-mark")?.dataset.deviceId ?? null;
  }
  return null;
}

function commit(deviceId: string, typed: string): void {
  const d = editDesk();
  if (!d) return;
  const step = tagFieldEdit(d.document, deviceId, typed);
  if (step === null) return;
  if (typeof step === "string") return say(step, "error");
  const refused = panelAction.peek()?.(step.action, step.done, true);
  if (typeof refused === "string") say(refused, "error");
}

/** Opens the Tag of this Device for typing, over its label. False when it shows no label to type over. */
export function editDeviceTag(deviceId: string): boolean {
  const d = editDesk();
  const device = d?.document.devices.find((one) => one.id === deviceId);
  const label = labelOf(deviceId);
  if (!d || !device || !label) return false;
  if (saveState.get() === "readonly" || !panelAction.peek()) {
    say("This job is open read-only", "error");
    return true;
  }
  const box = label.getBoundingClientRect();
  // A bubble's box is the whole circle; the Tag is the words in its top half. Type at a readable size over its middle.
  const bubble = label.classList.contains("is-bubble");
  const fontPx = bubble ? 13 : Math.min(box.height * 0.8, 24);
  const top = bubble ? box.top + box.height / 2 - fontPx : box.top;
  return openTextEditor({
    box: { xIn: 0, yIn: 0, widthIn: 0, heightIn: 0 },
    screen: { left: box.left, top, width: box.width, height: bubble ? fontPx * 1.4 : box.height, fontPx, align: "left" },
    seed: device.name,
    label: "Tag",
    singleLine: true,
    onCommit: (text) => commit(deviceId, text),
    onEmpty: () => commit(deviceId, ""),
  });
}

/** A double-click on a Tag's words on the plan: true when it opened the Tag. */
export function editTagAt(clientX: number, clientY: number): boolean {
  const id = tagAt(clientX, clientY);
  return id ? editDeviceTag(id) : false;
}
