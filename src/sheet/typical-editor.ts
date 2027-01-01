import { PHOTO_ACCEPT } from "../shell/photo-file.ts";
import type { PlotDocument } from "../document/model.ts";
import { cableSpecText } from "../document/device-links.ts";
import { typicalCode, typicalHeading, TYPICAL_KIND_INFO, type Typical } from "../document/typicals.ts";
import { icon } from "../shell/icons.ts";
import { ratingsSummary } from "../document/part-ratings.ts";
import { landingParts, wiringWarnings } from "../document/typical-wiring-check.ts";
import { cableDatalistHtml, CABLE_HELP, CABLE_HINT } from "./typical-fields.ts";
import { blockLabel, tileWords } from "./stencil.ts";
import { typicalSheetOf } from "../document/detail-sheets.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { typicalMovesHtml } from "./mounting-heights-pane.ts";
import { generatedColumn } from "../document/typical-drawing.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";

/**
 * The open Typical's form in the Typicals panel, on the right panel's 28 px
 * rows. It takes the pane alone, with All Typicals at the top to go back, as
 * Visio's Shape Data window shows only the picked shape: under the list it
 * opened out of sight at the pane's foot (Isaiah, 2026-10-21). It holds code, title, drawing (picture or another firm's detail), keyed parts,
 * operation, notes, default cable and label rule, pin, and which Blocks give
 * it by default. Fields carry `data-ty-key` so focus comes back after a save.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function row(label: string, value: string, attrs = ""): string {
  return `<div class="pp-row" ${attrs}><span class="pp-label">${esc(label)}</span><div class="pp-val">${value}</div></div>`;
}

function field(key: string, value: string, label: string, edit: boolean, extra = ""): string {
  return `<label class="pp-input"><input type="text" data-kind="name" ${edit ? "" : "readonly"} data-ty-key="${key}" data-ty-field="${key}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(label)}" spellcheck="false" autocomplete="off" ${extra} /></label>`;
}

function area(key: string, value: string, label: string, edit: boolean, placeholder = ""): string {
  const lines = Math.min(6, Math.max(2, value.split("\n").length));
  return `<label class="pp-input pp-text pp-grow"><textarea data-kind="text" rows="${lines}" ${edit ? "" : "readonly"} data-ty-key="${key}" data-ty-field="${key}" data-was="${esc(value)}" aria-label="${esc(label)}" placeholder="${esc(placeholder)}">${esc(value)}</textarea></label>`;
}

function drawingHtml(typical: Typical, edit: boolean): string {
  const kind = typical.drawing.kind === "reference" ? "reference" : typical.drawing.kind === "generated" ? "generated" : "image";
  const seg = (value: string, label: string): string =>
    `<button type="button" class="seg-item" data-ty-drawing-kind="${value}" aria-pressed="${kind === value}" ${edit ? "" : "disabled"}>${label}</button>`;
  const generated = typical.wiring ? seg("generated", "Generated") : "";
  const segs = `<div class="seg pp-seg" role="group" aria-label="Drawing">${generated}${seg("image", "Picture")}${seg("reference", "Other firm")}</div>`;
  // Three answers need the panel's full width; two still fit the value column.
  const choose = generated ? `<p class="p-group">Drawing</p>${segs}` : row("Drawing", segs);
  const drawing = typical.drawing;
  if (drawing.kind === "reference") {
    return `${choose}
      ${row("Page", field("ref-sheet", drawing.sheet, "Other firm's page, like A-708", edit))}
      ${row("Detail", `<div class="pp-pair">${field("ref-detail", drawing.detail, "Detail", edit)}${field("ref-sub", drawing.subDetail, "Sub-detail", edit)}</div>`)}`;
  }
  const picture = drawing.kind === "image"
    ? `<img class="ty-thumb" src="data:${drawing.mimeType};base64,${drawing.bytesBase64}" alt="${esc(`${typicalCode(typical)} drawing`)}" />
       <p class="ty-hint">${esc(drawing.source ? `A picture copied from ${sourceWords(drawing.source)} until Plot draws this one.` : `${drawing.widthPx} by ${drawing.heightPx} px`)}</p>`
    : drawing.kind === "generated"
      ? `<p class="ty-hint">${typical.wiring ? "Drawn from its parts and wiring. Edit terminals below and the detail Page redraws." : "No wiring to draw from yet, so the detail Page prints Typical to be issued."}</p>`
      : `<p class="ty-hint">No drawing yet. Import a PNG, JPG or a PDF page and crop it.</p>`;
  const importer = edit
    ? `<label class="p-btn ty-file">${icon("image", 14)}Import picture<input type="file" accept=".pdf,application/pdf,${PHOTO_ACCEPT}" data-ty-import aria-label="Import a picture or PDF page for this Typical's drawing" /></label>
       ${drawing.kind === "image" ? `<button type="button" class="p-btn is-ghost" data-ty-clear-picture>Remove</button>` : ""}`
    : "";
  return `${choose}<div class="ty-drawing">${picture}<div class="pp-actions">${importer}</div></div>`;
}

function partsHtml(typical: Typical, edit: boolean): string {
  const rows = typical.parts.map((part, index) => {
    const at = `data-ty-part="${index}"`;
    // The maker and part number boxes have no row label, so each names itself until filled (UI audit 26).
    const input = (key: string, value: string, label: string, hint = ""): string =>
      `<label class="pp-input"><input type="text" data-kind="name" ${edit ? "" : "readonly"} ${at} data-ty-key="part-${index}-${key}" data-ty-part-field="${key}" value="${esc(value)}" data-was="${esc(value)}" aria-label="${esc(`Part ${part.key} ${label}`)}"${hint ? ` placeholder="${esc(hint)}"` : ""} spellcheck="false" autocomplete="off" /></label>`;
    // Each leaf and Part of the lock (KAL-625): the Bill of Materials buys the row twice on a pair of doors, or not at all.
    const flag = (key: "perLeaf" | "partOfLock", on: boolean, words: string, tip: string): string =>
      `<label class="p-check ty-by-others" title="${esc(tip)}"><input type="checkbox" ${at} data-ty-key="part-${index}-${key}" data-ty-part-field="${key}" ${on ? "checked" : ""} ${edit ? "" : "disabled"} /><span>${words}</span></label>`;
    return `<div class="ty-part">
        <span class="ty-key num" aria-hidden="true">${part.key}</span>
        ${input("description", part.description, "description")}
        <button type="button" class="p-btn is-icon" data-ty-part-delete="${index}" aria-label="${esc(`Delete part ${part.key}`)}" ${edit ? "" : "disabled"}>${icon("trash", 16)}</button>
        <span></span>
        <div class="ty-part-more">${input("maker", part.maker, "maker", "Maker")}${input("partNumber", part.partNumber, "part number", "Part no.")}</div>
        <span></span>
        <div class="ty-part-checks"><label class="p-check ty-by-others"><input type="checkbox" ${at} data-ty-key="part-${index}-byOthers" data-ty-part-field="byOthers" ${part.byOthers ? "checked" : ""} ${edit ? "" : "disabled"} /><span>By others</span></label>
        <label class="p-check ty-by-others"><input type="checkbox" ${at} data-ty-key="part-${index}-existing" data-ty-part-field="existing" ${part.existing ? "checked" : ""} ${edit ? "" : "disabled"} /><span>Existing</span></label>
        ${flag("perLeaf", part.perLeaf === true, "Each leaf", "On a pair of doors, buy this part for each leaf")}
        ${flag("partOfLock", part.partOfLock === true, "Part of the lock", "Built into the lock: drawn and keyed, never bought on its own")}</div>
      </div>`;
  });
  return `<div class="ty-parts">${rows.join("")}<div class="pp-actions"><button type="button" class="p-btn" data-ty-part-add ${edit ? "" : "disabled"}>${icon("plus", 14)}Add part</button></div></div>`;
}

/** The Typical's wired parts, each with its terminal count, its specs and an "Edit part" button. */
function wiringHtml(typical: Typical, edit: boolean): string {
  const spec = typical.wiring;
  if (!spec) return "";
  const warnings = wiringWarnings(spec);
  const rows = landingParts(spec).map((part) => {
    const mine = wiringWarnings(spec, part.id).length;
    const specs = ratingsSummary(part);
    const facts = `${part.terminals.length} terminal${part.terminals.length === 1 ? "" : "s"}${mine ? ` · ${mine} to fix` : ""}${specs ? ` · ${specs}` : ""}`;
    return `<div class="ty-wire-row">
        <span class="ty-name">${esc(part.label)}<span class="ty-facts">${esc(facts)}</span></span>
        <button type="button" class="p-btn" data-ty-terminals="${esc(part.id)}" ${edit ? "" : "disabled"} aria-label="${esc(`Edit terminals and specs of the ${part.label}`)}">Edit part</button>
      </div>`;
  });
  const summary = warnings.length ? `<p class="ty-hint ty-wire-warn">${icon("warn", 12)}${esc(`${warnings.length} wiring ${warnings.length === 1 ? "problem" : "problems"}. ${warnings[0]!.text}`)}</p>` : "";
  return `<p class="p-group">Wiring</p><div class="ty-wiring">${rows.join("")}</div>${summary}`;
}

function blocksHtml(document: PlotDocument, typical: Typical, edit: boolean): string {
  const giving = document.stencil.blocks.filter((block) => block.defaultTypicalId === typical.id);
  const chips = giving.map((block) =>
    `<span class="ty-chip">${esc(blockLabel(document, block))}<button type="button" class="p-btn is-icon is-small" data-ty-block-clear="${esc(block.id)}" aria-label="${esc(`Stop giving ${typicalCode(typical)} to new ${block.name} Blocks`)}" ${edit ? "" : "disabled"}>${icon("x", 12)}</button></span>`,
  ).join("");
  const others = document.stencil.blocks.filter((block) => block.defaultTypicalId !== typical.id && block.categoryId !== "furniture");
  const options = [`<option value="">Give to a Block…</option>`, ...others.map((block) => `<option value="${esc(block.id)}">${esc(blockLabel(document, block))}</option>`)].join("");
  const picker = `<span class="pp-select"><select data-ty-block-give aria-label="Make this the default Typical of a Block" ${edit ? "" : "disabled"}>${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span>`;
  return row("Blocks", `<div class="ty-chips">${chips}${picker}</div>`, "data-tall");
}

/**
 * Ingress, egress and fire alarm say how a door works. A camera or speaker
 * Typical asked for them under "Camera operation" (bughunt 4), so they show
 * on a door, or on any Typical that already has words in them.
 */
function operationHtml(typical: Typical, edit: boolean): string {
  const op = typical.operation;
  const filled = [op.ingress, op.egress, op.fireAlarm].some((text) => text.trim() !== "");
  const head = `<p class="p-group">${esc(TYPICAL_KIND_INFO[typical.kind].label)} operation</p>`;
  if (typical.kind !== "door" && typical.kind !== "intercom" && !filled) return `<p class="p-group">Notes</p>`;
  return `${head}
      ${row("Ingress", area("ingress", op.ingress, "Ingress", edit), "data-tall")}
      ${row("Egress", area("egress", op.egress, "Egress", edit), "data-tall")}
      ${row("Fire alarm", area("fireAlarm", op.fireAlarm, "Fire alarm condition", edit), "data-tall")}`;
}


/** "SE-011 Rev2 p.95" as plain words: "SE-011 Rev 2, page 95". */
export function sourceWords(source: string): string {
  return source.replace(/\bRev(\d)/, "Rev $1").replace(/\s+p\.\s*(\d+)$/, ", page $1");
}

/** A subtitle like the library's own for this kind: a new Door Typical showed a camera's. */
const SUBTITLE_EXAMPLE: Record<Typical["kind"], string> = {
  door: "Card Reader Door, Electric Strike",
  camera: "Interior fixed dome, recessed",
  intercom: "Video intercom, surface mount",
  misc: "Panic button, under desk",
  av: "Ceiling speaker",
  network: "Wi-Fi Access Point, Ceiling",
  lens: "Interior strobe",
  clock: "Wireless clock, wall mount",
  alarm: "Wired motion sensor on an alarm zone",
};

/**
 * The way to the detail Sheet this Typical prints on. The form said "the detail Sheet redraws" while the desk
 * still showed the plan, and nothing in the pane led to that Sheet (second-path walk, 2026-11-10).
 */
function detailLink(document: PlotDocument, typical: Typical): string {
  const number = typicalSheetOf(document, typical.id);
  const sheet = number ? allSheets(document).find((item) => drawingNumber(item.id) === number) : undefined;
  if (!number || !sheet) return "";
  return row("Detail", `<button type="button" class="pp-btn pp-btn-inline" data-ty-detail="${esc(sheet.id)}" title="Open the Page this Typical's detail prints on">Show on ${esc(number)}</button>`);
}

/**
 * The Typical as it prints, at the top of its form, redrawn with every edit
 * below: the form changed the detail Sheet out of sight while the plan stayed
 * on the desk (Make panel layouts and typicals easy, 2026-11-13). A press on
 * it opens the detail Sheet. The generator's cache keys on the input, so a
 * repaint with no edit costs nothing.
 */
function livePreviewHtml(document: PlotDocument, typical: Typical): string {
  if (typical.drawing.kind !== "generated" || !typical.wiring) return "";
  const result = generatedColumn(typical, document.mountingHeights);
  if (!result?.ok) return "";
  const { box } = result.column;
  const pad = 0.06;
  const number = typicalSheetOf(document, typical.id);
  const sheet = number ? allSheets(document).find((item) => drawingNumber(item.id) === number) : undefined;
  const svg = `<svg viewBox="${-pad} ${-pad} ${box.w + pad * 2} ${box.h + pad * 2}" aria-hidden="true" preserveAspectRatio="xMidYMid meet">${generatedColumnSvg({ x: 0, y: 0, scale: 1, column: result.column, typicalId: typical.id })}</svg>`;
  const label = sheet ? `${typicalCode(typical)} as it prints. Open ${number}` : `${typicalCode(typical)} as it prints`;
  return sheet
    ? `<button type="button" class="ty-live" data-ty-detail="${esc(sheet.id)}" data-ty-live="${result.column.hash}" aria-label="${esc(label)}" title="${esc(label)}">${svg}</button>`
    : `<div class="ty-live" data-ty-live="${result.column.hash}" role="img" aria-label="${esc(label)}">${svg}</div>`;
}

export function typicalEditorHtml(document: PlotDocument, typical: Typical, edit: boolean): string {
  const info = TYPICAL_KIND_INFO[typical.kind];
  const code = `<div class="pp-pair">${field("family", typical.family, "Family letter", edit, 'maxlength="1"')}${field("number", String(typical.number), "Number", edit, 'inputmode="numeric"')}</div>`;
  const cable = cableSpecText(typical.defaultCable, document.cableTypes);
  return `<section class="ty-editor" data-ty-editor="${esc(typical.id)}" aria-label="${esc(`Edit ${typicalCode(typical)}`)}">
      <button type="button" class="ty-back" data-ty-close data-pane-back aria-label="Back to all Typicals">${icon("chevLeft", 14)}All Typicals</button>
      <div class="ty-editor-head"><h3 class="num" tabindex="-1" data-ty-editor-title>${esc(typicalHeading(typical))}</h3></div>
      ${livePreviewHtml(document, typical)}
      ${detailLink(document, typical)}
      ${row("Code", code)}
      ${row("", `<button type="button" class="pp-btn pp-btn-inline" data-ty-renumber="${esc(typical.family)}" ${edit ? "" : "disabled"} title="Number ${esc(typical.family)} Typicals 1, 2, 3 with no gaps">Close gaps in ${esc(typical.family)}</button>`)}
      ${row("Title", field("title", typical.title, "Title", edit, `placeholder="${esc(info.titleWord)}"`))}
      ${row("Subtitle", field("subtitle", typical.subtitle, "Subtitle", edit, `placeholder="${esc(SUBTITLE_EXAMPLE[typical.kind])}"`))}
      ${drawingHtml(typical, edit)}
      <p class="p-group">Parts</p>
      ${partsHtml(typical, edit)}
      ${wiringHtml(typical, edit)}
      ${typicalMovesHtml(document, typical)}
      ${operationHtml(typical, edit)}
      ${row("Notes", area("notes", typical.notes.join("\n"), "Notes, one per line", edit, "One note per line"), "data-tall")}
      <p class="p-group">Cable</p>
      ${row("Default", field("defaultCable", cable, "Default cable", edit, `list="pp-cable-codes" placeholder="${esc(CABLE_HINT)}" title="${esc(CABLE_HELP)}"`))}
      ${row("Label rule", field("cableLabelRule", typical.cableLabelRule, "Cable label rule", edit, 'placeholder="CR-D-xx-yy"'))}
      ${cableDatalistHtml(document)}
      ${blocksHtml(document, typical, edit)}
      <label class="p-check ty-pin"><input type="checkbox" data-ty-key="pinned" data-ty-field="pinned" ${typical.pinned ? "checked" : ""} ${edit ? "" : "disabled"} /><span>Print on the detail Pages even when no Block uses it</span></label>
      <div class="pp-actions ty-actions">
        <button type="button" class="p-btn" data-ty-duplicate ${edit ? "" : "disabled"} title="${esc(`A copy of ${typicalCode(typical)} with the next free ${typical.family} number, to change for this job`)}">${icon("duplicate", 14)}Duplicate</button>
        <button type="button" class="p-btn" data-ty-save-library ${edit ? "" : "disabled"}>Save back to library</button>
        <button type="button" class="p-btn is-ghost" data-ty-delete ${edit ? "" : "disabled"}>${icon("trash", 14)}Delete</button>
      </div>
    </section>`;
}
