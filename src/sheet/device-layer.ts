import { customSymbolSvg } from "../document/custom-symbol.ts";
import type { Block, Device, PlotDocument } from "../document/model.ts";
import { headEndStacks, stackLabelPt } from "../document/head-end-stack.ts";
import { DEVICE_PLATE_PAD_IN, planNeedsCasing } from "../document/underlay-display.ts";
import { isLayerHidden, isDeviceHidden, isDeviceLocked, LAYER_TAGS } from "../document/layers.ts";
import { deskFades, deviceFade, fadeCss, fadeOf } from "../document/layer-fade.ts";
import { allSheets } from "../document/sheet.ts";
import { selectedDeviceIds } from "../document/select.ts";
import { figureSvg } from "./figures.ts";
import { figureCasingSvg } from "./figure-casing.ts";
import { drawnSymbol } from "../document/plan-symbols.ts";
import { tileWords } from "./stencil.ts";
import { sheetBubbleIn, sheetBubbleWordPt, tagSizePt, taggedDevices } from "../document/print-devices.ts";
import { bubbleSvg, bubbleWordsIn, bubbleWordsOf } from "../document/tag-bubble.ts";
import { drawnAt, fanShifts } from "../document/device-fan.ts";
import { spotKey, spotMarkHtml, spotMarkKey, spotMarksHtml, statusAttr, statusKey, statusMarksHtml } from "./device-status-marks.ts";

/**
 * The Devices on the open Sheet. A Sheet can carry 500 of them, so the layer is
 * kept, not rebuilt: each mark's HTML is cached per Device (the document never
 * mutates a Device, so an unchanged one is the same object), and a patch paint
 * only touches the marks that changed. A pick flips a class; a move writes
 * left and top; the rest of the DOM, and each tag's layout, stays (critique 5,
 * finding 3).
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

type Placed = Device & { placement: Extract<Device["placement"], { kind: "placed" }> };

/** A mark's markup less its class and position: attributes, and what is inside. */
type Body = { attrs: string; inner: string; size: string };

/** One mark, split so position and pick can change without new HTML. */
type MarkPart = { id: string; body: Body; left: number; top: number; chosen: boolean; locked: boolean };

/** What the last render produced, for `patchDeviceLayer`. */
let lastLayer: { className: string; style: string; marks: MarkPart[] } | null = null;

/**
 * Keyed by Device id and checked field by field: a move makes a new Device
 * object, but its markup (all but left and top) is the same, so an undo of a
 * 500-Device move re-parses nothing.
 */
type Cached = { name: string; blockId: string; w: number; h: number; location: string | undefined; block: Block | undefined; px: number; bubble: string; body: Body };

/** The open Sheet's split bubble, when bubbles are on: its shared diameter and the tag size. */
type BubbleOn = { diameterIn: number; sizePt: number; wordPt: number } | null;
const bodyCache = new Map<string, Cached>();

function cachedBody(device: Placed, block: Block | undefined, pxPerIn: number, bubble: string): Body | null {
  const hit = bodyCache.get(device.id);
  const p = device.placement;
  return hit && hit.bubble === bubble && hit.block === block && hit.px === pxPerIn && hit.name === device.name && hit.blockId === device.blockId && hit.w === p.widthIn && hit.h === p.heightIn && hit.location === device.fields?.location
    ? hit.body
    : null;
}

/**
 * The accessible name is the tag, the Block and the room, so a screen reader
 * hears "C-1-01, Camera, Office 104", not "button" (critique 5, finding 6).
 */
export function deviceMarkName(device: Device, block: Block | undefined, blockWord?: string): string {
  return [device.name, blockWord ?? block?.name, device.fields?.location].filter((word): word is string => Boolean(word && word.trim())).join(", ");
}

function labelHtml(device: Placed, document: PlotDocument, bubble: BubbleOn, tagged: boolean): { html: string; key: string } {
  // A door's contact or REX, or closet gear, prints as a bare symbol (tagsOnPlan).
  if (!tagged) return { html: "", key: "bare" };
  if (!bubble) return { html: `<span class="device-label" aria-hidden="true">${escapeAttr(device.name)}</span>`, key: "" };
  // Every ring the Sheet's size, as the PDF draws it: a long tag sets its words smaller (ownBubblesIn in
  // print-devices.ts, Isaiah 2026-10-20). The desk still grew DC-1-06's ring a third past its neighbours'.
  const words = bubbleWordsOf(document, device);
  const diameterIn = bubble.diameterIn;
  const text = bubbleWordsIn(words, diameterIn, bubble.sizePt, bubble.wordPt);
  const drawn = bubbleSvg(text, diameterIn, bubble.sizePt);
  const key = `${text.cable}|${text.typical}|${text.sizePt ?? ""}|${diameterIn}|${bubble.sizePt}|${text.squeeze ? JSON.stringify(text.squeeze) : ""}|${text.lone ?? ""}|${text.split ?? ""}`;
  return { html: `<span class="device-label is-bubble" aria-hidden="true" data-bubble-px="${drawn.px}" style="width:${drawn.px}px;height:${drawn.px}px">${drawn.svg}</span>`, key };
}

function markBody(device: Placed, block: Block | undefined, pxPerIn: number, document: PlotDocument, bubble: BubbleOn, tagged = true, stack = "", cased = false): Body {
  const label = labelHtml(device, document, bubble, tagged);
  // The symbol its Typical picks, in the job's set, turned by its Rotation or camera heading (plan-symbols.ts).
  const drawn = block ? drawnSymbol(document, device) : null;
  const turn = drawn?.turnDeg ?? 0;
  // Layer opacity (layer-fade.ts): the whole mark at its Layers' fade, its tag at the Tags Layer's too.
  const fade = deviceFade(deskFades(), device);
  const tagOwn = fadeOf(deskFades(), LAYER_TAGS);
  const key = `${fade}|${tagOwn}|${label.key}|${drawn ? `${drawn.style}|${drawn.key}` : ""}${turn ? `|r${turn}` : ""}${statusKey(device, pxPerIn)}${spotKey(device, pxPerIn)}${spotMarkKey(device)}${stack ? `|stack:${stack}` : ""}${cased ? "|cased" : ""}`;
  const hit = cachedBody(device, block, pxPerIn, key);
  if (hit) {
    return hit;
  }
  const width = device.placement.widthIn * pxPerIn;
  const height = device.placement.heightIn * pxPerIn;
  const turnStyle = turn ? `style="transform:rotate(${turn}deg)"` : "";
  // Over a Color or Photo Underlay the glyph sits on its white casing (figure-casing.ts).
  const casing = drawn && cased && !block?.customArt ? figureCasingSvg(drawn.key, drawn.style, turn, device.placement.widthIn, device.placement.heightIn, DEVICE_PLATE_PAD_IN, turnStyle) : "";
  const body: Body = {
    attrs: `data-device-id="${escapeAttr(device.id)}" data-block-id="${escapeAttr(device.blockId)}" data-width-in="${device.placement.widthIn}" data-height-in="${device.placement.heightIn}" aria-label="${escapeAttr(deviceMarkName(device, block, block ? tileWords(document, block).name : undefined))}"${statusAttr(device)}`,
    inner: `${casing}${block?.customArt ? customSymbolSvg(block.customArt, turnStyle) : drawn ? figureSvg(drawn.key, turnStyle, drawn.style, turn) : ""}${label.html}${spotMarksHtml(device, pxPerIn)}${spotMarkHtml(device)}${device.status ? statusMarksHtml(device, pxPerIn, drawn ? figureSvg(drawn.key, turn ? `style="transform:rotate(${turn}deg)"` : "", drawn.style, turn) : "") : ""}${stack ? `<span class="device-stack-label" aria-hidden="true" style="font-size:${(stackLabelPt(tagSizePt(document.tagSizePt)) / 72) * pxPerIn}px">${escapeAttr(stack)}</span>` : ""}`,
    size: `--w:${width}px;--h:${height}px${fadeCss(fade)}${tagOwn < 1 ? `;--tag-fade:${tagOwn}` : ""}`,
  };
  const p = device.placement;
  bodyCache.set(device.id, { name: device.name, blockId: device.blockId, w: p.widthIn, h: p.heightIn, location: device.fields?.location, block, px: pxPerIn, bubble: key, body });
  return body;
}

function markClass(part: MarkPart): string {
  return `device-mark${part.chosen ? " is-selected" : ""}${part.locked ? " is-locked" : ""}`;
}

function markHtml(part: MarkPart): string {
  return `<button type="button" class="${markClass(part)}" tabindex="-1" style="left:${part.left}px;top:${part.top}px;${part.body.size}" ${part.body.attrs}>${part.body.inner}</button>`;
}

export function renderDeviceLayerHtml(input: {
  document: PlotDocument;
  sheetId: string;
  selectedDeviceId: string | null;
  pxPerIn: number;
  zoom?: number;
  /** A still copy (an added view's Devices): it never becomes the layer the desk patches. */
  still?: boolean;
}): string {
  const sheet = allSheets(input.document).find((item) => item.id === input.sheetId);
  const selected = new Set([
    ...selectedDeviceIds(input.document.selection),
    ...(input.selectedDeviceId ? [input.selectedDeviceId] : []),
  ]);
  const blocks = new Map(input.document.stencil.blocks.map((block) => [block.id, block]));
  // Two on one spot draw side by side, as the PDF prints them (device-fan.ts).
  const shifts = fanShifts(input.document.devices, input.sheetId);
  const shown = input.document.devices
    .filter((device): device is Placed => device.placement.kind === "placed" && device.placement.sheetId === input.sheetId)
    .filter((device) => !sheet || !isDeviceHidden(sheet.layerStates, device))
    .map((device) => drawnAt(device, shifts));
  // The Tags Layer off: symbols stay, names go (print-devices.ts does the same on paper).
  const tagsOff = !!sheet && isLayerHidden(sheet.layerStates, LAYER_TAGS);
  const tagged = new Set(tagsOff ? [] : taggedDevices(input.document, shown));
  const diameterIn = sheetBubbleIn(input.document, [...tagged]);
  const bubble: BubbleOn = diameterIn ? { diameterIn, sizePt: tagSizePt(input.document.tagSizePt), wordPt: sheetBubbleWordPt(input.document, [...tagged], diameterIn) } : null;
  // Many like panels at one closet draw as one symbol with their run of tags under it, as the PDF prints
  // them (head-end-stack.ts). While one of them is picked the stack opens, so each can be picked and moved.
  const stacks = headEndStacks(input.document, shown).filter((stack) => ![stack.lead, ...stack.rest].some((device) => selected.has(device.id)));
  const folded = new Set(stacks.flatMap((stack) => stack.rest.map((device) => device.id)));
  const stackOf = new Map(stacks.map((stack) => [stack.lead.id, stack.label]));
  // Over a Color or Photo Underlay each Device sits on a white casing (print-devices.ts).
  const cased = Boolean(sheet && planNeedsCasing(sheet));
  const marks: MarkPart[] = shown
    .filter((device) => !folded.has(device.id))
    .map((device) => ({
      id: device.id,
      body: markBody(device, blocks.get(device.blockId), input.pxPerIn, input.document, bubble, tagged.has(device), tagsOff ? "" : stackOf.get(device.id) ?? "", cased),
      left: device.placement.xIn * input.pxPerIn,
      top: device.placement.yIn * input.pxPerIn,
      chosen: selected.has(device.id),
      locked: !!sheet && isDeviceLocked(sheet.layerStates, device),
    }));
  const className = `device-layer${cased ? " is-cased" : ""}`;
  const style = "";
  if (!input.still) lastLayer = { className, style, marks };
  // The layer's HTML still names every mark's position and pick, so the slot
  // compare in main.ts sees a move or a pick as a change.
  return `<div class="${className}"${style ? ` style="${style}"` : ""} data-device-layer>${marks.map(markHtml).join("")}</div>`;
}

type Kept = HTMLElement & { __plotBody?: Body };

/** After a full paint, remember which cached markup each new mark was built from. */
export function adoptDeviceLayer(root: ParentNode): void {
  const layer = root.querySelector<HTMLElement>("[data-device-layer]");
  if (!layer || !lastLayer) return;
  const byId = new Map(lastLayer.marks.map((part) => [part.id, part.body]));
  for (const el of layer.children) {
    const id = (el as HTMLElement).dataset?.deviceId;
    if (id) (el as Kept).__plotBody = byId.get(id);
  }
}

/**
 * Bring the live layer up to the last render, in place. False when there is no
 * layer to patch, so the caller swaps the slot whole.
 */
export function patchDeviceLayer(root: ParentNode): boolean {
  const layer = root.querySelector<HTMLElement>("[data-device-layer]");
  if (!layer || !lastLayer) {
    return false;
  }
  if (layer.className !== lastLayer.className) layer.className = lastLayer.className;
  if ((layer.getAttribute("style") ?? "") !== lastLayer.style) {
    if (lastLayer.style) layer.setAttribute("style", lastLayer.style);
    else layer.removeAttribute("style");
  }
  const wanted = new Set(lastLayer.marks.map((part) => part.id));
  const live = new Map<string, Kept>();
  for (const el of [...layer.children]) {
    const id = (el as HTMLElement).dataset?.deviceId;
    if (id && wanted.has(id) && !live.has(id)) live.set(id, el as Kept);
    else el.remove();
  }
  const template = document.createElement("template");
  let cursor = layer.firstElementChild;
  for (const part of lastLayer.marks) {
    let el = live.get(part.id);
    if (!el || el.__plotBody !== part.body) {
      template.innerHTML = markHtml(part);
      const fresh = template.content.firstElementChild as Kept;
      fresh.__plotBody = part.body;
      if (el) {
        if (el === cursor) cursor = el.nextElementSibling;
        el.remove();
      }
      el = fresh;
    } else {
      settle(el, part);
    }
    if (el === cursor) {
      cursor = cursor.nextElementSibling;
    } else {
      layer.insertBefore(el, cursor);
    }
  }
  return true;
}

/** Position and pick onto a kept mark; a drag's transform and hover marks go, as a fresh mark's would. */
function settle(el: HTMLElement, part: MarkPart): void {
  const cls = markClass(part);
  if (el.className !== cls) el.className = cls;
  const left = `${part.left}px`;
  const top = `${part.top}px`;
  if (el.style.left !== left) el.style.left = left;
  if (el.style.top !== top) el.style.top = top;
  if (el.style.transform) el.style.transform = "";
}
