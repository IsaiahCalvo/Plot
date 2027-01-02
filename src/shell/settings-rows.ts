/** The pieces every Settings section is built from (Survey's AccountSettings rows, buttons and switch). */
import { busyLabelHtml } from "./busy-label.ts";

export function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export function group(title: string, body: string, id = ""): string {
  return `<div class="settings-group"${id ? ` aria-labelledby="${id}"` : ""}><h3 class="settings-group-title"${id ? ` id="${id}"` : ""}>${esc(title)}</h3>${body}</div>`;
}

/**
 * One setting, Survey's row (AccountSettings .account-pref-row): its name and
 * a short hint on the left, the control on the right. `action` lines the
 * button up with the words' middle, as Survey's account rows do. `state` is a
 * word after the name, such as On.
 */
export function row(name: string, value: string, hint = "", options: { action?: boolean; nameId?: string; extra?: string; attrs?: string; hintLink?: string; state?: string } = {}): string {
  const kind = `settings-row${options.action ? " settings-action-row" : ""}${options.extra ? ` ${options.extra}` : ""}`;
  const id = options.nameId ? ` id="${options.nameId}"` : "";
  const words = hint || options.hintLink ? `<span class="settings-row-hint">${esc(hint)}${options.hintLink ? ` ${options.hintLink}` : ""}</span>` : "";
  return `<div class="${kind}"${options.attrs ? ` ${options.attrs}` : ""}><div class="settings-row-words"><span class="settings-row-name"${id}>${esc(name)}${options.state ? `<span class="settings-row-state">${esc(options.state)}</span>` : ""}</span>${words}</div>${value ? `<div class="settings-row-value">${value}</div>` : ""}</div>`;
}

/** Survey's small (28px) outlined Settings button. */
export function button(words: string, attrs: string, kind = "", doing = ""): string {
  return `<button type="button" class="settings-btn${kind ? ` ${kind}` : ""}" ${attrs}>${busyLabelHtml(esc(words), esc(doing), Boolean(doing))}</button>`;
}

/** Survey's on or off switch (.account-switch), named by its row. */
export function switchHtml(id: string, on: boolean, labelledBy: string): string {
  return `<button type="button" class="settings-switch" role="switch" aria-checked="${on}" aria-labelledby="${labelledBy}" data-settings-switch="${id}"><span class="settings-switch-track" aria-hidden="true"></span></button>`;
}

/** A row whose control is a switch. */
export function switchRow(id: string, name: string, on: boolean, hint: string): string {
  const nameId = `settings-pref-${id}`;
  return row(name, switchHtml(id, on, nameId), hint, { nameId });
}

/** A row whose control is a few buttons, one of them pressed (Survey's ButtonGroup). */
export function choiceRow(id: string, name: string, choices: readonly { value: string; label: string; says?: string }[], chosen: string, hint: string): string {
  const nameId = `settings-pref-${id}`;
  const buttons = choices
    .map((one) => `<button type="button" class="p-seg-btn" data-settings-choice="${id}" data-value="${esc(one.value)}" aria-pressed="${one.value === chosen}"${one.says ? ` aria-label="${esc(one.says)}"` : ""}>${esc(one.label)}</button>`)
    .join("");
  return row(name, `<div class="p-seg settings-seg" role="group" aria-labelledby="${nameId}">${buttons}</div>`, hint, { nameId });
}

/** Survey's one note at the top of a pane: a calm alert, or the saved message. */
export type SettingsNote = { readonly kind: "error" | "message"; readonly words: string };

export function noteHtml(note: SettingsNote | null): string {
  if (!note) return "";
  return `<div class="settings-note is-${note.kind}" role="${note.kind === "error" ? "alert" : "status"}">${esc(note.words)}</div>`;
}
