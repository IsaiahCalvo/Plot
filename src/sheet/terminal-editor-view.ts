import type { PartSpec, TypicalSpec } from "../document/typical-gen/types.ts";
import { TERMINAL_KINDS } from "../document/typical-gen/types.ts";
import { landingKey, landingOf, landingParts } from "../document/typical-wiring-check.ts";
import { terminalText, wiresOn } from "../document/typical-wiring.ts";
import type { LibraryPart } from "../document/typicals-library-parts.ts";
import { icon } from "../shell/icons.ts";
import { keyText } from "../shell/keymap.ts";
import type { SpecsAi } from "./terminal-editor-specs.ts";
import type { TraceTarget } from "./terminal-trace.ts";

/**
 * The terminal editor's markup: KiCad's pin table on the left (one row per
 * terminal: grip, pin, name, wire, kind, lead), the conductors with a "lands
 * on" dropdown each, the warnings with their fixes, and on the right the live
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
  /** Why the last edit was refused, in words. */
  readonly refused?: string | null;
  /** The right pane shows the whole wiring diagram instead of this part. */
  readonly wholeOpen: boolean;
  /** The lit circuit on the whole wiring diagram. */
  readonly trace?: TraceTarget;
  /** The open "Fill with your AI" card of the Specs section. */
  readonly specsAi?: SpecsAi | null;
};

export const esc = (s: string): string => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const KIND_WORD: Record<string, string> = { screw: "Screw", spring: "Spring", plain: "Plain" };
const CARET = `<svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg>`;

export function input(key: string, value: string, label: string, ro: string, extra = ""): string {
  return `<label class="pp-input"><input type="text" data-kind="name" data-te-key="${esc(key)}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(label)}" spellcheck="false" autocomplete="off" ${ro} ${extra}/></label>`;
}

export function select(key: string, label: string, options: string, extra = ""): string {
  return `<span class="pp-select"><select data-te-key="${esc(key)}" aria-label="${esc(label)}" ${extra}>${options}</select>${CARET}</span>`;
}

/** Wire insulation words to a CSS color keyword, for the swatch beside a conductor. Content, not chrome. */
const WIRE_SWATCH: Record<string, string> = {
  red: "red", black: "black", white: "white", green: "green", orange: "darkorange", brown: "saddlebrown", blue: "royalblue",
  yellow: "gold", violet: "darkviolet", purple: "purple", gray: "gray", pink: "hotpink", tan: "tan", bare: "silver", drain: "silver",
};

function swatchColor(word: string): string | null {
  const key = word.trim().toLowerCase().replace(/^gr[ae]y$/, "gray");
  return WIRE_SWATCH[key] ?? null;
}

/** A small round swatch of a wire's color; a striped wire ("White/Orange") shows both halves. */
export function swatch(color: string): string {
  const [a, b] = color.split(/\s*[/-]\s*/).map(swatchColor);
  if (!a) return `<i class="te-swatch is-unknown" aria-hidden="true"></i>`;
  const fill = b ? `linear-gradient(135deg, ${a} 50%, ${b} 50%)` : a;
  return `<i class="te-swatch" style="background:${fill}" aria-hidden="true"></i>`;
}

function terminalRow(v: EditorView, index: number): string {
  const t = v.part.terminals[index]!;
  const ro = v.edit ? "" : "readonly";
  const name = terminalText(t);
  const wires = wiresOn(v.spec, v.part.id, t.name);
  const wireWords = wires.map((w) => `${w.conductor.color} ${w.cable.code}`).join(" + ");
  const kind = t.kind ?? "screw";
  const options = TERMINAL_KINDS.map((k) => `<option value="${k}" ${k === kind ? "selected" : ""}>${KIND_WORD[k]}</option>`).join("");
  const wireCell = wires.length
    ? `<span class="te-wire${wires.length > 1 ? " is-twice" : ""}" title="${esc(wireWords)}">${swatch(wires[0]!.conductor.color)}<span>${esc(wireWords)}</span></span>`
    : `<span class="te-wire is-none">–</span>`;
  const row = `<tr class="te-row" data-te-row="${esc(t.name)}" data-te-index="${index}">
      <td class="te-grip-cell"><button type="button" class="p-btn is-icon te-grip" data-te-grip="${esc(t.name)}" data-te-key="grip:${esc(t.name)}" aria-label="${esc(`Move ${name}: drag, or ${keyText("sheet-earlier")} and ${keyText("sheet-later")}`)}" ${v.edit ? "" : "disabled"}>${icon("grip", 12)}</button></td>
      <td class="te-pin">${input(`pin:${t.name}`, t.pin ?? "", `${name} pin number`, ro, 'inputmode="numeric" placeholder="–"')}</td>
      <td class="te-name">${input(`name:${t.name}`, name, `Terminal ${index + 1} name`, ro)}</td>
      <td class="te-wire-cell">${wireCell}</td>
      <td class="te-kind">${select(`kind:${t.name}`, `${name} kind`, options, v.edit ? "" : "disabled")}</td>
      <td class="te-lead">${input(`lead:${t.name}`, t.lead ?? "", `${name} lead color, for a pigtail`, ro, 'placeholder="–"')}</td>
      <td class="te-del-cell"><button type="button" class="p-btn is-icon te-del" data-te-delete="${esc(t.name)}" data-te-key="delete:${esc(t.name)}" aria-label="${esc(`Delete terminal ${name}`)}" ${v.edit ? "" : "disabled"}>${icon("trash", 16)}</button></td>
    </tr>`;
  if (v.confirmDelete !== t.name) return row;
  const words = wires.map((w) => `${w.conductor.color} of ${w.cable.code}`).join(" and ");
  return `${row}<tr class="te-confirm"><td colspan="7"><div class="te-confirm-box">${icon("warn", 14)}<p role="alert">${esc(`${words} ${words.includes(" and ") ? "are" : "is"} landed on ${name}.`)}</p>
      <button type="button" class="p-btn is-ghost" data-te-keep data-te-key="keep:${esc(t.name)}">Keep it</button>
      <button type="button" class="p-btn is-danger" data-te-unland-delete="${esc(t.name)}" data-te-key="confirm:${esc(t.name)}">Delete and unland</button></div></td></tr>`;
}

function landingSelect(v: EditorView, cable: string, index: number, label: string): string {
  const now = landingKey(landingOf(v.spec, cable, index));
  const opt = (key: string, words: string): string => `<option value="${esc(key)}" ${key === now ? "selected" : ""}>${esc(words)}</option>`;
  const parts = [v.part, ...landingParts(v.spec).filter((p) => p.id !== v.part.id)];
  const groups = parts.map((p) => `<optgroup label="${esc(p.label)}">${p.terminals.map((t) => opt(landingKey({ part: p.id, terminal: t.name }), terminalText(t))).join("")}</optgroup>`).join("");
  const known = now === "none" || now === "spare" || parts.some((p) => p.terminals.some((t) => landingKey({ part: p.id, terminal: t.name }) === now));
  const gone = known ? "" : opt(now, "A terminal that is gone");
  const state = !known ? "is-gone" : now === "none" ? "is-none" : now === "spare" ? "is-spare" : "";
  return `<span class="pp-select ${state}"><select data-te-key="land:${esc(cable)}#${index}" data-te-land="${esc(`${cable}#${index}`)}" aria-label="${esc(`${label} lands on`)}" ${v.edit ? "" : "disabled"}>
      ${gone}${opt("none", "Not landed")}${opt("spare", "Spare, cut in the box")}${groups}</select>${CARET}</span>`;
}

export { landingSelect, terminalRow };
export { conductorsHtml, editorBodyHtml, warningHtml } from "./terminal-editor-left.ts";
