import "../styles/place-marks.css";
import { NOTE_COLORS } from "../document/placed-marks.ts";
import { NOTE_MAX } from "../document/mark-facts.ts";
import { openColorPopover } from "./color-popover.ts";
import { homeDialogEsc as esc, openHomeDialog } from "./home-dialog.ts";
import { icon } from "./icons.ts";
import { customOn } from "./swatch-picker.ts";
import { tipAttrs } from "./tooltip.ts";

/** Survey's "New note" and "Note" dialog (StickyNoteHost.jsx): the words, a color, Add or Save. */

const LAST_COLOR = "plot.note.color";

/**
 * A row of round colors where one is on; the arrows move along it, as Survey's radio group. At its right the
 * rainbow button opens the color popover: a person can pick any color wherever they pick one (KAL-1064).
 */
export function dotRowHtml(input: { label: string; name: string; colors: readonly { label: string; hex: string }[]; on: string; size: "note" | "link" }): string {
  const at = input.colors.findIndex((color) => color.hex.toLowerCase() === input.on.toLowerCase());
  const own = at < 0;
  const dots = input.colors.map((color, index) => `<button type="button" role="radio" class="pm-dot is-${input.size}" style="background:${color.hex}" data-pm-dot="${color.hex}" aria-checked="${index === at}" tabindex="${index === Math.max(0, at) ? 0 : -1}" ${tipAttrs(color.label)}></button>`);
  const any = `<button type="button" class="pm-any is-${input.size}${own ? customOn(input.on) : ""}" data-pm-any aria-pressed="${own}" aria-haspopup="dialog" style="--swatch:${esc(input.on)}" ${tipAttrs("Any color")}>${icon("plus", 12)}</button>`;
  return `<span class="home-dialog-label" id="${input.name}-label">${esc(input.label)}</span><div class="pm-dots" role="radiogroup" aria-labelledby="${input.name}-label" data-pm-dots>${dots.join("")}${any}</div>`;
}

/** The row above at work: a dot, or a color from the popover, is handed to `onPick`. */
export function bindDotRow(row: HTMLElement, start: string, onPick: (hex: string) => void): void {
  const any = row.querySelector<HTMLElement>("[data-pm-any]")!;
  const dots = [...row.querySelectorAll<HTMLElement>("[data-pm-dot]")];
  let color = start;
  const take = (hex: string): void => {
    color = hex;
    const on = dots.findIndex((dot) => dot.dataset.pmDot!.toLowerCase() === hex.toLowerCase());
    dots.forEach((dot, index) => {
      dot.setAttribute("aria-checked", String(index === on));
      dot.tabIndex = index === Math.max(0, on) ? 0 : -1;
    });
    any.className = any.className.replace(/ is-on| is-light/g, "") + (on < 0 ? customOn(hex) : "");
    any.setAttribute("aria-pressed", String(on < 0));
    any.style.setProperty("--swatch", hex);
    onPick(hex);
  };
  bindRadios(row, "[data-pm-dot]", (dot) => take(dot.dataset.pmDot!));
  any.addEventListener("click", () => openColorPopover({ anchor: any, label: "Any color", value: color, onPick: take }));
}

/** Clicks and arrow keys on a set of radio buttons: one is on, and only that one is in the Tab order. */
export function bindRadios(root: HTMLElement, selector: string, onPick: (button: HTMLElement) => void): void {
  const all = (): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(selector)];
  const pick = (button: HTMLElement): void => {
    for (const each of all()) {
      each.setAttribute("aria-checked", String(each === button));
      each.tabIndex = each === button ? 0 : -1;
    }
    onPick(button);
  };
  root.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null;
    if (button) pick(button);
  });
  root.addEventListener("keydown", (event) => {
    const list = all();
    const at = list.indexOf(event.target as HTMLElement);
    const step = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (at < 0 || step === 0) return;
    event.preventDefault();
    const next = list[(at + step + list.length) % list.length]!;
    pick(next);
    next.focus();
  });
}

function lastColor(): string {
  try {
    const kept = localStorage.getItem(LAST_COLOR);
    if (kept && /^#[0-9a-f]{6}$/i.test(kept)) return kept;
  } catch {
    // Private windows refuse storage; the first color serves.
  }
  return NOTE_COLORS[0]!.hex;
}

export function openNoteDialog(input: { readonly note?: { readonly text: string; readonly color: string }; readonly readOnly?: boolean; readonly save: (note: { text: string; color: string }) => void }): void {
  const editing = Boolean(input.note);
  let color = input.note?.color ?? lastColor();
  const field = `<textarea class="pm-note-text" data-kind="text" aria-label="Note" placeholder="Write a note" rows="5" maxlength="${NOTE_MAX}" data-pm-note data-autofocus${input.readOnly ? " readonly" : ""}>${esc(input.note?.text ?? "")}</textarea>`;
  const started = input.note?.text ?? "";
  const dialog = openHomeDialog({
    title: editing ? "Note" : "New note",
    width: 360,
    form: true,
    scrimCloses: () => words.value === started,
    bodyHtml: `${field}${input.readOnly ? "" : dotRowHtml({ label: "Color", name: "pm-note-color", colors: NOTE_COLORS, on: color, size: "note" })}`,
    footerHtml: input.readOnly
      ? `<button type="button" class="home-dialog-btn" data-pm-cancel>Close</button>`
      : `<button type="button" class="home-dialog-btn" data-pm-cancel>Cancel</button><button type="submit" class="home-dialog-btn is-primary" data-pm-save>${editing ? "Save" : "Add"}</button>`,
  });
  const words = dialog.card.querySelector<HTMLTextAreaElement>("[data-pm-note]")!;
  const save = (): void => {
    if (input.readOnly || !dialog.isOpen()) return;
    try {
      localStorage.setItem(LAST_COLOR, color);
    } catch {
      // Not kept; the note still saves.
    }
    dialog.close();
    input.save({ text: words.value, color });
  };
  const dots = dialog.card.querySelector<HTMLElement>("[data-pm-dots]");
  if (dots) bindDotRow(dots, color, (hex) => (color = hex));
  dialog.card.querySelector("[data-pm-cancel]")!.addEventListener("click", () => dialog.close());
  dialog.card.addEventListener("submit", (event) => {
    event.preventDefault();
    save();
  });
  words.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      event.stopPropagation();
      save();
    }
  });
  words.focus();
  words.setSelectionRange(words.value.length, words.value.length);
}
