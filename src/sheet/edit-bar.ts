import { styleRowHtml } from "../shell/style-row.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { platformKeys } from "../shell/keymap.ts";
import { ALIGN_ROW, ARGS, MODES, MORE_MODES, isEditTool, type ArgKey, type ModeGroup } from "./edit-spec.ts";
import { currentArgs, editSession, modeOf, promptNow } from "./edit-state.ts";
import { formatSpan } from "./wall-units.ts";

/**
 * The cards an edit command puts above the command bar: argument pills on the
 * left (typed values, the active one outlined blue) and mode toggles on the
 * right. The command bar asks for these by tool, and the flow repaints them in
 * place as the steps move on, without a full repaint of the app.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function unitOf(key: ArgKey, scaled: boolean): string {
  const unit = ARGS[key].unit;
  return unit === "length" ? (scaled ? "ft/in" : "in") : unit;
}

/**
 * What an empty length field uses. The start sizes are inches on the paper, so on a scaled Sheet the field
 * shows them as the building's feet and inches: "0.25" there read as three inches and drew a 5'-4" corner.
 */
function startLength(key: ArgKey, scaled: boolean, scale: number | null): string {
  // Chamfer's Distance starts at the Radius's size (chamfer in edit-pointer.ts).
  const start = ARGS[key].fallback || (editSession()?.tool === "chamfer" && key === "distance" ? ARGS.radius.fallback : "");
  if (start === "") return scaled ? `feet, or 6"` : "";
  return scale ? formatSpan(Number(start), scale) : start;
}

function pillHtml(key: ArgKey, scaled: boolean, scale: number | null): string {
  const s = editSession();
  const value = s?.values[key] ?? "";
  const active = s?.active === key;
  // Array's count is its Columns, beside the Rows pill (ARRAYRECT's COLumns and Rows).
  const facts = s?.tool === "array" && key === "count" ? { ...ARGS[key], label: "Columns" } : ARGS[key];
  // A bare number is feet on a scaled Sheet; the empty field says so, since 0.5 read as six inches surprised him.
  const ghost = facts.unit === "length" ? startLength(key, scaled, scale) : facts.fallback;
  // The feet hint and a start size such as 2'-5 3/8" are longer than a number: the pill is wider, so they show whole.
  const hint = ghost.length > 6 ? " has-hint" : "";
  return `<label class="arg-pill ${active ? "is-active" : ""}${hint}" data-edit-pill="${key}"><span class="arg-label">${facts.label}</span><input data-edit-arg="${key}" data-kind="${key === "distance" ? "point" : facts.unit === "°" ? "degrees" : facts.unit === "×" ? "number" : facts.unit === "%" ? "percent" : facts.unit === "" ? "whole" : "length"}" inputmode="decimal" autocomplete="off" spellcheck="false" value="${escapeHtml(value)}" placeholder="${escapeHtml(ghost)}" aria-label="${facts.label}" /><span class="arg-unit">${escapeHtml(unitOf(key, scaled))}</span></label>`;
}

export function editArgsCardHtml(scaled: boolean, scale: number | null = null): string {
  const keys = currentArgs();
  if (keys.length === 0) return "";
  return `<div class="command-card command-args edit-args" data-edit-args>${keys.map((key) => pillHtml(key, scaled, scale)).join("")}</div>`;
}

const ALIGN_ICON: Readonly<Record<string, IconName>> = {
  left: "alignLeft", center: "alignCenter", right: "alignRight",
  top: "alignTop", middle: "alignMiddle", bottom: "alignBottom",
  "spread-x": "spreadX", "spread-y": "spreadY",
};

export function alignButtonsHtml(attr = "data-edit-align"): string {
  return ALIGN_ROW.map(([value, label]) => `<button type="button" class="seg-item seg-icon" ${attr}="${value}" data-tip="${escapeHtml(label)}" aria-label="${escapeHtml(label)}">${icon(ALIGN_ICON[value] ?? "move")}</button>`).join("");
}

export function editModesCardHtml(): string {
  const s = editSession();
  if (!s) return "";
  if (s.tool === "align" && !s.picking) {
    const scale = MODES.align!;
    const on = modeOf(scale.key);
    const pills = scale.items.map(([value, label]) => `<button type="button" class="seg-item" data-edit-mode="${scale.key}" data-mode-value="${value}" aria-pressed="${on === value}" data-tip="${escapeHtml(label)}" data-tip-key="${scale.letter}" aria-label="${escapeHtml(label)}">${escapeHtml(label)}</button>`).join("");
    // The scale choice matters once the points start; before that the edge buttons are the quick way.
    return `<div class="command-card command-modes" data-edit-modes>${s.points.length === 0 ? `<div class="seg" role="group" aria-label="Align">${alignButtonsHtml()}</div>` : `<div class="seg" role="group" aria-label="${escapeHtml(scale.label)}">${pills}</div>`}</div>`;
  }
  const group = MODES[s.tool];
  if (!group) return "";
  // A command that is still waiting for its pick has nothing to choose yet.
  const more = MORE_MODES[s.tool];
  const groups = [group, ...(more && !s.picking ? [more] : [])];
  return `<div class="command-card command-modes" data-edit-modes>${groups.map(segHtml).join("")}</div>`;
}

function segHtml(group: ModeGroup): string {
  const on = modeOf(group.key);
  const items = group.items
    .map(([value, label]) => `<button type="button" class="seg-item" data-edit-mode="${group.key}" data-mode-value="${value}" aria-pressed="${on === value}" data-tip="${escapeHtml(label)}" data-tip-key="${group.letter}" aria-label="${escapeHtml(label)}">${escapeHtml(label)}</button>`)
    .join("");
  return `<div class="seg" role="group" aria-label="${escapeHtml(group.label)}">${items}</div>`;
}

/** The cards row, or "" when the command has neither pills nor modes yet. */
export function editCardsHtml(scale: number | null): string {
  const args = editArgsCardHtml(scale !== null, scale);
  const modes = editModesCardHtml();
  // A tangent Circle draws in the Circle tool's look, so its settings show here too.
  const look = styleRowHtml(editSession()?.tool ?? "");
  return args || modes || look ? `<div class="command-cards">${args}<span class="grow"></span>${look}${modes}</div>` : "";
}

/** Puts the current prompt, pills and modes on the command bar already on screen. */
export function repaintEditBar(root: ParentNode, picked: number, scale: number | null, promptHtml: (text: string) => string): void {
  const s = editSession();
  if (!s || !isEditTool(s.tool)) return;
  const prompt = root.querySelector<HTMLElement>("[data-command-prompt]");
  if (prompt) prompt.innerHTML = promptHtml(platformKeys(promptNow(picked)));
  const stack = root.querySelector<HTMLElement>("[data-command-stack]");
  if (!stack) return;
  const focused = document.activeElement instanceof HTMLInputElement ? document.activeElement.dataset.editArg : undefined;
  const html = editCardsHtml(scale);
  const cards = stack.querySelector(".command-cards");
  if (cards) cards.outerHTML = html || "";
  else if (html) stack.insertAdjacentHTML("afterbegin", html);
  if (focused) {
    const field = stack.querySelector<HTMLInputElement>(`[data-edit-arg="${focused}"]`);
    field?.focus();
    field?.setSelectionRange(field.value.length, field.value.length);
  }
}
