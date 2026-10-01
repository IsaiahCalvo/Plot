import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { TERMINAL_KINDS } from "../document/typical-gen/types.ts";
import { landingKey, landingOf, landingParts, wiringWarnings, type WiringWarning } from "../document/typical-wiring-check.ts";
import { terminalText, wiresOn } from "../document/typical-wiring.ts";
import type { LibraryPart } from "../document/typicals-library-parts.ts";
import { icon } from "../shell/icons.ts";
import { keyText } from "../shell/keymap.ts";
import { cablesFor, devicePreviewSvg, wiringPreviewSvg } from "./terminal-preview.ts";

/**
 * The terminal editor's markup: KiCad's pin table on the left (one row per
 * terminal: grip, pin, name, kind, lead), the conductors with a "lands on"
 * dropdown each, the warnings with their fixes, and on the right the live
 * picture from the typical generator. Every field carries `data-te-key` so
 * the caret comes back after each edit repaints the dialog.
 */

export type EditorView = {
  readonly code: string;
  readonly spec: TypicalSpec;
  readonly part: PartSpec;
  readonly edit: boolean;
  readonly confirmDelete: string | null;
  readonly savingAs: boolean;
  readonly libraryParts: readonly LibraryPart[];
  readonly note: string | null;
  readonly wholeOpen: boolean;
};

export const esc = (s: string): string => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const KIND_WORD: Record<string, string> = { screw: "Screw", spring: "Spring", plain: "Plain" };

function input(key: string, value: string, label: string, ro: string, extra = ""): string {
  return `<label class="pp-input"><input type="text" data-te-key="${esc(key)}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(label)}" spellcheck="false" autocomplete="off" ${ro} ${extra}/></label>`;
}

function terminalRow(v: EditorView, index: number): string {
  const t = v.part.terminals[index]!;
  const ro = v.edit ? "" : "readonly";
  const name = terminalText(t);
  const wires = wiresOn(v.spec, v.part.id, t.name).map((w) => `${w.conductor.color} · ${w.cable.code}`);
  const kind = t.kind ?? "screw";
  const options = TERMINAL_KINDS.map((k) => `<option value="${k}" ${k === kind ? "selected" : ""}>${KIND_WORD[k]}</option>`).join("");
  const row = `<tr class="te-row" data-te-row="${esc(t.name)}" data-te-index="${index}">
      <td><button type="button" class="p-btn is-icon is-small te-grip" data-te-grip="${esc(t.name)}" data-te-key="grip:${esc(t.name)}" aria-label="${esc(`Move ${name}: drag, or ${keyText("sheet-earlier")} and ${keyText("sheet-later")}`)}" ${v.edit ? "" : "disabled"}>${icon("grip", 12)}</button></td>
      <td class="te-pin">${input(`pin:${t.name}`, t.pin ?? "", `${name} pin number`, ro, 'inputmode="numeric" placeholder="–"')}</td>
      <td class="te-name">${input(`name:${t.name}`, name, `Terminal ${index + 1} name`, ro)}${wires.length ? `<span class="te-wires">${esc(wires.join(", "))}</span>` : ""}</td>
      <td class="te-kind"><span class="pp-select"><select data-te-key="kind:${esc(t.name)}" aria-label="${esc(`${name} kind`)}" ${v.edit ? "" : "disabled"}>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></td>
      <td class="te-lead">${input(`lead:${t.name}`, t.lead ?? "", `${name} lead colour, for a pigtail`, ro, 'placeholder="–"')}</td>
      <td><button type="button" class="p-btn is-icon is-small" data-te-delete="${esc(t.name)}" data-te-key="delete:${esc(t.name)}" aria-label="${esc(`Delete terminal ${name}`)}" ${v.edit ? "" : "disabled"}>${icon("trash", 12)}</button></td>
    </tr>`;
  if (v.confirmDelete !== t.name) return row;
  const words = wiresOn(v.spec, v.part.id, t.name).map((w) => `${w.conductor.color} of ${w.cable.code}`).join(" and ");
  return `${row}<tr class="te-confirm"><td colspan="6"><p role="alert">${esc(`${words} ${words.includes(" and ") ? "are" : "is"} landed on ${name}.`)}</p>
      <div class="pp-actions"><button type="button" class="p-btn is-primary" data-te-unland-delete="${esc(t.name)}" data-te-key="confirm:${esc(t.name)}">Delete and unland</button>
      <button type="button" class="p-btn is-ghost" data-te-keep data-te-key="keep:${esc(t.name)}">Keep it</button></div></td></tr>`;
}

function landingSelect(v: EditorView, cable: string, index: number, label: string): string {
  const now = landingKey(landingOf(v.spec, cable, index));
  const opt = (key: string, words: string): string => `<option value="${esc(key)}" ${key === now ? "selected" : ""}>${esc(words)}</option>`;
  const parts = [v.part, ...landingParts(v.spec).filter((p) => p.id !== v.part.id)];
  const groups = parts.map((p) => `<optgroup label="${esc(p.label)}">${p.terminals.map((t) => opt(landingKey({ part: p.id, terminal: t.name }), terminalText(t))).join("")}</optgroup>`).join("");
  const known = now === "none" || now === "spare" || parts.some((p) => p.terminals.some((t) => landingKey({ part: p.id, terminal: t.name }) === now));
  const gone = known ? "" : opt(now, "A terminal that is gone");
  return `<span class="pp-select"><select data-te-key="land:${esc(cable)}#${index}" data-te-land="${esc(`${cable}#${index}`)}" aria-label="${esc(`${label} lands on`)}" ${v.edit ? "" : "disabled"}>
      ${gone}${opt("none", "Not landed")}${opt("spare", "Spare, cut in the box")}${groups}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
}

function conductorsHtml(v: EditorView): string {
  const cables = cablesFor(v.spec, v.part.id);
  if (cables.length === 0) return `<p class="ty-hint">No cable lands on this part yet. Land one from the cable's own part, or pick it below.</p>`;
  const rows = cables.flatMap((c) => c.conductors.map((k, i) => {
    const who = `${k.color} of ${c.code}`;
    return `<tr><td class="num">${esc(c.code)}</td><td>${esc(k.color)}</td><td class="te-land">${landingSelect(v, c.id, i, who)}</td>
      <td><button type="button" class="p-btn is-icon is-small" data-te-drop-conductor="${esc(`${c.id}#${i}`)}" data-te-key="dropc:${esc(`${c.id}#${i}`)}" aria-label="${esc(`Delete conductor ${who}`)}" ${v.edit ? "" : "disabled"}>${icon("trash", 12)}</button></td></tr>`;
  }));
  const add = v.edit
    ? `<div class="te-add-conductor"><span class="pp-select"><select data-te-key="addc-cable" aria-label="Cable for the new conductor">${cables.map((c) => `<option value="${esc(c.id)}">${esc(c.code)}</option>`).join("")}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>
       ${input("addc-color", "", "Colour of the new conductor", "", 'placeholder="Colour"')}<button type="button" class="p-btn" data-te-add-conductor data-te-key="addc">${icon("plus", 14)}Add conductor</button></div>`
    : "";
  return `<table class="te-grid te-conductors"><thead><tr><th>Cable</th><th>Colour</th><th>Lands on</th><th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows.join("")}</tbody></table>${add}`;
}

function warningHtml(w: WiringWarning, edit: boolean): string {
  const fix = !edit || w.kind === "twice" ? ""
    : w.kind === "unlanded"
      ? `<button type="button" class="p-btn is-ghost" data-te-fix="spare" data-te-target="${esc(`${w.cable}#${w.conductor}`)}" data-te-key="fix:${esc(`${w.cable}#${w.conductor}`)}">Mark spare</button>`
      : `<button type="button" class="p-btn is-ghost" data-te-fix="none" data-te-target="${esc(`${w.cable}#${w.conductor}`)}" data-te-key="fix:${esc(`${w.cable}#${w.conductor}`)}">Unland</button>`;
  return `<li class="te-warning">${icon("warn", 14)}<span>${esc(w.text)}</span>${fix}</li>`;
}

export { conductorsHtml, landingSelect, terminalRow, warningHtml };

export function editorBodyHtml(v: EditorView): string {
  const warnings = wiringWarnings(v.spec, v.part.id);
  const rows = v.part.terminals.map((_t, i) => terminalRow(v, i)).join("");
  return `<div class="te-left">
      ${libraryHtml(v)}
      <p class="p-group">Terminals (${v.part.terminals.length})</p>
      <table class="te-grid te-terminals"><thead><tr><th><span class="sr-only">Move</span></th><th>Pin</th><th>Name</th><th>Kind</th><th>Lead</th><th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows}</tbody></table>
      <div class="pp-actions"><button type="button" class="p-btn" data-te-add data-te-key="add" ${v.edit ? "" : "disabled"} data-tip="Add terminal" data-tip-key="${keyText("row-add")}">${icon("plus", 14)}Add terminal</button></div>
      <p class="p-group">Conductors</p>
      ${conductorsHtml(v)}
      <ul class="te-warnings" aria-live="polite">${warnings.length ? warnings.map((w) => warningHtml(w, v.edit)).join("") : `<li class="te-ok">${icon("check", 14)}<span>Every conductor is landed or spare.</span></li>`}</ul>
    </div>
    <div class="te-right">
      <div class="te-preview" data-te-preview>${devicePreviewSvg(v.spec, v.part)}</div>
      <p class="ty-hint">Drag a terminal along the box to move it. Drag a wire end onto a terminal to land it.</p>
      <details class="p-disclosure te-whole-wrap" data-te-whole ${v.wholeOpen ? "open" : ""}><summary>Whole wiring diagram</summary><div class="te-preview">${wiringPreviewSvg(v.spec)}</div></details>
    </div>`;
}

function libraryHtml(v: EditorView): string {
  if (!v.edit) return "";
  const options = [`<option value="">Use a library part…</option>`, ...v.libraryParts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)].join("");
  const save = v.savingAs
    ? `<div class="te-save-as">${input("save-name", "", "Name for the library part", "", `placeholder="${esc(`${v.part.label}, ${v.part.terminals.length} terminals`)}"`)}
        <button type="button" class="p-btn is-primary" data-te-save-confirm data-te-key="save-confirm">Save</button><button type="button" class="p-btn is-ghost" data-te-save-cancel data-te-key="save-cancel">Cancel</button></div>`
    : `<button type="button" class="p-btn" data-te-save-as data-te-key="save-as">Save part to library as…</button>`;
  return `<div class="te-tools"><span class="pp-select"><select data-te-key="use-part" data-te-use-part aria-label="Use a library part for this one">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>${save}</div>
    ${v.note ? `<p class="ty-hint" role="status">${esc(v.note)}</p>` : ""}`;
}
