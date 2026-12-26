import { LOCK_HOMES, isLockCable } from "../document/typical-gen/lock-home.ts";
import type { CableSpec } from "../document/typical-gen/types.ts";
import { wiringWarnings, type WiringWarning } from "../document/typical-wiring-check.ts";
import { icon } from "../shell/icons.ts";
import { intercomDepths, WALL_MOUNTS, WALL_MOUNT_WORDS, wallMountOf, wallMountWords } from "../document/typical-gen/intercom-mount.ts";
import { keyText } from "../shell/keymap.ts";
import { previewPaneHtml } from "./terminal-editor-panes.ts";
import { specsSectionHtml } from "./terminal-editor-specs.ts";
import { esc, input, landingSelect, select, swatch, terminalRow, type EditorView } from "./terminal-editor-view.ts";
import { cablesFor } from "./terminal-preview.ts";
import { circuitSectionHtml, conductorNode, headlineHtml } from "./terminal-trace.ts";

/**
 * The left pane of the terminal editor (the pin table, the conductors and
 * the warnings) and the two panes together. Section heads carry their count
 * and their add button on the right, as Rayon's panel heads do.
 */

function sectionHead(title: string, count: number, button = ""): string {
  return `<div class="te-section-head"><p class="p-group">${esc(title)}<span class="te-count num">${count}</span></p>${button}</div>`;
}

/**
 * A lock cable's home run, one choice per cable: back to the access control
 * panel (Verkada, board and power in one unit) or to the lock power supply
 * (AMAG, Lenel, Genetec on Mercury boards, with an Altronix supply).
 */
function homeRunsHtml(v: EditorView, cables: readonly CableSpec[]): string {
  const rows = cables.filter((c) => isLockCable(v.spec, c)).map((c) => {
    const opts = LOCK_HOMES.map((h) => `<option value="${esc(h)}" ${h === c.home ? "selected" : ""}>${esc(h)}</option>`).join("");
    const label = `${c.code} home run`;
    return `<div class="te-home"><span class="te-home-label">${esc(label)}</span>${select(`home:${c.id}`, label, opts, `data-te-home="${esc(c.id)}" ${v.edit ? "" : "disabled"}`)}</div>`;
  });
  return rows.length ? `<div class="te-homes">${rows.join("")}</div>` : "";
}

/** A video intercom's wall mount, which sets its depth (intercom-mount.ts). Nothing for other parts. */
function wallMountHtml(v: EditorView): string {
  if (!intercomDepths(v.part)) return "";
  const now = wallMountOf(v.part);
  const opts = WALL_MOUNTS.map((m) => `<option value="${m}" ${m === now ? "selected" : ""}>${esc(WALL_MOUNT_WORDS[m])}</option>`).join("");
  const label = "Wall mount";
  return `<div class="te-homes"><div class="te-home"><span class="te-home-label">${label}</span>${select("wall-mount", label, opts, `data-te-wall-mount ${v.edit ? "" : "disabled"}`)}</div>
    <p class="ty-hint">${esc(wallMountWords(v.part.productId, now).replace(/^./, (c) => c.toUpperCase()))}.</p></div>`;
}

function conductorsHtml(v: EditorView): string {
  const cables = cablesFor(v.spec, v.part.id);
  if (cables.length === 0) return `<p class="ty-hint te-empty">No cable lands on this part yet. Land one from the cable's own part.</p>`;
  const rows = cables.flatMap((c) => c.conductors.map((k, i) => {
    const who = `${k.color} of ${c.code}`;
    return `<tr><td class="num te-cable">${esc(c.code)}</td><td class="te-color"><span class="te-wire">${swatch(k.color)}<span>${esc(k.color)}</span></span></td><td class="te-land">${landingSelect(v, c.id, i, who)}</td>
      <td class="te-trace-cell"><button type="button" class="p-btn is-icon is-ghost te-trace-btn" data-te-trace="${esc(conductorNode(c.id, i))}" data-te-key="trace:${esc(`${c.id}#${i}`)}" aria-label="${esc(`Trace ${who} end to end`)}" data-tip="Trace its circuit">${icon("route", 16)}</button></td>
      <td class="te-del-cell"><button type="button" class="p-btn is-icon te-del" data-te-drop-conductor="${esc(`${c.id}#${i}`)}" data-te-key="dropc:${esc(`${c.id}#${i}`)}" aria-label="${esc(`Delete conductor ${who}`)}" ${v.edit ? "" : "disabled"}>${icon("trash", 16)}</button></td></tr>`;
  }));
  const cableOptions = cables.map((c) => `<option value="${esc(c.id)}">${esc(c.code)}</option>`).join("");
  const add = v.edit
    ? `<tfoot><tr class="te-add-row"><td>${select("addc-cable", "Cable for the new conductor", cableOptions)}</td>
       <td>${input("addc-color", "", "Color of the new conductor", "", 'placeholder="New color"')}</td>
       <td colspan="3"><button type="button" class="p-btn is-ghost te-add-btn" data-te-add-conductor data-te-key="addc">${icon("plus", 14)}Add conductor</button></td></tr></tfoot>`
    : "";
  return `${homeRunsHtml(v, cables)}<table class="te-grid te-conductors"><colgroup><col class="te-c-cable"><col class="te-c-color"><col><col class="te-c-del"><col class="te-c-del"></colgroup>
    <thead><tr><th>Cable</th><th>Color</th><th>Lands on</th><th><span class="sr-only">Trace</span></th><th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows.join("")}</tbody>${add}</table>`;
}

function warningHtml(w: WiringWarning, edit: boolean): string {
  if (!edit || w.kind === "twice") return `<li class="te-warning">${icon("warn", 14)}<span>${headlineHtml(w.text)}</span></li>`;
  const target = `${w.cable}#${w.conductor}`;
  const fix = w.kind === "unlanded"
      ? `<button type="button" class="p-btn is-ghost" data-te-fix="spare" data-te-target="${esc(target)}" data-te-key="fix:${esc(target)}">Mark spare</button>`
      : `<button type="button" class="p-btn is-ghost" data-te-fix="none" data-te-target="${esc(target)}" data-te-key="fix:${esc(target)}">Unland</button>`;
  return `<li class="te-warning">${icon("warn", 14)}<span>${headlineHtml(w.text)}</span>${fix}</li>`;
}

export function editorBodyHtml(v: EditorView): string {
  const warnings = wiringWarnings(v.spec, v.part.id);
  const rows = v.part.terminals.map((_t, i) => terminalRow(v, i)).join("");
  const conductors = cablesFor(v.spec, v.part.id).reduce((n, c) => n + c.conductors.length, 0);
  const addTerminal = `<button type="button" class="p-btn is-ghost te-head-btn" data-te-add data-te-key="add" ${v.edit ? "" : "disabled"} data-tip="Add terminal" data-tip-key="${keyText("row-add")}">${icon("plus", 14)}Add terminal</button>`;
  const empty = v.part.terminals.length === 0 ? `<tr><td colspan="7" class="te-empty">No terminals yet. Add the first one.</td></tr>` : "";
  return `<div class="te-left" data-te-left>
      ${specsSectionHtml(v)}
      <section class="te-section" aria-label="Terminals">
        ${wallMountHtml(v)}
        ${sectionHead("Terminals", v.part.terminals.length, addTerminal)}
        <table class="te-grid te-terminals"><colgroup><col class="te-c-grip"><col class="te-c-pin"><col><col class="te-c-wire"><col class="te-c-kind"><col class="te-c-lead"><col class="te-c-del"></colgroup>
          <thead><tr><th><span class="sr-only">Move</span></th><th>Pin</th><th>Name</th><th>Wire</th><th>Kind</th><th>Lead</th><th><span class="sr-only">Delete</span></th></tr></thead><tbody>${rows}${empty}</tbody></table>
      </section>
      <section class="te-section" aria-label="Conductors">
        ${sectionHead("Conductors", conductors)}
        ${conductorsHtml(v)}
        <ul class="te-warnings" aria-live="polite">${warnings.length ? warnings.map((w) => warningHtml(w, v.edit)).join("") : `<li class="te-ok">${icon("check", 14)}<span>Every conductor is landed or spare.</span></li>`}</ul>
      </section>
      ${circuitSectionHtml(v.spec, v.trace ?? null, sectionHead)}
    </div>
    ${previewPaneHtml(v)}`;
}

export { conductorsHtml, warningHtml };
