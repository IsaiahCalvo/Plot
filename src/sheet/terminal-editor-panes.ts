import { icon } from "../shell/icons.ts";
import { MOD_TEXT } from "../shell/keymap.ts";
import { esc, input, select, type EditorView } from "./terminal-editor-view.ts";
import { devicePreviewSvg, wiringPreviewSvg } from "./terminal-preview.ts";
import { traceBarHtml } from "./terminal-trace.ts";

/**
 * The terminal editor's right pane and its footer. The pane is one stage
 * that fills the dialog's height: a segmented toggle picks this part or the
 * whole wiring diagram, and the picture zooms and pans as the desk does
 * (terminal-editor-camera.ts). The footer holds the library tools on the
 * left, secondary, and Done on the right, the one primary button.
 */

function zoomBar(): string {
  const btn = (zoom: string, label: string, body: string, cls = "is-icon"): string =>
    `<button type="button" class="p-btn ${cls}" data-te-zoom="${zoom}" data-te-key="zoom-${zoom}" aria-label="${esc(label)}" data-tip="${esc(label)}">${body}</button>`;
  return `<div class="te-zoom" role="group" aria-label="Zoom">
      ${btn("out", "Zoom out", icon("minus", 14))}
      ${btn("fit", "Zoom to fit", `<span class="te-zoom-pct num" data-te-zoom-pct>Fit</span>`, "is-ghost te-zoom-fit")}
      ${btn("in", "Zoom in", icon("plus", 14))}
    </div>`;
}

export function previewPaneHtml(v: EditorView): string {
  const view = v.wholeOpen ? "whole" : "part";
  const tab = (id: string, words: string): string =>
    `<button type="button" class="p-seg-btn" data-te-view="${id}" data-te-key="view-${id}" aria-pressed="${id === view}">${words}</button>`;
  const picture = v.wholeOpen ? wiringPreviewSvg(v.spec, v.trace ?? null) : devicePreviewSvg(v.spec, v.part);
  const hint = v.wholeOpen
    ? "The wiring diagram as the detail page prints it. Double-click a part for its terminals."
    : "Drag a terminal along the box to move it. Drag a wire end onto a terminal to land it.";
  const help = `<p class="ty-hint te-hint">${esc(hint)} <span class="te-keys">${MOD_TEXT} scroll or pinch zooms, dragging the paper pans, a double-click fits.</span></p>`;
  return `<div class="te-right">
      <div class="te-pane-head"><div class="p-seg te-views" role="group" aria-label="Picture">${tab("part", esc(v.part.label))}${tab("whole", "Whole wiring diagram")}</div></div>
      <div class="te-stage" data-te-stage="${view}" ${v.wholeOpen ? "data-te-whole" : "data-te-preview"} tabindex="0" role="group" aria-label="${esc(`${v.wholeOpen ? "Whole wiring diagram" : v.part.label}. Plus and minus zoom, 0 fits, arrows pan.`)}">
        ${picture}
        ${zoomBar()}
      </div>
      ${v.wholeOpen ? `<div class="te-say">${traceBarHtml(v.spec, v.trace ?? null)}${help}</div>` : help}
    </div>`;
}

export function editorFootHtml(v: EditorView): string {
  const options = [`<option value="">Use a library part…</option>`, ...v.libraryParts.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`)].join("");
  const tools = !v.edit
    ? `<p class="ty-hint te-foot-note">This job is read-only.</p>`
    : v.savingAs
      ? `<div class="te-save-as">${input("save-name", "", "Name for the library part", "", `placeholder="${esc(`${v.part.label}, ${v.part.terminals.length} terminals`)}"`)}
          <button type="button" class="p-btn" data-te-save-confirm data-te-key="save-confirm">Save to library</button><button type="button" class="p-btn is-ghost" data-te-save-cancel data-te-key="save-cancel">Cancel</button></div>`
      : `<div class="te-tools">${select("use-part", "Use a library part for this one", options, "data-te-use-part")}<button type="button" class="p-btn is-ghost" data-te-save-as data-te-key="save-as">Save part to library…</button></div>`;
  // A refusal reads here, where the room is already kept: a bar over the fields pushed the field he was typing in down.
  const status = v.refused ? `<p class="te-status is-refused" role="alert">${icon("warn", 14)}<span>${esc(v.refused)}</span></p>` : v.note ? `<p class="te-status" role="status">${icon("check", 14)}<span>${esc(v.note)}</span></p>` : "";
  return `<div class="te-foot">${tools}${status}<span class="te-foot-gap"></span>
      <button type="button" class="p-btn is-primary te-done" data-te-close data-te-key="done">Done</button></div>`;
}
