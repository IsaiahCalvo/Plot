/**
 * The keys he changed himself, Survey's way (customKeyboardShortcuts.js): click a key in Keyboard
 * shortcuts, press the new one. Kept on the device. This file holds the store, the rules for a new
 * key, and the one listener that turns a changed key back into the press Plot's handlers know, so
 * no handler reads the store. `keymap.ts` spells every key through it.
 *
 * A key here is a chord, written as Survey's: "mod+shift+z", "alt+q", "f3", "l". `mod` is Ctrl or ⌘.
 * main.ts imports this file first: its listener has to stand ahead of every other key listener.
 */

export const CUSTOM_KEYS_STORE = "plot:keyboard-shortcuts";

/** The parts of a key press this file reads. */
export type PressLike = {
  readonly key: string;
  readonly code?: string;
  readonly ctrlKey: boolean;
  readonly metaKey: boolean;
  readonly shiftKey: boolean;
  readonly altKey: boolean;
};

const CODE_KEYS: Readonly<Record<string, string>> = {
  BracketLeft: "[", BracketRight: "]", Equal: "=", Minus: "-", Slash: "/", Period: ".", Semicolon: ";", Comma: ",", NumpadAdd: "=", NumpadSubtract: "-",
};
const KEY_CODES: Readonly<Record<string, string>> = {
  "[": "BracketLeft", "]": "BracketRight", "=": "Equal", "-": "Minus", "/": "Slash", ".": "Period", ";": "Semicolon", ",": "Comma",
};

function fromCode(code: string): string | null {
  const letter = /^Key([A-Z])$/.exec(code)?.[1];
  if (letter) return letter.toLowerCase();
  return /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1] ?? CODE_KEYS[code] ?? null;
}

/** One of keymap.ts's bindings ("$mod+Shift+z", "Alt+Digit1", "PageDown") as a chord. */
export function chordOf(binding: string): string {
  const mods = binding.trim().split(/\b\+/);
  const key = mods.pop() ?? "";
  const has = (name: string): boolean => mods.includes(name);
  const word = fromCode(key) ?? key.toLowerCase();
  return [has("$mod") || has("Control") ? "mod" : "", has("Alt") ? "alt" : "", has("Shift") ? "shift" : "", word].filter(Boolean).join("+");
}

/** The chord a press makes, or null for a modifier on its own. */
export function eventChord(event: PressLike): string | null {
  const raw = String(event.key ?? "").toLowerCase();
  if (!raw || ["control", "meta", "alt", "shift", "dead", "unidentified", "altgraph", "capslock"].includes(raw)) return null;
  const mod = event.ctrlKey || event.metaKey;
  // "?" is its own key, however a keyboard types it.
  if (raw === "?" && !mod && !event.altKey) return "?";
  // Shift and Alt change what a key types ({ for [, œ for q), so those read the key itself.
  const key = /^[a-z0-9]$/.test(raw) ? raw : (fromCode(event.code ?? "") ?? (raw === "+" ? "=" : raw === " " ? "space" : raw));
  return [mod ? "mod" : "", event.altKey ? "alt" : "", event.shiftKey ? "shift" : "", key].filter(Boolean).join("+");
}

/** Survey changes letters, digits and marks; the F keys too here. Enter, Space, Escape and the arrows stay. */
export function canChange(chord: string): boolean {
  return /^(?:(?:mod|alt|shift)\+)*(?:[a-z0-9[\]=/.;-]|f\d{1,2})$/.test(chord);
}

function read(): Record<string, string> {
  try {
    const kept = JSON.parse(globalThis.localStorage?.getItem(CUSTOM_KEYS_STORE) ?? "{}") as unknown;
    if (!kept || typeof kept !== "object" || Array.isArray(kept)) return {};
    return Object.fromEntries(Object.entries(kept).filter(([from, to]) => canChange(from) && typeof to === "string" && canChange(to) && to !== from));
  } catch {
    return {};
  }
}

let saved: Record<string, string> = read();

function keep(next: Record<string, string>): void {
  saved = next;
  try {
    globalThis.localStorage?.setItem(CUSTOM_KEYS_STORE, JSON.stringify(next));
  } catch {
    // Blocked storage: the change holds for this visit.
  }
}

/** The key that does this now: his own, else Plot's. */
export function boundChord(chord: string): string {
  return saved[chord] ?? chord;
}

export function isChanged(chord: string): boolean {
  return saved[chord] !== undefined;
}

/** A binding as he has it now, in keymap.ts's own grammar, for spelling. */
export function boundBinding(binding: string): string {
  const to = saved[chordOf(binding)];
  if (to === undefined) return binding;
  const parts = to.split("+");
  const key = parts.pop()!;
  return [...parts.map((mod) => (mod === "mod" ? "$mod" : mod === "alt" ? "Alt" : "Shift")), KEY_CODES[key] === "Equal" || KEY_CODES[key] === "Minus" ? KEY_CODES[key]! : key.toUpperCase()].join("+");
}

/** What the browser keeps for itself, Survey's list. */
const BROWSER_KEYS = new Set(["mod+w", "mod+q", "mod+l", "mod+t", "mod+n", "mod+r", "mod+shift+w", "mod+shift+t"]);

/** Every key in use, with the name of what has it. */
export type KeyInUse = { readonly chord: string; readonly label: string };

/** Puts `pressed` in place of `original`. Null when it worked, else why not, in Survey's words. */
export function assignKey(original: string, pressed: string | null, inUse: readonly KeyInUse[]): string | null {
  if (!canChange(original)) return "This shortcut cannot be changed.";
  if (pressed !== original) {
    if (!pressed || !/^(?:(?:mod|alt|shift)\+)*[a-z0-9[\]=/.-]$/.test(pressed)) return "Press a letter or a key combination.";
    if (BROWSER_KEYS.has(pressed)) return "This key is used by your browser.";
  }
  const taken = inUse.find((one) => one.chord !== original && boundChord(one.chord) === pressed);
  if (taken) return `This key is already used by ${taken.label}.`;
  const next = { ...saved };
  if (pressed === original) delete next[original];
  else next[original] = pressed!;
  keep(next);
  return null;
}

/** Puts Plot's own key back. */
export function resetKey(original: string, inUse: readonly KeyInUse[]): string | null {
  if (inUse.some((one) => one.chord !== original && boundChord(one.chord) === original)) return "The default key is used by another shortcut. Change that shortcut first.";
  const next = { ...saved };
  delete next[original];
  keep(next);
  return null;
}

/** The press Plot's handlers wait for, made from a chord. */
export function pressFor(chord: string): PressLike & { readonly code: string } {
  const parts = chord.split("+");
  const key = parts.pop()!;
  const shiftKey = parts.includes("shift");
  const code = /^[a-z]$/.test(key) ? `Key${key.toUpperCase()}` : /^\d$/.test(key) ? `Digit${key}` : (KEY_CODES[key] ?? key.toUpperCase());
  return {
    key: /^f\d/.test(key) ? key.toUpperCase() : shiftKey ? key.toUpperCase() : key,
    code,
    // Ctrl by itself answers both of keymap.ts's mods, $mod and Control.
    ctrlKey: parts.includes("mod"),
    metaKey: false,
    shiftKey,
    altKey: parts.includes("alt"),
  };
}

/** Presses this file made. A letter's own handler reads them as the letter they stand for. */
const made = new WeakSet<object>();

/**
 * What one press means now: `null` leaves it alone, `"gone"` is a key he moved away from, else the
 * chord it stands for. A bare letter is left to `letterMeans`, since letters also type command names.
 */
export function meaningOf(chord: string | null, typing: boolean): string | "gone" | null {
  if (!chord) return null;
  const from = Object.keys(saved).find((key) => saved[key] === chord);
  const plain = !/^(?:mod|alt)\+/.test(chord);
  if (typing && plain) return null;
  if (from !== undefined) return /^[a-z]$/.test(chord) && /^[a-z]$/.test(from) ? null : from;
  if (saved[chord] === undefined || typing || /^[a-z]$/.test(chord)) return null;
  return "gone";
}

/** The tool letter a typed letter stands for, or null when he gave that letter's tool another key. */
export function letterMeans(event: { readonly key: string }): string | null {
  const key = event.key.toLowerCase();
  if (made.has(event)) return key;
  const from = Object.keys(saved).find((one) => saved[one] === key && /^[a-z]$/.test(one));
  return from ?? (saved[key] === undefined ? key : null);
}

/** The Keyboard shortcuts window while it waits for new keys: it gets the press before anything else does. */
let listening: ((event: KeyboardEvent) => void) | null = null;

export function listenForKey(take: ((event: KeyboardEvent) => void) | null): void {
  listening = take;
}

function typingIn(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || (target.matches("input, textarea, select") && !target.matches('[type="range"], [type="checkbox"], [type="radio"], [type="button"]')));
}

function onKey(event: KeyboardEvent): void {
  if (made.has(event)) return;
  if (listening) {
    if (event.type === "keydown") listening(event);
    return;
  }
  const means = meaningOf(eventChord(event), typingIn(event.target));
  if (means === null) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (means === "gone") return;
  const forward = new KeyboardEvent(event.type, { ...pressFor(means), repeat: event.repeat, bubbles: true, cancelable: true });
  made.add(forward);
  (event.target ?? document.body).dispatchEvent(forward);
}

if (typeof window !== "undefined") {
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("keyup", onKey, true);
}

/** Tests start clean. */
export function forgetKeysForTests(): void {
  saved = {};
}
