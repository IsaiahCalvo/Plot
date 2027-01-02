/**
 * The pieces every Settings page is built from (KAL-1088), as HTML: Survey's components/settingsRows.jsx, in the
 * classes all three apps share (vendor/survey-feel/home/settingsWindow.css). A row says what a thing is set to before
 * it says what it is for, and its button never says the row's name again.
 */
import { settingLabel } from "../vendor/survey-feel/home/settingsSections.js";
import { busyLabelHtml } from "./busy-label.ts";

export function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/** A card, with a heading only when its page has two or more. `setting` is for a card that is one setting. */
export function part(body: string, options: { title?: string; aside?: string; setting?: string; danger?: boolean } = {}): string {
  const id = options.title ? `settings-part-${options.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}` : "";
  const heading = options.title ? `<div class="kvset-heading"><h3 id="${id}">${esc(options.title)}</h3>${options.aside ?? ""}</div>` : "";
  return `<section class="kvset-part${options.danger ? " is-danger" : ""}"${id ? ` aria-labelledby="${id}"` : ""}${options.setting ? ` data-setting="${options.setting}"` : ""}>${heading}<div class="kvset-card">${body}</div></section>`;
}

export type RowInput = {
  /** The setting's id in the suite's list, which gives its name. */
  readonly id?: string;
  readonly name?: string;
  readonly nameId?: string;
  /** What it is for, in one plain sentence. `lineHtml` is for one with a link in it. */
  readonly line?: string | null;
  readonly lineHtml?: string;
  readonly bad?: boolean;
  /** What it is set to. */
  readonly state?: string | null;
  readonly stateHtml?: string;
  readonly tone?: "ok" | "bad";
  /** A maker's logo or a person's letter before the words. */
  readonly logo?: string;
  readonly wide?: boolean;
  /** Two controls: on a phone they stand under the words, which need the width. */
  readonly two?: boolean;
  readonly control?: string;
  readonly attrs?: string;
};

export function row(input: RowInput): string {
  const line = input.lineHtml ?? (input.line ? esc(input.line) : "");
  const state = input.stateHtml ?? (typeof input.state === "string" && input.state ? esc(input.state) : "");
  const kind = `kvset-row${line ? " has-line" : ""}${input.logo ? " is-service" : ""}${input.wide ? " is-wide" : ""}${input.two ? " is-two" : ""}`;
  const control = state || input.control ? `<div class="kvset-control">${state ? `<span class="kvset-state${input.tone ? ` is-${input.tone}` : ""}">${state}</span>` : ""}${input.control ?? ""}</div>` : "";
  return `<div class="${kind}"${input.id ? ` data-setting="${input.id}"` : ""}${input.attrs ? ` ${input.attrs}` : ""}>${input.logo ? `<span class="kvset-logo" aria-hidden="true">${input.logo}</span>` : ""}<div class="kvset-words"><div class="kvset-name"${input.nameId ? ` id="${input.nameId}"` : ""}>${esc(input.name ?? settingLabel(input.id ?? ""))}</div>${line ? `<p class="kvset-line${input.bad ? " is-bad" : ""}"${input.bad ? ' role="alert"' : ""}>${line}</p>` : ""}</div>${control}</div>`;
}

type ButtonInput = { readonly kind?: "accent" | "danger"; /** Said by a screen reader while it works; the button keeps its width. */ readonly doing?: string; readonly label?: string; readonly off?: boolean; readonly submit?: boolean };

export function button(words: string, attrs: string, { kind, doing = "", label, off = false, submit = false }: ButtonInput = {}): string {
  return `<button type="${submit ? "submit" : "button"}" class="kvset-btn${kind ? ` is-${kind}` : ""}" ${attrs}${label ? ` aria-label="${esc(label)}"` : ""}${doing ? ' aria-busy="true"' : ""}${off || doing ? " disabled" : ""}>${busyLabelHtml(esc(words), esc(doing), Boolean(doing))}</button>`;
}

/** A button that leads out of Settings. Mail and this tab's own pages open in place. */
export function link(words: string, href: string, { label = "", here = false }: { label?: string; here?: boolean } = {}): string {
  return `<a class="kvset-btn" href="${esc(href)}"${here || href.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener noreferrer"'}${label ? ` aria-label="${esc(label)}"` : ""}>${esc(words)}</a>`;
}

/** A row whose control is a switch. */
export function switchRow(id: string, on: boolean, line: string, more: Partial<RowInput> & { off?: boolean } = {}): string {
  const nameId = `settings-name-${id}`;
  return row({ id, nameId, line, ...more, control: `<button type="button" class="kvset-switch" role="switch" aria-checked="${on}" aria-labelledby="${nameId}" data-settings-switch="${id}"${more.off ? " disabled" : ""}></button>` });
}

type Choice = { readonly value: string; readonly label: string; readonly says?: string };

/** A row whose control is two or three buttons, one of them on. Long words take the card's width on a phone. */
export function choiceRow(id: string, options: readonly Choice[], value: string, line = ""): string {
  const nameId = `settings-name-${id}`;
  const buttons = options
    .map((one) => `<button type="button" role="radio" aria-checked="${one.value === value}" tabindex="${one.value === value ? 0 : -1}"${one.says ? ` aria-label="${esc(one.says)}"` : ""} data-settings-choice="${id}" data-value="${esc(one.value)}">${esc(one.label)}</button>`)
    .join("");
  const wide = options.length > 2 || options.map((one) => one.label).join("").length > 15;
  return row({ id, nameId, line, wide, control: `<div class="kvset-seg" role="radiogroup" aria-labelledby="${nameId}">${buttons}</div>` });
}

/** One value out of a list. */
export function pick(attrs: string, label: string, options: readonly (readonly [string, string])[], value: string, { off = false, width = 0 }: { off?: boolean; width?: number } = {}): string {
  return `<select class="kvset-pick" ${attrs} aria-label="${esc(label)}"${width ? ` style="width:${width}px"` : ""}${off ? " disabled" : ""}>${options.map(([key, name]) => `<option value="${esc(key)}"${key === value ? " selected" : ""}>${esc(name)}</option>`).join("")}</select>`;
}

/** What just went wrong, or went well. */
export function noteHtml(note: { readonly words: string; readonly bad: boolean } | null): string {
  return note ? `<div class="kvset-note${note.bad ? " is-bad" : ""}" role="${note.bad ? "alert" : "status"}">${esc(note.words)}</div>` : "";
}

/** A card that could not be read, with its way to try again. */
export function failed(words: string, attrs: string): string {
  return `<div class="kvset-row"><div class="kvset-words"><p class="kvset-line is-bad" role="alert">${esc(words)}</p></div><div class="kvset-control">${button("Try again", attrs)}</div></div>`;
}

export const empty = (words: string): string => `<p class="kvset-empty">${esc(words)}</p>`;

/** Rows still on their way, at their real size. */
export const waiting = (rows = 1, label = "Loading…"): string => `<div role="status" aria-label="${esc(label)}">${'<div class="kvset-row"><span class="kvset-wait"></span></div>'.repeat(rows)}</div>`;
