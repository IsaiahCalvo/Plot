import { bindJobTemplates } from "../shell/job-templates.ts";
import { installCropPlan } from "./crop-plan.ts";
import { installPlanLayersCommand } from "./plan-layers-command.ts";
import { installShapeCommands } from "./shape-command.ts";
import type { AlignTo } from "../document/edit-arrange.ts";
import { isTextEntryTarget } from "../document/history.ts";
import { armTool } from "../shell/contracts.ts";
import type { DeskTool } from "./draw-ui.ts";
import { currentItems, nextGripMode, paintPreview, repaint, say, sendVerb } from "./edit-command.ts";
import { breakKey, commitAlign, commitTyped } from "./edit-pointer.ts";
import { MODES, MORE_MODES, isEditTool, type ArgKey } from "./edit-spec.ts";
import { installSelectPrevious, selectPrevious } from "./select-previous.ts";
import { installQuickSelect } from "./quick-select.ts";
import { installOverkill } from "./overkill-dialog.ts";
import { installPurge } from "./purge-dialog.ts";
import { installTextTools } from "./text-tools-ui.ts";
import { installBlockSwap } from "./block-swap-ui.ts";
import { installWipeout } from "./wipeout-ui.ts";
import { installPlacePicture } from "./picture-ui.ts";
import { installImportSvg } from "./svg-import-ui.ts";
import { selectOptionEnter, selectOptionEscape, selectOptionKey } from "./select-options.ts";
import { currentArgs, editSession, endEdit, endsRepeatingCopy, flipMode, modeOf, setArg, setMode } from "./edit-state.ts";
import { pressesButton } from "../shell/own-keys.ts";

/**
 * The keyboard and the command-bar clicks for an edit command. Installed once
 * on the document, in the capture phase, so they run before the desk's own
 * handlers and survive every repaint.
 *
 * Enter commits. Digits go straight into the active pill, as in Rayon. Tab
 * moves between pills. The mode letter flips the mode. Esc stays with
 * `main.ts`, which puts the desk back to Select.
 */

// Digits and lengths, and a typed point's , < @ # (x,y  @x,y  distance<angle).
const TYPED = /^[0-9.\-'",<@#]$/;

function cancel(): void {
  endEdit();
  armTool.peek()?.("select");
}

function focusPill(key: ArgKey | null, append?: string): boolean {
  const field = key ? document.querySelector<HTMLInputElement>(`[data-edit-arg="${key}"]`) : null;
  if (!field) return false;
  field.focus();
  if (append !== undefined) {
    // The last run's number shows as a hint; the first key typed replaces it, never joins it ("2" then "1" is 1, not 21).
    const s = editSession();
    const fresh = Boolean(s && !(s.typed ?? []).includes(key!));
    if (s && fresh) s.typed = [...(s.typed ?? []), key!];
    field.value = fresh ? append : field.value + append;
    setArg(key!, field.value);
    if (key === "rows") repaint();
    else paintPreview();
  }
  field.setSelectionRange(field.value.length, field.value.length);
  return true;
}

function onKey(event: KeyboardEvent): void {
  const s = editSession();
  if (!s || event.ctrlKey || event.metaKey || event.altKey || pressesButton(event)) return;
  const inPill = event.target instanceof HTMLInputElement && event.target.dataset.editArg !== undefined;
  if (!inPill && isTextEntryTarget(event.target)) return;
  // "Select objects": F, WP, CP, ALL typed, then Enter or Space; Esc leaves a fence or the letters.
  if (s.picking && !inPill) {
    const handled =
      event.key === "Escape" ? selectOptionEscape()
      : event.key === "Enter" || event.key === " " ? selectOptionEnter()
      : !event.shiftKey && selectOptionKey(event.key);
    if (handled) {
      event.preventDefault();
      event.stopImmediatePropagation();
      return;
    }
  }
  // AutoCAD's grip modes: "Press Enter or Spacebar to cycle" (a typed value makes Enter place it).
  if (s.grip && (event.key === " " || (event.key === "Enter" && (s.typed ?? []).length === 0)) && !inPill) {
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat) return;
    // Once copies are made, Enter or Space ends ("Turn off grips by pressing Enter, Spacebar, or Esc").
    if (s.gripCopy && (s.copies ?? 0) > 0) {
      endEdit();
      armTool.peek()?.("select");
      return;
    }
    nextGripMode();
    return;
  }
  // "Enter c (Copy)": the grip mode leaves copies from here on.
  if (s.grip && !inPill && (event.key === "c" || event.key === "C") && !event.shiftKey) {
    event.preventDefault();
    event.stopImmediatePropagation();
    s.gripCopy = !s.gripCopy;
    repaint();
    return;
  }
  // Match properties repeats until "Esc or Enter" (Autodesk, "Matching Properties"); Lengthen the same.
  if (event.key === "Enter" && !inPill && (s.tool === "matchprop" || s.tool === "lengthen")) {
    event.preventDefault();
    event.stopPropagation();
    endEdit();
    armTool.peek()?.("select");
    return;
  }
  if (event.key === "Enter") {
    event.preventDefault();
    event.stopPropagation();
    // ALIGN: Enter after the first pair of points only moves.
    if (s.tool === "align" && s.points.length === 2) {
      commitAlign();
      return;
    }
    // Enter with nothing new typed ends a repeating Copy (AutoCAD: <Exit> is COPY's default).
    if (endsRepeatingCopy(s)) {
      cancel();
      return;
    }
    if (!commitTyped() && !s.picking) say("Click on the Page to go on, or press Esc");
    return;
  }
  if (event.key === "Tab" && currentArgs().length > 1) {
    event.preventDefault();
    event.stopPropagation();
    const keys = currentArgs();
    const next = keys[(keys.indexOf(s.active ?? keys[0]!) + (event.shiftKey ? keys.length - 1 : 1)) % keys.length]!;
    s.active = next;
    repaint();
    focusPill(next);
    return;
  }
  if (inPill) return;
  if (TYPED.test(event.key) && currentArgs().length > 0) {
    event.preventDefault();
    event.stopPropagation();
    const keys = currentArgs();
    focusPill(s.active && keys.includes(s.active) ? s.active : (keys[0] ?? null), event.key);
    return;
  }
  if (!event.shiftKey || event.key === "@") {
    if (breakKey(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
  }
  // AutoCAD's P at "Select objects": the previous selection set (select-previous.ts).
  if (s.picking && event.key.toLowerCase() === "p" && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    selectPrevious();
    return;
  }
  const group = MODES[s.tool];
  if (group && event.key.toUpperCase() === group.letter && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    flipMode(s.tool);
    s.active = currentArgs()[0] ?? null;
    repaint();
    return;
  }
  const more = MORE_MODES[s.tool];
  if (more && !s.picking && event.key.toUpperCase() === more.letter && !event.shiftKey) {
    event.preventDefault();
    event.stopPropagation();
    const at = more.items.findIndex(([value]) => value === modeOf(more.key));
    setMode(more.key, more.items[(at + 1) % more.items.length]![0]);
    repaint();
  }
}

function onInput(event: Event): void {
  const field = event.target;
  if (!(field instanceof HTMLInputElement) || !field.dataset.editArg) return;
  const s = editSession();
  const key = field.dataset.editArg as ArgKey;
  if (s && !(s.typed ?? []).includes(key)) s.typed = [...(s.typed ?? []), key];
  setArg(field.dataset.editArg as ArgKey, field.value);
  field.closest("[data-edit-args]")?.querySelectorAll(".arg-pill").forEach((pill) => pill.classList.toggle("is-active", pill.contains(field)));
  // Array's Rows changes what the prompt asks for (a cell corner once there are rows).
  if (key === "rows") repaint();
  else paintPreview();
}

/** Runs the command bar's Done button: finishes a repeating Copy when nothing new is typed, else commits. */
export function finishCommandDone(): void {
  const s = editSession();
  if (!s) return;
  if (endsRepeatingCopy(s)) {
    cancel();
    return;
  }
  if (!commitTyped()) cancel();
}

function onClick(event: MouseEvent): void {
  const from = event.target instanceof Element ? event.target : null;
  if (!from) return;
  const s = editSession();
  const arm = from.closest<HTMLElement>("[data-desk-tool]");
  const armed = arm?.dataset.deskTool;
  if (armed && isEditTool(armed) && !["move", "copy", "rotate", "scale", "mirror", "array", "offset", "fillet", "chamfer"].includes(armed)) {
    armTool.peek()?.(armed as DeskTool);
    return;
  }
  const alignPick = from.closest<HTMLElement>("[data-align-pick]");
  if (alignPick) {
    event.preventDefault();
    sendVerb({ verb: "align", items: currentItems(), to: alignPick.dataset.alignPick as AlignTo }, "Aligned", false);
    return;
  }
  if (!s) return;
  if (from.closest("[data-command-done]")) {
    event.preventDefault();
    event.stopImmediatePropagation();
    finishCommandDone();
    return;
  }
  // Control sweep 6: the dock slot carries data-edit-mode too (the desk's mode), so a bare
  // [data-edit-mode] swallowed every click on the command bar: Align's bar and the pills did nothing.
  const mode = from.closest<HTMLElement>("[data-edit-mode][data-mode-value]");
  if (mode) {
    setMode(mode.dataset.editMode ?? "", mode.dataset.modeValue ?? "");
    s.active = currentArgs()[0] ?? null;
    repaint();
    return;
  }
  const align = from.closest<HTMLElement>("[data-edit-align]");
  if (align) {
    sendVerb({ verb: "align", items: currentItems(), to: align.dataset.editAlign as AlignTo }, "Aligned");
    return;
  }
  const pill = from.closest<HTMLElement>("[data-edit-pill]");
  if (pill) {
    s.active = pill.dataset.editPill as ArgKey;
  }
}

export function bindEditKeys(): void {
  const marks = window as unknown as Record<string, boolean>;
  if (marks.__plotEditKeys) return;
  marks.__plotEditKeys = true;
  installSelectPrevious();
  installQuickSelect();
  installOverkill();
  installPurge();
  installTextTools();
  installBlockSwap();
  installWipeout();
  installPlacePicture();
  installImportSvg();
  bindJobTemplates();
  installCropPlan();
  installPlanLayersCommand();
  installShapeCommands();
  window.addEventListener("keydown", onKey, true);
  document.addEventListener("input", onInput, true);
  document.addEventListener("click", onClick, true);
}
