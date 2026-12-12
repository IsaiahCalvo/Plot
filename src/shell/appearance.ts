import { icon } from "./icons.ts";

/**
 * Appearance (KAL-663, docs/suite/SUITE-RULES.md "Light and dark"): Light,
 * Dark, or Match system. The choice is saved on this device, never in the job
 * file. It sits on `<html>` as `data-theme="light"` or `data-theme="dark"`;
 * tokens.css takes every colour from that one attribute, so no component asks
 * which mode it is in.
 *
 * The page sets the attribute itself before the first paint (the inline
 * script in index.html, site.html and demo.html, a twin of `themeFor` below).
 * This module keeps it in step after that: a click on a choice, the system
 * switching while "Match system" is on, and another window changing it.
 * Until he picks, Plot opens light, as it did before.
 */
export type Appearance = "light" | "dark" | "system";
export type Theme = "light" | "dark";

export const APPEARANCE_KEY = "plot.appearance";

const CHOICES: readonly (readonly [Appearance, string])[] = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "Match system"],
];

/** What the stored word means; anything else is the default. */
export function readAppearance(stored: string | null | undefined): Appearance {
  return stored === "dark" || stored === "system" ? stored : "light";
}

/** The theme a choice paints, given what the system asks for. */
export function themeFor(choice: Appearance, systemDark: boolean): Theme {
  if (choice === "system") return systemDark ? "dark" : "light";
  return choice;
}

export function savedAppearance(): Appearance {
  try {
    return readAppearance(typeof localStorage === "undefined" ? null : localStorage.getItem(APPEARANCE_KEY));
  } catch {
    return "light";
  }
}

function systemDark(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Paint a choice: the attribute on `<html>`, and every Appearance control on the page. */
export function applyAppearance(choice: Appearance): void {
  if (typeof document === "undefined") return;
  const theme = themeFor(choice, systemDark());
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  for (const button of document.querySelectorAll<HTMLElement>("[data-appearance]")) {
    button.setAttribute("aria-pressed", String(button.dataset.appearance === choice));
  }
}

/** Save a choice on this device and paint it. */
export function setAppearance(choice: Appearance): void {
  try {
    if (choice === "light") localStorage.removeItem(APPEARANCE_KEY);
    else localStorage.setItem(APPEARANCE_KEY, choice);
  } catch {
    // A browser that blocks storage still gets the look for this visit.
  }
  applyAppearance(choice);
}

/** Light, Dark and Match system side by side; a click on one is handled below, wherever it sits. */
export function appearanceChoicesHtml(choice: Appearance = savedAppearance(), labelledBy = "appearance-label"): string {
  const items = CHOICES.map(
    ([value, label]) => `<button type="button" class="p-seg-btn" data-appearance="${value}" aria-pressed="${value === choice}">${label}</button>`,
  ).join("");
  return `<div class="p-seg" role="group" aria-labelledby="${labelledBy}">${items}</div>`;
}

/** The Appearance row of a menu: its name, and the three choices side by side. */
export function appearanceRowHtml(choice: Appearance = savedAppearance()): string {
  return `<div class="menu-appearance">${icon("appearance")}<span id="appearance-label">Appearance</span>${appearanceChoicesHtml(choice)}</div>`;
}

if (typeof document !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotAppearance) {
    marks.__plotAppearance = true;
    applyAppearance(savedAppearance());
    document.addEventListener("click", (event) => {
      const button = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-appearance]") : null;
      if (button) setAppearance(readAppearance(button.dataset.appearance));
    });
    if (typeof matchMedia === "function") {
      matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => applyAppearance(savedAppearance()));
    }
    window.addEventListener("storage", (event) => {
      if (event.key === APPEARANCE_KEY || event.key === null) applyAppearance(savedAppearance());
    });
  }
}
