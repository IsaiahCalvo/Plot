import { installKeyboardLetters } from "../vendor/survey-feel/keyboardLetters.js";

/**
 * A key's letter and its place on a US keyboard are made to agree before any handler reads them, so a shortcut works on
 * a German, French, Russian or Greek keyboard too, and the keys that build a Japanese or Chinese word stay the word's.
 * Survey's file does it (KAL-1053). main.ts and site-entry.ts import this first: its listener stands ahead of the rest.
 */
const TYPING = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="color"]):not([type="file"]), textarea, [contenteditable]:not([contenteditable="false"])';

const typed = new WeakMap<object, string>();

/** What the key types, for a step that puts it into words: on a Russian keyboard "к", where `event.key` now says "r". */
export function typedKey(event: { readonly key: string }): string {
  return typed.get(event) ?? event.key;
}

if (typeof window !== "undefined") {
  const marks = globalThis as unknown as Record<string, boolean>;
  if (!marks.__plotKeyboards) {
    marks.__plotKeyboards = true;
    window.addEventListener("keydown", (event) => typed.set(event, event.key), true);
    installKeyboardLetters(TYPING);
  }
}
