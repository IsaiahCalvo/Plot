import { styleKey, type SymbolKey, type SymbolStyle } from "../document/plan-symbols.ts";
import { figureSvg } from "../sheet/figures.ts";
import { floatBeside } from "./float.ts";
import { panelAction, ppKit } from "./selection-panel.ts";

/**
 * A Legend row's symbol is its own Color or Line pick (Isaiah, 2026-10-20:
 * "it should be on the symbol itself"). A press on the symbol opens a short
 * menu under it with the symbol drawn both ways, as Visio's shape picker and
 * Figma's variant swap show each choice as its picture. Arrow keys move,
 * Enter or a click picks, Esc closes.
 */

const CHOICES: readonly { readonly style: SymbolStyle; readonly label: string; readonly hint: string }[] = [
  { style: "edc", label: "Color", hint: "EDC's colors, for aerials" },
  { style: "line", label: "Line", hint: "Plain line, for black and white" },
];

let open: { readonly root: HTMLElement; readonly anchor: HTMLElement; readonly close: () => void } | null = null;

export function closeLegendSymbolPick(): void {
  open?.close();
}

function pickStyle(blockId: string, style: SymbolStyle): void {
  panelAction.peek()?.({ type: "setBlockSymbolStyle", blockId, style }, style === "line" ? "That symbol prints as a plain line symbol" : "That symbol prints in EDC's colors");
}

function openPick(anchor: HTMLElement): void {
  const blockId = anchor.dataset.legendSymbol ?? "";
  const symbol = (anchor.dataset.symbol ?? "") as SymbolKey;
  const now = anchor.dataset.style === "line" ? "line" : "edc";
  closeLegendSymbolPick();
  const root = document.createElement("div");
  root.className = "fs-pop fp-symbol-pick";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Symbol set");
  // Inside the window, so its focus trap (modal-trap.ts) counts the pick as its own and a repaint keeps it (paint-slots.ts).
  root.dataset.morphKeep = "";
  root.innerHTML = `<div role="radiogroup" aria-label="Symbol set" class="fp-symbol-choices">${CHOICES.map(
    (choice) =>
      `<button type="button" role="radio" class="fs-opt" data-style="${choice.style}" aria-checked="${choice.style === now}"><span class="fp-symbol-art">${figureSvg(styleKey(symbol, choice.style), "", choice.style)}</span><span class="fp-symbol-words"><span>${choice.label}</span><span class="fp-symbol-hint">${choice.hint}</span></span></button>`,
  ).join("")}</div>`;
  (anchor.closest(".rw-window") ?? document.body).append(root);
  anchor.setAttribute("aria-expanded", "true");
  const options = [...root.querySelectorAll<HTMLButtonElement>(".fs-opt")];
  const pick = (style: string | undefined): void => {
    if (style !== "edc" && style !== "line") return;
    close();
    anchor.focus({ preventScroll: true });
    if (style !== now) pickStyle(blockId, style);
  };
  root.addEventListener("click", (event) => pick((event.target as Element).closest<HTMLElement>(".fs-opt")?.dataset.style));
  root.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const at = options.indexOf(document.activeElement as HTMLButtonElement);
    options[(at + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length]?.focus();
  });
  const onKey = (event: KeyboardEvent): void => {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    close();
    anchor.focus({ preventScroll: true });
  };
  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !anchor.contains(event.target as Node)) close();
  };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);
  const stop = floatBeside(root, anchor, { placement: "bottom-start", gap: 4 });
  function close(): void {
    if (!open || open.root !== root) return;
    stop();
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    anchor.setAttribute("aria-expanded", "false");
    root.remove();
    open = null;
  }
  open = { root, anchor, close };
  (options.find((option) => option.getAttribute("aria-checked") === "true") ?? options[0])?.focus({ preventScroll: true });
}

function onClick(event: MouseEvent): void {
  const anchor = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-legend-symbol]") : null;
  if (!anchor || anchor.matches(":disabled") || !ppKit.canEdit()) return;
  event.preventDefault();
  event.stopPropagation();
  // A second press on the same symbol closes its menu.
  if (open?.anchor === anchor) closeLegendSymbolPick();
  else openPick(anchor);
}

let bound = false;

export function bindLegendSymbolPick(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("click", onClick, true);
}
