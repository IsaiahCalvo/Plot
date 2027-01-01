import { pasteShift } from "../document/edit-arrange.ts";
import { translation } from "../document/edit-transform.ts";
import type { Point } from "../document/geom.ts";
import { snapOverride, snapPoint, type SnapHit } from "../document/snap.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { statusFacts } from "../shell/contracts.ts";
import { followMoves } from "../shell/follow-moves.ts";
import { icon } from "../shell/icons.ts";
import { crossSvg, snapGlyphSvg } from "./canvas-feedback.ts";
import { currentItems, editDesk, say, sendVerb } from "./edit-command.ts";
import { clipMiddle, clipNow, copyWithBase, hasClip } from "./edit-clipboard.ts";
import { editOverlay, ghostSvg, paintEditOverlay } from "./edit-preview.ts";

/**
 * AutoCAD's COPYBASE and a paste on a point: COPYBASE asks for a base point
 * and copies the pick; Paste at point (PASTEAT) shows the copy on the pointer
 * by that point and drops it where he clicks. Both snap like a drawn point.
 * The dock gives way to a prompt bar, as Match Layer's does; Esc leaves it.
 */

type Phase = "base" | "paste";
let phase: Phase | null = null;
let sheetId = "";
let bar: HTMLElement | null = null;
let stopFollowing = (): void => {};
let cursor: Point | null = null;
let hit: SnapHit | null = null;

const PROMPT: Record<Phase, string> = {
  base: "Copy with base point: click the <b>base point</b>",
  paste: "Paste at point: click where the <b>base point</b> goes",
};

/** Snapped like a drawn point when Snap is on (or a single snap is typed). */
function snapAt(raw: Point): Point {
  const desk = editDesk();
  if (!desk) return raw;
  hit = statusFacts.get().snapOn || snapOverride() ? snapPoint({ cursor: raw, sheet: desk.sheet, devices: desk.document.devices, zoom: desk.zoom() }) : null;
  return hit?.point ?? raw;
}

function paint(): void {
  const desk = editDesk();
  if (!desk || !cursor) return;
  const zoom = desk.zoom();
  const clip = phase === "paste" ? clipNow() : null;
  const shift = clip ? pasteShift(clip, clipMiddle(clip), cursor) : null;
  const ghost = clip && shift ? ghostSvg({ shapes: [...clip.shapes], devices: [...clip.devices], pathways: [...(clip.pathways ?? [])] }, [translation(shift.dxIn, shift.dyIn)]) : "";
  const marks = crossSvg(cursor, zoom, 15) + (hit ? snapGlyphSvg(hit, zoom) : "");
  paintEditOverlay(editOverlay(desk.desk, desk.sheet), ghost, marks, zoom);
}

/** The bar lives in the dock slot; a repaint of the frame rebuilds the slot, so it goes back in. */
function keepBar(): void {
  const desk = editDesk();
  if (!phase || !bar) return;
  if (!desk || desk.sheet.id !== sheetId) {
    end();
    return;
  }
  const slot = document.querySelector<HTMLElement>("[data-dock-slot]");
  if (slot && bar.parentElement !== slot) slot.append(bar);
}

function end(): void {
  phase = null;
  cursor = null;
  hit = null;
  bar?.remove();
  bar = null;
  stopFollowing();
  window.removeEventListener("keydown", onKey, true);
  window.removeEventListener("pointerdown", onDown, true);
  window.removeEventListener("pointermove", onMove, true);
  const desk = editDesk();
  const own = desk?.desk.querySelector<SVGSVGElement>("[data-edit-overlay]");
  if (own) own.innerHTML = "";
}

function onKey(event: KeyboardEvent): void {
  if (!phase || event.key !== "Escape") return;
  event.preventDefault();
  event.stopPropagation();
  const was = phase;
  end();
  say(was === "base" ? "Nothing copied" : "Nothing pasted");
}

function inPlan(event: PointerEvent): boolean {
  const box = editDesk()?.viewport.getBoundingClientRect();
  return Boolean(box && event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom);
}

function onMove(event: PointerEvent): void {
  const desk = editDesk();
  if (!phase || !desk || !inPlan(event)) return;
  cursor = snapAt(desk.pointFromEvent(event));
  paint();
}

function onDown(event: PointerEvent): void {
  if (!phase || event.button !== 0) return;
  const target = event.target instanceof Element ? event.target : null;
  const stop = (): void => {
    event.preventDefault();
    event.stopPropagation();
  };
  if (target?.closest("[data-copy-base-cancel]")) {
    stop();
    const was = phase;
    end();
    say(was === "base" ? "Nothing copied" : "Nothing pasted");
    return;
  }
  const desk = editDesk();
  if (!desk || !target || !inPlan(event) || target.closest("[data-copy-base-stack], [data-enlarged-plan], .rail, .left-panel")) return;
  stop();
  const point = snapAt(desk.pointFromEvent(event));
  const was = phase;
  end();
  if (was === "base") {
    copyWithBase(point);
    return;
  }
  const clip = clipNow();
  if (!clip) return;
  const { dxIn, dyIn } = pasteShift(clip, clipMiddle(clip), point);
  sendVerb({ verb: "paste", clip, dxIn, dyIn }, "Pasted", false);
}

function start(next: Phase): boolean {
  const desk = editDesk();
  if (!desk) return false;
  end();
  phase = next;
  sheetId = desk.sheet.id;
  bar = document.createElement("div");
  bar.className = "command-stack copy-base-stack";
  bar.dataset.copyBaseStack = "";
  bar.innerHTML = `<div class="command-bar" role="status" aria-live="polite">
      <span class="command-mark" aria-hidden="true">${icon("copy")}</span>
      <span class="command-prompt">${PROMPT[next]}</span>
      <button type="button" class="p-btn is-ghost" data-copy-base-cancel>Cancel</button>
    </div>`;
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", onDown, true);
  window.addEventListener("pointermove", onMove, true);
  stopFollowing = followMoves(() => editDesk()?.viewport ?? null, keepBar);
  return true;
}

/** COPYBASE: with a pick, ask for the base point. */
export function startCopyBase(): boolean {
  if (currentItems().length === 0) {
    say("Pick what to copy first, then type COPYBASE", "error");
    return false;
  }
  return start("base");
}

/** Paste at point: the copy rides the pointer by its base point (or middle) until he clicks. */
export function startPasteAt(): boolean {
  if (!clipNow() || !hasClip()) {
    say("Nothing to paste. Copy something first.", "error");
    return false;
  }
  return start("paste");
}

const onSheet = (): boolean => editDesk() !== null;

registerCommand({ id: "copy-base", label: "Copy with base point", icon: "copy", alias: "COPYBASE", words: "copy base point clipboard copybase", run: () => window.setTimeout(() => startCopyBase(), 30), enabled: onSheet });
registerCommand({ id: "paste-at", label: "Paste at point", icon: "pasteAt", alias: "PASTEAT", words: "paste at point base insertion pasteclip clipboard", run: () => window.setTimeout(() => startPasteAt(), 30), enabled: () => onSheet() && clipNow() !== null });
