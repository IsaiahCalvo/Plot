import type { PlotDocument, Sheet } from "../document/model.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { boxPart, findBox, GRID_IN, type HandBox, type HandLayout } from "../document/hand-gear.ts";
import { addBoxActions, canPasteOn, copyBoxes, pasteActions, takeBoxes } from "./hand-gear-clip.ts";
import { floatBeside } from "../shell/float.ts";
import { sheetHost } from "./sheet-manage.ts";
import { bindHandGearDesk } from "./hand-gear-desk.ts";

/**
 * The picked box on a layout he draws himself, and its card (BUILD-PLAN
 * slice 18): its tag, who furnishes it, where it sits, Move to another
 * layout, and Delete. The pick lives here, not in the document, so it
 * survives a repaint and never becomes an undo step; the card is rebuilt
 * only when the box or the job changes, so typing a tag keeps its focus.
 */

export type HandPick = { readonly sheetId: string; readonly boxId: string };
let picked: HandPick | null = null;
/** The other boxes picked with it on the same Sheet (Visio: Shift+click, Ctrl+click, an area select, Ctrl+A). */
let group: string[] = [];

export const handPick = (): HandPick | null => picked;

/** Every box picked, the main one last. */
export function handPicks(): HandPick[] {
  return picked ? [...group.map((boxId) => ({ sheetId: picked!.sheetId, boxId })), picked] : [];
}

export function isHandPicked(sheetId: string, boxId: string): boolean {
  return Boolean(picked && picked.sheetId === sheetId && (picked.boxId === boxId || group.includes(boxId)));
}

/** The pick stands without its card: a box just dragged stays picked, as a moved Visio shape stays selected, with nothing over its neighbors. */
let cardShut = false;

/** Each picked box wears the pick outline, across repaints. */
function markPicks(): void {
  document.querySelectorAll("[data-hand-box].is-picked").forEach((one) => one.classList.remove("is-picked"));
  for (const one of handPicks()) document.querySelector(`[data-hand-sheet="${CSS.escape(one.sheetId)}"] [data-hand-box="${CSS.escape(one.boxId)}"]`)?.classList.add("is-picked");
}

export function setHandPick(next: HandPick | null, withCard = true): void {
  picked = next;
  group = [];
  cardShut = !withCard;
  markPicks();
  syncHandCard();
}

/** Shut the card before a step that picks new boxes, so the paint between never builds it again for the old pick. */
function shutCard(): void {
  cardShut = true;
  closeCard();
}

/** Pick several boxes on one Sheet; the last is the main one. None lets go. */
export function setHandPicks(sheetId: string, ids: readonly string[], withCard = false): void {
  const list = [...new Set(ids)];
  if (list.length === 0) return setHandPick(null);
  picked = { sheetId, boxId: list[list.length - 1]! };
  group = list.slice(0, -1);
  cardShut = !withCard;
  markPicks();
  syncHandCard();
}

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type HandSheet = Sheet & { handLayout: HandLayout };

export function handSheetOf(document: PlotDocument | null | undefined, id: string | null | undefined): HandSheet | null {
  if (!document || !id) return null;
  const sheet = allSheets(document).find((one) => one.id === id);
  return sheet?.handLayout ? (sheet as HandSheet) : null;
}

/** Where a box sits, in words. */
function placeWords(layout: HandLayout, box: HandBox): string {
  if (box.rack) {
    const rack = layout.boxes.find((one) => one.id === box.rack!.box);
    const n = boxPart(box)?.units ?? 1;
    return `In ${rack?.tag || "the rack"}, ${n > 1 ? `U${box.rack.u} to U${box.rack.u + n - 1}` : `U${box.rack.u}`}`;
  }
  return `${Math.round(box.xIn)} in from the left, ${Math.round(box.yIn)} in down`;
}

function cardHtml(document: PlotDocument, sheet: HandSheet, box: HandBox): string {
  const part = boxPart(box);
  const others = allSheets(document).filter((one) => one.id !== sheet.id && one.handLayout?.kind === sheet.handLayout.kind);
  const name = [part?.maker, part?.partNumber || part?.label].filter(Boolean).join(" ");
  const inside = sheet.handLayout.boxes.filter((one) => one.rack?.box === box.id).length;
  return `
    <p class="popover-head">${esc(box.tag || part?.label || "Box")}</p>
    <p class="hand-card-sub">${esc(name || part?.label || "")}</p>
    <p class="hand-card-sub">${esc(placeWords(sheet.handLayout, box))}${inside ? `. Holds ${inside} ${inside === 1 ? "box" : "boxes"}` : ""}</p>
    <label class="menu-field"><span>Tag</span><input data-hand-tag data-kind="name" type="text" maxlength="40" value="${esc(box.tag)}" placeholder="No tag" /></label>
    <label class="hand-card-check"><input data-hand-others type="checkbox" ${box.byOthers ? "checked" : ""} /><span>Furnished by others</span></label>
    ${others.length ? `<label class="menu-field"><span>Move to</span><span class="pp-select"><select data-hand-to aria-label="Move to another layout"><option value="">Pick a Sheet</option>${others.map((one) => `<option value="${esc(one.id)}">${esc(`${drawingNumber(one.id)} · ${one.titleBlock.drawingTitle || one.name}`)}</option>`).join("")}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label>` : ""}
    <p class="sheet-add-error" data-hand-error role="alert" hidden></p>
    <div class="sheet-add-actions"><button type="button" class="p-btn" data-hand-delete>Delete</button><button type="button" class="p-btn" data-hand-close>Done</button></div>`;
}

let card: HTMLElement | null = null;
let cardKey: readonly unknown[] = [];
let unfloat: (() => void) | null = null;

function closeCard(): void {
  const old = card;
  card = null;
  cardKey = [];
  unfloat?.();
  unfloat = null;
  // Removing it blurs the tag field, whose change can paint and close it again: take it out once.
  if (old?.isConnected) old.remove();
}

/** Run one step on the open job; a refusal shows on the card. */
export function runHand(actions: Parameters<NonNullable<ReturnType<typeof sheetHost.peek>>["run"]>[0], label: string, done: string, open?: string): boolean {
  const host = sheetHost.peek();
  return host ? host.run(actions, label, done, open ?? null) : false;
}

function bindCard(el: HTMLElement, sheet: HandSheet, box: HandBox): void {
  const tag = el.querySelector<HTMLInputElement>("[data-hand-tag]")!;
  let tried = box.tag;
  const commitTag = (): void => {
    // Enter then the blur's change: one try for one typed tag.
    if (!el.isConnected || tag.value.trim() === box.tag || tag.value.trim() === tried) return;
    tried = tag.value.trim();
    runHand([{ type: "editHandBox", sheetId: sheet.id, box: box.id, tag: tag.value }], "Change a box's tag", tag.value.trim() ? `Tagged it ${tag.value.trim()}` : "Took its tag off");
  };
  tag.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Enter") { event.preventDefault(); commitTag(); }
    if (event.key === "Escape") { tag.value = box.tag; tag.blur(); }
  });
  tag.addEventListener("change", commitTag);
  el.querySelector<HTMLInputElement>("[data-hand-others]")!.addEventListener("change", (event) => {
    const on = (event.target as HTMLInputElement).checked;
    runHand([{ type: "editHandBox", sheetId: sheet.id, box: box.id, byOthers: on }], "Change who furnishes a box", on ? `${box.tag || "It"} is furnished by others` : `${box.tag || "It"} is furnished by EDC`);
  });
  el.querySelector<HTMLSelectElement>("[data-hand-to]")?.addEventListener("change", (event) => {
    const to = (event.target as HTMLSelectElement).value;
    if (!to) return;
    picked = null;
    runHand([{ type: "moveHandBox", sheetId: sheet.id, box: box.id, toSheet: to }], `Move a box to ${drawingNumber(to)}`, `Moved ${box.tag || "the box"} to ${drawingNumber(to)}`, to);
  });
  el.querySelector("[data-hand-delete]")!.addEventListener("click", () => deletePicked());
  el.querySelector("[data-hand-close]")!.addEventListener("click", () => setHandPick(null));
}

/** The picked boxes that are still on their Sheet, the main one last. */
function pickedBoxes(): { sheet: HandSheet; boxes: HandBox[] } | null {
  const sheet = handSheetOf(sheetHost.peek()?.document(), picked?.sheetId);
  if (!sheet) return null;
  const boxes = handPicks().flatMap((one) => findBox(sheet.handLayout, one.boxId) ?? []);
  return boxes.length ? { sheet, boxes } : null;
}

const nameOf = (box: HandBox): string => box.tag || boxPart(box)?.label || "the box";

export function deletePicked(): void {
  const got = pickedBoxes();
  if (!got) return;
  const { sheet, boxes } = got;
  const gone = new Set(boxes.map((b) => b.id));
  const inside = sheet.handLayout.boxes.some((one) => one.rack && gone.has(one.rack.box) && !gone.has(one.id));
  picked = null;
  group = [];
  const words = boxes.length === 1 ? `Deleted ${nameOf(boxes[0]!)}` : `Deleted ${boxes.length} boxes`;
  runHand(boxes.map((b) => ({ type: "deleteHandBox" as const, sheetId: sheet.id, box: b.id })), boxes.length === 1 ? "Delete a box" : "Delete boxes", `${words}${inside ? ". Rack gear left out stays on the wall" : ""}. Ctrl+Z brings ${boxes.length === 1 ? "it" : "them"} back.`);
}

/**
 * Visio's Ctrl+D, "Duplicate the selected shape" (Microsoft, "Keyboard shortcuts for Visio"): a copy of
 * the picked boxes one grid step down and right (a box alone in a rack goes in that rack's first free U),
 * with the next tags; a rack keeps its gear. The copies are picked, as Visio picks the duplicate. One undo step.
 */
export function duplicatePicked(): boolean {
  const got = pickedBoxes();
  if (!got || sheetHost.peek()?.current() !== got.sheet.id) return false;
  const { sheet, boxes } = got;
  const taken = takeBoxes(sheet.handLayout, boxes.map((b) => b.id));
  if (!taken) return true;
  const step = GRID_IN[sheet.handLayout.kind];
  const { actions, ids } = addBoxActions(sheet.handLayout, sheet.id, taken, { x: taken.origin.x + step, y: taken.origin.y + step }, true);
  shutCard();
  const ok = runHand(actions, boxes.length === 1 ? "Duplicate a box" : "Duplicate boxes", boxes.length === 1 ? `Duplicated ${nameOf(boxes[0]!)}` : `Duplicated ${boxes.length} boxes`);
  if (ok) setHandPicks(sheet.id, ids, false);
  return true;
}

/** Ctrl+C or Ctrl+X on the picked boxes (one undo step for a cut). False when none is picked on the open Sheet. */
export function copyPicked(cut: boolean): boolean {
  const got = pickedBoxes();
  if (!got || sheetHost.peek()?.current() !== got.sheet.id) return false;
  const { sheet, boxes } = got;
  const n = copyBoxes(sheet.handLayout, sheet.id, boxes.map((b) => b.id), cut);
  if (cut && n > 0) {
    picked = null;
    group = [];
    // The cut takes what the copy took: a rack's gear goes with it (the gear first, so none is left on the wall).
    const racks = new Set(boxes.map((b) => b.id));
    const gone = [...sheet.handLayout.boxes.filter((b) => b.rack && racks.has(b.rack.box) && !racks.has(b.id)), ...boxes];
    runHand(gone.map((b) => ({ type: "deleteHandBox" as const, sheetId: sheet.id, box: b.id })), gone.length === 1 ? "Cut a box" : "Cut boxes", "");
  }
  return true;
}

/** Ctrl+V on a layout he draws: the boxes copied last, with the next tags, picked. False when there is nothing of his to paste. */
export function pasteBoxes(): boolean {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), host?.current());
  if (!sheet || !canPasteOn(sheet.handLayout)) return false;
  const made = pasteActions(sheet.handLayout, sheet.id);
  if (!made || made.actions.length === 0) return false;
  shutCard();
  const ok = runHand(made.actions, made.ids.length === 1 ? "Paste a box" : "Paste boxes", "");
  if (ok) setHandPicks(sheet.id, made.ids, false);
  return true;
}

/** Ctrl+C, Ctrl+X or Ctrl+V when his boxes take it; true when it was theirs. */
export function handClipKey(event: KeyboardEvent): boolean {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return false;
  const key = event.key.toLowerCase();
  if ((key === "c" || key === "x") && !event.shiftKey && handPicks().length > 0) return copyPicked(key === "x");
  if (key === "v" && !event.shiftKey) return pasteBoxes();
  return false;
}

/** The card for several boxes: how many, and Delete (Visio shows one selection for the group). */
function groupHtml(count: number): string {
  return `
    <p class="popover-head">${count} boxes picked</p>
    <p class="hand-card-sub">Drag one to move them all. The arrows nudge them; Delete removes them.</p>
    <div class="sheet-add-actions"><button type="button" class="p-btn" data-hand-delete>Delete</button><button type="button" class="p-btn" data-hand-close>Done</button></div>`;
}

/** Put the card by the picked box, or take it away. Runs after each paint. */
export function syncHandCard(): void {
  if (typeof document === "undefined") return;
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = handSheetOf(doc, picked?.sheetId);
  const box = sheet && picked ? findBox(sheet.handLayout, picked.boxId) : undefined;
  if (sheet) group = group.filter((id) => id !== box?.id && findBox(sheet.handLayout, id));
  const anchor = box ? document.querySelector(`[data-hand-sheet="${CSS.escape(sheet!.id)}"] [data-hand-box="${CSS.escape(box.id)}"]`) : null;
  if (!doc || !sheet || !box || !anchor || host?.current() !== sheet.id) {
    if (!box) { picked = null; group = []; }
    closeCard();
    return;
  }
  markPicks();
  if (cardShut) {
    closeCard();
    return;
  }
  const key = [sheet, box, group.join(",")];
  if (!card || cardKey[0] !== key[0] || cardKey[1] !== key[1] || cardKey[2] !== key[2]) {
    const focusedTag = card?.contains(document.activeElement) ?? false;
    closeCard();
    card = document.createElement("div");
    card.className = "popover sheet-add hand-card";
    card.dataset.handCard = "";
    card.setAttribute("role", "dialog");
    if (group.length > 0) {
      card.setAttribute("aria-label", `${group.length + 1} boxes picked`);
      card.innerHTML = groupHtml(group.length + 1);
      card.querySelector("[data-hand-delete]")!.addEventListener("click", () => deletePicked());
      card.querySelector("[data-hand-close]")!.addEventListener("click", () => setHandPick(null));
    } else {
      card.setAttribute("aria-label", `Box ${box.tag || ""}`.trim());
      card.innerHTML = cardHtml(doc, sheet, box);
    }
    card.addEventListener("pointerdown", (event) => event.stopPropagation());
    document.body.append(card);
    if (group.length === 0) bindCard(card, sheet, box);
    cardKey = key;
    if (focusedTag) card.querySelector<HTMLInputElement>("[data-hand-tag]")?.focus();
  }
  unfloat?.();
  unfloat = floatBeside(card, anchor, { placement: "right-start", gap: 10 });
}

let queued = false;
let bound = false;

/** After the desk paints a hand layout: bind the desk once, then sync the card on the next frame. */
export function scheduleHandSync(): void {
  if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") return;
  if (!bound) {
    bound = true;
    bindHandGearDesk();
  }
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    syncHandCard();
  });
}
