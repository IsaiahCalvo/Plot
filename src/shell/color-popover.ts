import "../styles/fill-style.css";
import { FILL_PRESETS, normalizeHex } from "../document/fill-style.ts";
import { floatBeside } from "./float.ts";

/**
 * The color popover behind every Fill and Outline swatch: a row of drafting
 * colors, the last colors you used, the saturation square and hue bar of
 * vanilla-colorful (MIT, vendor/vanilla-colorful), and a hex field. A preset,
 * a recent color or a valid hex commits at once; a drag in the square commits
 * when you let go, so a drag is one undo step. Esc or a click outside closes.
 */

export type ColorPick = {
  readonly anchor: HTMLElement;
  readonly label: string;
  readonly value: string | null;
  /** Commit: a string back means Plot refused it, and says why. */
  readonly onPick: (hex: string) => string | void;
};

const RECENT_KEY = "plot.recentColors";
const RECENT_MAX = 8;

function recentColors(): string[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown;
    return Array.isArray(raw) ? raw.map(normalizeHex).filter((c): c is string => c !== null).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function remember(hex: string): void {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([hex, ...recentColors().filter((c) => c !== hex)].slice(0, RECENT_MAX)));
  } catch {
    // Private windows refuse storage; the recent row just stays short.
  }
}

let open: { root: HTMLElement; close: () => void } | null = null;

export function closeColorPopover(): void {
  open?.close();
}

export function isColorPopoverOpen(): boolean {
  return open !== null;
}

function swatchesHtml(colors: readonly { value: string; label: string }[], current: string | null): string {
  return colors
    .map((c) => `<button type="button" class="fs-chip" data-pick="${c.value}" title="${c.label}" aria-label="${c.label}" aria-pressed="${c.value === current}" style="--swatch:${c.value}"></button>`)
    .join("");
}

/** The picker element defines itself on import; loaded on the first open, so Node tests never touch HTMLElement. */
let pickerLoaded: Promise<unknown> | null = null;

export function openColorPopover(pick: ColorPick): void {
  closeColorPopover();
  pickerLoaded ??= import("../../vendor/vanilla-colorful/hex-color-picker.js");
  const current = normalizeHex(pick.value);
  const recent = recentColors();
  const root = document.createElement("div");
  root.className = "fs-pop fs-color-pop";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", pick.label);
  root.innerHTML = `
    <div class="fs-pop-head">${pick.label}</div>
    <div class="fs-chips" role="group" aria-label="Drafting colors">${swatchesHtml(FILL_PRESETS, current)}</div>
    ${recent.length ? `<div class="fs-pop-sub">Recent</div><div class="fs-chips" role="group" aria-label="Recent colors">${swatchesHtml(recent.map((value) => ({ value, label: value })), current)}</div>` : ""}
    <hex-color-picker class="fs-picker"></hex-color-picker>
    <label class="fs-hex"><span aria-hidden="true">#</span><input type="text" spellcheck="false" autocomplete="off" maxlength="7" aria-label="Hex code" value="${(current ?? "").replace("#", "")}" placeholder="1e6fd9" /></label>
    <p class="fs-pop-error" role="alert" hidden></p>`;
  document.body.append(root);
  const picker = root.querySelector("hex-color-picker") as (HTMLElement & { color: string }) | null;
  const hexField = root.querySelector<HTMLInputElement>(".fs-hex input")!;
  const error = root.querySelector<HTMLElement>(".fs-pop-error")!;
  void pickerLoaded.then(() => {
    if (picker) picker.color = current ?? "#000000";
  });
  let dragged: string | null = null;

  const commit = (raw: string): boolean => {
    const hex = normalizeHex(raw);
    if (!hex) {
      error.hidden = false;
      error.textContent = "Type a hex code, like 1e6fd9 or #1e6fd9.";
      hexField.setAttribute("aria-invalid", "true");
      return false;
    }
    const refused = pick.onPick(hex);
    if (typeof refused === "string") {
      error.hidden = false;
      error.textContent = refused;
      return false;
    }
    error.hidden = true;
    hexField.removeAttribute("aria-invalid");
    remember(hex);
    pick.anchor.style.setProperty("--swatch", hex);
    return true;
  };

  root.addEventListener("click", (event) => {
    const chip = (event.target as Element).closest<HTMLElement>("[data-pick]");
    if (chip && commit(chip.dataset.pick!)) close();
  });
  picker?.addEventListener("color-changed", (event) => {
    dragged = (event as CustomEvent<{ value: string }>).detail.value;
    hexField.value = dragged.replace("#", "");
    pick.anchor.style.setProperty("--swatch", dragged);
  });
  // The picker's drag ends on the window; commit once, there.
  const release = (): void => {
    if (dragged) {
      commit(dragged);
      dragged = null;
    }
  };
  window.addEventListener("pointerup", release);
  hexField.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      if (commit(hexField.value)) close();
    }
  });
  hexField.addEventListener("change", () => {
    if (normalizeHex(hexField.value) && commit(hexField.value) && picker) picker.color = normalizeHex(hexField.value)!;
  });

  const onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      pick.anchor.focus();
    }
  };
  const onDown = (event: PointerEvent): void => {
    if (!root.contains(event.target as Node) && !pick.anchor.contains(event.target as Node)) close();
  };
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("pointerdown", onDown, true);
  const stop = floatBeside(root, pick.anchor, { placement: "left-start", gap: 8, fitHeight: true, minHeight: 200 });

  function close(): void {
    if (!open || open.root !== root) return;
    release();
    stop();
    window.removeEventListener("pointerup", release);
    document.removeEventListener("keydown", onKey, true);
    document.removeEventListener("pointerdown", onDown, true);
    root.remove();
    open = null;
  }
  open = { root, close };
  (root.querySelector<HTMLElement>('[aria-pressed="true"]') ?? root.querySelector<HTMLElement>(".fs-chip"))?.focus();
}
