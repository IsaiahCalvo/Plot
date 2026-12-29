import { powerNotes } from "../document/circuit/check-power.ts";
import { switchStates } from "../document/circuit/walk.ts";
import { ratingsRequest, readRatingsAnswer, type RatingsAnswer } from "../document/part-ratings-ai.ts";
import { classOf, fieldsFor, givesPower, notKnown, NUMBER_FIELDS, PART_CLASSES, PART_CLASS_WORDS, POWER_KINDS, TAP_FIELDS, type NumberKey, type PartOutput, type PartRatings } from "../document/part-ratings.ts";
import { knownSheet, withKnown } from "../document/part-ratings-known.ts";
import type { PartSpec } from "../document/typical-gen/types.ts";
import { terminalText } from "../document/typical-wiring.ts";
import { icon } from "../shell/icons.ts";
import { esc, input, select, type EditorView } from "./terminal-editor-view.ts";
import { headlineHtml, reportFor } from "./terminal-trace.ts";

/**
 * The Specs section of the terminal editor (KAL-1009): what the part needs
 * and what it gives, typed by hand or filled by the user's own AI. Plot sends
 * nothing anywhere: it hands over a request to copy, and reads the answer
 * pasted back, which the user sees before any of it is saved.
 */

/** The "Fill with your AI" card, open under the section's head. */
export type SpecsAi = {
  /** The answer as pasted. */
  text: string;
  copied: "no" | "yes" | "failed";
};

export const newSpecsAi = (): SpecsAi => ({ text: "", copied: "no" });

/** The pasted answer against the part as it is now, or why it can't be read. */
export function readAi(part: PartSpec, ai: SpecsAi): { answer?: RatingsAnswer; error?: string } {
  if (!ai.text.trim()) return {};
  try {
    return { answer: readRatingsAnswer(part, ai.text) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Plot can't read this answer." };
  }
}

/** "ML" row "Volts in", with the sheet's page beside its label when Plot knows it. */
function field(part: PartSpec, key: string, label: string, body: string): string {
  const page = part.ratings?.pages?.[key];
  const from = page ? `<span class="te-spec-page" data-tip="${esc(`From page ${page}${part.ratings?.sheet ? ` of ${part.ratings.sheet}` : ""}`)}">p. ${esc(page)}</span>` : "";
  return `<div class="te-spec"><span class="te-spec-label">${esc(label)}${from}</span>${body}</div>`;
}

function unitInput(key: string, value: string, label: string, unit: string, ro: string, extra: string): string {
  const body = input(key, value, `${label}${unit ? `, ${unit}` : ""}`, ro, extra);
  return unit ? body.replace('class="pp-input"', 'class="pp-input has-unit te-unit"').replace("</label>", `<span class="pp-unit">${esc(unit)}</span></label>`) : body;
}

const options = (rows: readonly (readonly [string, string])[], now: string): string => rows.map(([value, words]) => `<option value="${esc(value)}" ${value === now ? "selected" : ""}>${esc(words)}</option>`).join("");
const KINDS: readonly (readonly [string, string])[] = [["", "Not known"], ...POWER_KINDS.map((k) => [k, k] as const)];
const BLANK = 'placeholder="Not known"';

function numberValue(part: PartSpec, key: NumberKey): string {
  const value = key === "drawMa" ? part.drawMa : (part.ratings as PartRatings | undefined)?.[key];
  return value === undefined ? "" : String(value);
}

function fieldsHtml(v: EditorView): string {
  const { part } = v;
  const ro = v.edit ? "" : "readonly";
  const off = v.edit ? "" : "disabled";
  const cls = classOf(part);
  const r = part.ratings ?? {};
  const out: string[] = [
    field(part, "class", "Type", select("spec:class", "Type of part", options(PART_CLASSES.map((c) => [c, PART_CLASS_WORDS[c]] as const), cls), `data-te-spec="class" ${off}`)),
    field(part, "inputVolts", "Volts in", unitInput("spec:inputVolts", r.inputVolts ?? "", "Volts in", "V", ro, `data-te-spec="inputVolts" ${BLANK}`)),
    field(part, "inputKind", "Kind of power in", select("spec:inputKind", "Kind of power in", options(KINDS, r.inputKind ?? ""), `data-te-spec="inputKind" ${off}`)),
  ];
  const asked = new Set(fieldsFor(cls).map((f) => f.key));
  for (const f of NUMBER_FIELDS) {
    const value = numberValue(part, f.key);
    // A value the part has shows whatever its type, so nothing saved is ever out of sight.
    if (!asked.has(f.key) && !value) continue;
    out.push(field(part, f.key, f.label, unitInput(`spec:${f.key}`, value, f.label, f.unit, ro, `data-te-spec="${f.key}" inputmode="decimal" ${BLANK}`)));
  }
  for (const f of TAP_FIELDS) {
    if (cls !== "speaker" && !r[f.key]) continue;
    out.push(field(part, f.key, f.label, unitInput(`spec:${f.key}`, r[f.key] ?? "", f.label, "W", ro, `data-te-spec="${f.key}" ${BLANK}`)));
  }
  if (part.poe || !["networkSwitch", "nvr", "powerSupply", "devicePower"].includes(cls)) {
    const classes = [["", "None"] as const, ...Array.from({ length: 9 }, (_x, i) => [String(i), `Class ${i}`] as const)];
    out.push(field(part, "poeClass", "PoE it takes", select("spec:poeClass", "PoE class it takes", options(classes, part.poe ? String(part.poe.class) : ""), `data-te-spec="poeClass" ${off}`)));
    if (part.poe) out.push(field(part, "poeWatts", "PoE, most watts", unitInput("spec:poeWatts", String(part.poe.watts), "PoE, most watts", "W", ro, `data-te-spec="poeWatts" inputmode="decimal"`)));
  }
  return `<div class="te-spec-grid">${out.join("")}</div>`;
}

function outputsHtml(v: EditorView): string {
  const { part } = v;
  if (!givesPower(part)) return "";
  const rows = part.ratings?.outputs ?? [];
  const ro = v.edit ? "" : "readonly";
  const off = v.edit ? "" : "disabled";
  const ends = part.terminals.filter((t) => t.role === "source+");
  const row = (o: PartOutput, i: number): string => {
    const cell = (key: string, value: string, words: string, extra = ""): string => input(`out:${i}:${key}`, value, `${o.name}, ${words}`, ro, `data-te-out="${i}:${key}" ${extra}`);
    const terminals = options([["", rows.length > 1 ? "Not set" : "All"], ...ends.map((t) => [t.name, terminalText(t)] as const)], o.terminal ?? "");
    return `<tr><td>${cell("name", o.name, "name")}</td><td>${cell("count", String(o.count ?? 1), "how many", 'inputmode="numeric"')}</td><td>${cell("volts", o.volts ?? "", "volts", 'placeholder="–"')}</td>
      <td>${select(`out:${i}:kind`, `${o.name}, kind of power`, options([["", "–"], ...POWER_KINDS.map((k) => [k, k] as const)], o.kind ?? ""), `data-te-out="${i}:kind" ${off}`)}</td><td>${cell("mA", o.mA === undefined ? "" : String(o.mA), "most mA each", 'inputmode="decimal" placeholder="–"')}</td>
      ${ends.length ? `<td>${select(`out:${i}:terminal`, `${o.name}, terminal`, terminals, `data-te-out="${i}:terminal" ${off}`)}</td>` : ""}
      <td class="te-del-cell"><button type="button" class="p-btn is-icon te-del" data-te-out-delete="${i}" data-te-key="outdel:${i}" aria-label="${esc(`Delete ${o.name}`)}" ${off}>${icon("trash", 16)}</button></td></tr>`;
  };
  const cols = ends.length ? 7 : 6;
  const page = part.ratings?.pages?.outputs;
  const empty = rows.length ? "" : `<tr><td colspan="${cols}" class="te-empty">No outputs yet. Add each kind the maker's sheet lists.</td></tr>`;
  const add = v.edit ? `<tfoot><tr><td colspan="${cols}"><button type="button" class="p-btn is-ghost te-add-btn" data-te-out-add data-te-key="outadd">${icon("plus", 14)}Add output</button>${page ? `<span class="te-spec-page">p. ${esc(page)}</span>` : ""}</td></tr></tfoot>` : "";
  return `<div class="te-outputs-scroll"><table class="te-grid te-outputs" aria-label="Power outputs"><colgroup><col><col class="te-c-many"><col class="te-c-volts"><col class="te-c-power"><col class="te-c-ma">${ends.length ? `<col class="te-c-term">` : ""}<col class="te-c-del"></colgroup>
    <thead><tr><th>Output</th><th>Many</th><th>Volts</th><th>Kind</th><th>mA each</th>${ends.length ? "<th>Terminal</th>" : ""}<th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows.map(row).join("")}${empty}</tbody>${add}</table></div>`;
}

function answerHtml(answer: RatingsAnswer): string {
  const rows = answer.found.map((f) => `<tr><td>${esc(f.label)}</td><td>${esc(f.words)}${f.was ? `<span class="te-was">was ${esc(f.was)}</span>` : ""}</td><td class="num">${f.page ? esc(f.page) : "–"}</td></tr>`).join("");
  const warn = (text: string): string => `<li class="te-warning">${icon("warn", 14)}<span>${esc(text)}</span></li>`;
  const notes = [...(answer.other ? [answer.other] : []), ...answer.skipped.map((s) => `Left out: ${s}`)];
  return `<table class="te-grid te-found" aria-label="Values in the answer"><colgroup><col class="te-c-found"><col><col class="te-c-page"></colgroup><thead><tr><th>Value</th><th>${esc(answer.product || "In the answer")}</th><th>Page</th></tr></thead><tbody>${rows}</tbody></table>
    ${notes.length ? `<ul class="te-warnings">${notes.map(warn).join("")}</ul>` : ""}
    <p class="ty-hint">Check each value against the maker's sheet before you use it.</p>`;
}

/** The card that takes the user's own AI from the sheet to the fields. */
function aiHtml(v: EditorView, ai: SpecsAi): string {
  const { answer, error } = readAi(v.part, ai);
  const copied = ai.copied === "yes";
  const byHand = ai.copied === "failed"
    ? `<p class="ty-hint" role="status">Plot can't copy it here. Select the words below and copy them.</p><label class="pp-input pp-text"><textarea rows="4" readonly data-kind="text" data-te-key="ai-request" aria-label="The request to copy">${esc(ratingsRequest(v.part))}</textarea></label>`
    : "";
  const use = answer ? `<button type="button" class="p-btn is-primary" data-te-ai-use data-te-key="ai-use">Use ${answer.found.length === 1 ? "this value" : `these ${answer.found.length} values`}</button>` : "";
  return `<div class="te-ai" role="group" aria-label="Fill with your AI">
      <div class="te-ai-step"><span class="te-ai-n num" aria-hidden="true">1</span><p>Copy this request. Paste it into your own AI (Claude, ChatGPT, Copilot or any other) and attach the maker's PDF.</p>
        <button type="button" class="p-btn te-ai-copy" data-te-ai-copy data-te-key="ai-copy" aria-label="${copied ? "Copied" : "Copy request"}">${icon(copied ? "check" : "copy", 14)}<span role="status">${copied ? "Copied" : "Copy request"}</span></button></div>
      ${byHand}
      <div class="te-ai-step"><span class="te-ai-n num" aria-hidden="true">2</span><p>Paste its answer here. Plot shows you each value before it saves any.</p></div>
      <label class="pp-input pp-text"><textarea rows="3" data-kind="text" data-te-ai-text data-te-key="ai-text" aria-label="Your AI's answer" placeholder="Paste the answer" spellcheck="false">${esc(ai.text)}</textarea></label>
      ${error ? `<ul class="te-warnings"><li class="te-warning" role="alert">${icon("warn", 14)}<span>${esc(error)}</span></li></ul>` : ""}
      ${answer ? answerHtml(answer) : ""}
      <div class="te-ai-foot"><button type="button" class="p-btn is-ghost" data-te-ai-close data-te-key="ai-close">Cancel</button>${use}</div>
    </div>`;
}

function notesHtml(v: EditorView): string {
  const raw = v.part;
  const { net, problems } = reportFor(v.spec);
  // The Circuit section lists these too, but it is a scroll away from the number just typed.
  const mine = problems.filter((p) => !p.excepted && p.parts?.includes(raw.id)).map((p) => `<li class="te-warning">${icon("warn", 14)}<span>${headlineHtml(p.text)}</span></li>`);
  const warnings = mine.length ? `<ul class="te-warnings">${mine.join("")}</ul>` : "";
  const lines = powerNotes(net, switchStates(net), raw.id);
  const blanks = notKnown(raw);
  const sheet = raw.ratings?.sheet;
  // Said once for the section: which numbers are Plot's own, and that a typed one wins.
  const filled = knownSheet(raw);
  const own = filled ? [`Plot filled in the numbers it knows for ${raw.productId} (${filled}). Type over one to use your own.`] : [];
  const words = [...lines, ...(blanks.length ? [`Not known yet: ${blanks.join(", ")}.`] : []), ...(sheet ? [`From the maker's sheet: ${sheet}.`] : []), ...own];
  return warnings + (words.length ? `<div class="te-spec-notes">${words.map((w) => `<p class="ty-hint">${esc(w)}</p>`).join("")}</div>` : "");
}

export function specsSectionHtml(v: EditorView): string {
  // The fields show what Plot knows of the product where the part has nothing of its own.
  const shown: EditorView = { ...v, part: withKnown(v.part) };
  const button = `<button type="button" class="p-btn is-ghost te-head-btn" data-te-ai-open data-te-key="ai-open" aria-expanded="${!!v.specsAi}" ${v.edit ? "" : "disabled"}>${icon("sparkle", 14)}Fill with your AI</button>`;
  return `<section class="te-section te-specs" aria-label="Specs">
      <div class="te-section-head"><p class="p-group">Specs</p>${button}</div>
      ${v.specsAi && v.edit ? aiHtml(v, v.specsAi) : ""}
      ${fieldsHtml(shown)}
      ${outputsHtml(shown)}
      ${notesHtml(v)}
    </section>`;
}
