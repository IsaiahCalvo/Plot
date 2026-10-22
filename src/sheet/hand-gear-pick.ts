import type { PlotDocument, Sheet } from "../document/model.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { boxPart, findBox, GRID_IN, nextBoxId, type HandBox, type HandLayout } from "../document/hand-gear.ts";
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

export const handPick = (): HandPick | null => picked;

/** The pick stands without its card: a box just dragged stays picked, as a moved Visio shape stays selected, with nothing over its neighbors. */
let cardShut = false;

export function setHandPick(next: HandPick | null, withCard = true): void {
  picked = next;
  cardShut = !withCard;
  document.querySelectorAll("[data-hand-box].is-picked").forEach((one) => one.classList.remove("is-picked"));
  if (next) document.querySelector(`[data-hand-sheet="${CSS.escape(next.sheetId)}"] [data-hand-box="${CSS.escape(next.boxId)}"]`)?.classList.add("is-picked");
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
    <label class="menu-field"><span>Tag</span><input data-hand-tag type="text" maxlength="40" value="${esc(box.tag)}" placeholder="No tag" /></label>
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

export function deletePicked(): void {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), picked?.sheetId);
  const box = sheet && picked ? findBox(sheet.handLayout, picked.boxId) : undefined;
  if (!sheet || !box) return;
  const inside = sheet.handLayout.boxes.some((one) => one.rack?.box === box.id);
  picked = null;
  runHand([{ type: "deleteHandBox", sheetId: sheet.id, box: box.id }], "Delete a box", `Deleted ${box.tag || boxPart(box)?.label || "the box"}${inside ? ". Its gear stays on the wall" : ""}. Ctrl+Z brings it back.`);
}

/**
 * Visio's Ctrl+D, "Duplicate the selected shape" (Microsoft, "Keyboard shortcuts for Visio"): a copy of
 * the picked box one grid step down and right, or in the same rack's first free U, with the next tag.
 * The copy is picked, as Visio picks the duplicate. One undo step.
 */
export function duplicatePicked(): boolean {
  const host = sheetHost.peek();
  const sheet = handSheetOf(host?.document(), picked?.sheetId);
  const box = sheet && picked ? findBox(sheet.handLayout, picked.boxId) : undefined;
  if (!sheet || !box || host?.current() !== sheet.id) return false;
  const step = GRID_IN[sheet.handLayout.kind];
  const id = nextBoxId(sheet.handLayout);
  const spot = box.rack ? { xIn: box.xIn, yIn: box.yIn, rack: box.rack.box } : { xIn: box.xIn + step, yIn: box.yIn + step };
  const ok = runHand([{ type: "addHandBox", sheetId: sheet.id, part: box.part, ...spot, ...(box.byOthers ? { byOthers: true } : {}) }], "Duplicate a box", `Duplicated ${box.tag || boxPart(box)?.label || "the box"}`);
  if (ok) setHandPick({ sheetId: sheet.id, boxId: id }, false);
  return true;
}

/** Put the card by the picked box, or take it away. Runs after each paint. */
export function syncHandCard(): void {
  if (typeof document === "undefined") return;
  const host = sheetHost.peek();
  const doc = host?.document();
  const sheet = handSheetOf(doc, picked?.sheetId);
  const box = sheet && picked ? findBox(sheet.handLayout, picked.boxId) : undefined;
  const anchor = box ? document.querySelector(`[data-hand-sheet="${CSS.escape(sheet!.id)}"] [data-hand-box="${CSS.escape(box.id)}"]`) : null;
  if (!doc || !sheet || !box || !anchor || host?.current() !== sheet.id) {
    if (!box) picked = null;
    closeCard();
    return;
  }
  anchor.classList.add("is-picked");
  if (cardShut) {
    closeCard();
    return;
  }
  const key = [sheet, box];
  if (!card || cardKey[0] !== key[0] || cardKey[1] !== key[1]) {
    const focusedTag = card?.contains(document.activeElement) ?? false;
    closeCard();
    card = document.createElement("div");
    card.className = "popover sheet-add hand-card";
    card.dataset.handCard = "";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-label", `Box ${box.tag || ""}`.trim());
    card.innerHTML = cardHtml(doc, sheet, box);
    card.addEventListener("pointerdown", (event) => event.stopPropagation());
    document.body.append(card);
    bindCard(card, sheet, box);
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
