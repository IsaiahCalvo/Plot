import type { PlotDocument } from "../document/model.ts";
import { HEIGHT_KINDS, jobMount, mountWords, refWords, type HeightKind } from "../document/mounting-heights.ts";
import { typicalHeightReport } from "../document/height-words.ts";
import { typicalWiring } from "../document/typical-gen-input.ts";
import { typicalCode, type Typical } from "../document/typicals.ts";
import { icon } from "../shell/icons.ts";

/**
 * Mounting heights in the Typicals panel (T14): the job's height for each
 * kind of part, what it is measured from, and the Typicals that draw it. A
 * change redraws every one of them. The open Typical's editor says what Plot
 * moved to keep ADA (T15).
 */

export const heightsPaneState = { open: false };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const cap = (text: string): string => text[0]!.toUpperCase() + text.slice(1);

function usedBy(document: PlotDocument, item: HeightKind): string[] {
  return document.typicals
    .filter((t) => typicalWiring(t)?.parts.some((p) => p.kind === item.kind && p.mount.ref === item.mount.ref))
    .map(typicalCode);
}

function heightRow(document: PlotDocument, item: HeightKind, edit: boolean): string {
  const mount = jobMount(document.mountingHeights, item.kind)!;
  const changed = document.mountingHeights?.[item.kind] !== undefined;
  const used = usedBy(document, item);
  const facts = [used.length ? `In ${used.join(", ")}` : "Not in this job", changed ? `default ${item.mount.heightIn} in` : ""].filter(Boolean).join(" · ");
  const value = String(mount.heightIn);
  const reset = changed
    ? `<button type="button" class="p-btn is-icon is-small" data-ty-height-reset="${item.kind}" aria-label="${esc(`Put the ${item.name} back on ${mountWords(item.mount, item.to)}`)}" title="Back to the default" ${edit ? "" : "disabled"}>${icon("undo", 12)}</button>`
    : "";
  return `<div class="ty-height-row${changed ? " is-changed" : ""}">
      <span class="ty-name"><span class="ty-height-name">${esc(cap(item.name))}</span><span class="ty-facts">${esc(facts)}</span></span>
      <label class="pp-input ty-height-in"><input type="text" data-kind="length" inputmode="decimal" ${edit ? "" : "readonly"} data-ty-key="height-${item.kind}" data-ty-height="${item.kind}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(`${cap(item.name)} height in inches ${refWords(item, mount.ref)}`)}" autocomplete="off" /></label>
      <span class="ty-height-ref">in ${esc(refWords(item, mount.ref))}</span>
      ${reset}
    </div>`;
}

/** The fold in the Typicals panel. Parts this job draws come first. */
export function mountingHeightsHtml(document: PlotDocument, edit: boolean): string {
  const rank = (item: HeightKind): number => (usedBy(document, item).length ? 0 : 1);
  const items = [...HEIGHT_KINDS].sort((a, b) => rank(a) - rank(b));
  const changed = Object.keys(document.mountingHeights ?? {}).length;
  return `<details class="ty-section p-disclosure" data-ty-fold="heights" ${heightsPaneState.open ? "open" : ""}>
      <summary>Mounting heights${changed ? ` (${changed} changed)` : ""}</summary>
      <div class="ty-heights">
        <p class="ty-hint">Change a height and every Typical with that part redraws. Plot still keeps ADA and moves a part when it must.</p>
        ${items.map((item) => heightRow(document, item, edit)).join("")}
      </div>
    </details>`;
}

/** The open Typical's moves and warnings, for its editor. Empty when it has no wiring. */
export function typicalMovesHtml(document: PlotDocument, typical: Typical): string {
  if (!typical.wiring) return "";
  const report = typicalHeightReport(typical, document.mountingHeights);
  const warn = report.warnings.map((text) => `<p class="ty-hint ty-wire-warn" role="note">${icon("warn", 12)}<span>${esc(text)}</span></p>`);
  const moves = report.moves.map((text) => `<p class="ty-hint ty-move">${esc(text)}</p>`);
  const none = warn.length + moves.length ? "" : `<p class="ty-hint">Every part sits at its set height.</p>`;
  return `<p class="p-group">Mounting heights</p><div class="ty-moves" data-ty-moves>${warn.join("")}${moves.join("")}${none}
      <button type="button" class="pp-btn pp-btn-inline" data-ty-heights-open>Change the job's heights</button></div>`;
}
