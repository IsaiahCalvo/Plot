import type { PlotDocument } from "../document/model.ts";
import { HAND_SCALES, handScaleWords, typedPartsOf, type HandLayout } from "../document/hand-gear.ts";
import { stencilParts, STENCIL_GROUPS, typedPart, type HandPart, type PartRef } from "../document/hand-parts.ts";
import { icon } from "../shell/icons.ts";
import { paneCloseHtml } from "../shell/pane-close.ts";

/**
 * The Equipment Stencil (BUILD-PLAN slice 18): the left rail on a layout he
 * draws himself. Catalog parts by kind, each tile a small picture of the
 * box's shape, then "Your parts" (part numbers typed anywhere in the job)
 * and a form to type a new one. Drag a tile onto the drawing and it lands at
 * its real size, snapped to a rack's U rows or the grid; a click puts it in
 * the first clear spot. The rail's foot sets the Sheet's scale.
 */

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Rack gear seen from the front, as a rack shows it: a panel with its two
 * mounting ears and a row of ports. To scale a 1U part is a 19 x 1.75 in
 * sliver, which read as a divider line in the tile (UI audit 9), so the
 * panel is at least 8 units tall and grows a little with each U.
 */
function rackGearFigure(units: number): string {
  const h = Math.min(22, 6 + units * 3);
  const y = (30 - h) / 2;
  const ears = `<line x1="5.5" x2="5.5" y1="${y}" y2="${y + h}"/><line x1="24.5" x2="24.5" y1="${y}" y2="${y + h}"/>`;
  const ports = Array.from({ length: 5 }, (_, i) => `<rect class="gear-port" x="${8 + i * 3}" y="${y + h / 2 - 1}" width="2" height="2"/>`).join("");
  return `<svg class="gear-fig is-rackGear" viewBox="0 0 30 30" aria-hidden="true"><rect x="2" y="${y}" width="26" height="${h}" rx="0.5"/>${ears}${ports}</svg>`;
}

/** A tile's picture: the box's shape, to scale against the tile's square; a rack shows its rows. */
function figure(p: HandPart): string {
  if (p.role === "rackGear") return rackGearFigure(p.units ?? 1);
  const k = 26 / Math.max(p.size.w, p.size.h);
  const w = Math.max(3, p.size.w * k), h = Math.max(2, p.size.h * k);
  const x = (30 - w) / 2, y = (30 - h) / 2;
  const rows = p.role === "rack" ? Array.from({ length: Math.min(p.units ?? 0, 12) }, (_, i) => `<line x1="${x + 2}" x2="${x + w - 2}" y1="${y + 2 + ((h - 4) * (i + 1)) / (Math.min(p.units ?? 0, 12) + 1)}" y2="${y + 2 + ((h - 4) * (i + 1)) / (Math.min(p.units ?? 0, 12) + 1)}"/>`).join("") : "";
  return `<svg class="gear-fig is-${p.role}" viewBox="0 0 30 30" aria-hidden="true"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="0.5"/>${rows}</svg>`;
}

const sizeWords = (p: HandPart) => (p.units ? `${p.units}U` : `${Math.round(p.size.w * 10) / 10} x ${Math.round(p.size.h * 10) / 10} in`);

function tile(p: HandPart, ref: PartRef): string {
  const sub = [p.maker, p.partNumber].filter(Boolean).join(" ");
  const hay = [p.label, p.maker, p.partNumber, p.description, p.group].join(" ").toLowerCase();
  const about = `${[p.maker, p.description || p.label, p.partNumber].filter(Boolean).join(", ")}. ${sizeWords(p)}${p.amps !== undefined ? `, ${p.amps} A` : ""}. Drag onto the drawing, or click to add it.`;
  return `<button type="button" class="gear-tile" data-gear-part='${esc(JSON.stringify(ref))}' data-search="${esc(hay)}" title="${esc(about)}">
      ${figure(p)}<span class="gear-tile-words"><span class="gear-tile-name">${esc(p.label)}</span><span class="gear-tile-sub">${esc(sub ? `${sub} · ${sizeWords(p)}` : sizeWords(p))}</span></span>
    </button>`;
}

function typedForm(): string {
  return `<details class="gear-type" data-gear-type>
      <summary>${icon("plus", 14)}<span>Type a part number</span></summary>
      <form class="gear-type-form" data-gear-type-form>
        <label class="menu-field"><span>Part number</span><input name="partNumber" data-kind="name" type="text" maxlength="80" placeholder="OWN-NVR-9" /></label>
        <label class="menu-field"><span>Maker</span><input name="maker" data-kind="name" type="text" maxlength="40" /></label>
        <label class="menu-field"><span>What it is</span><input name="description" data-kind="name" type="text" maxlength="60" placeholder="Owner's recorder" /></label>
        <div class="gear-type-row">
          <label class="menu-field"><span>Width, in</span><input name="widthIn" type="text" inputmode="decimal" data-kind="number" data-min="0.5" data-max="120" data-step="0.1" /></label>
          <label class="menu-field"><span>Height, in</span><input name="heightIn" type="text" inputmode="decimal" data-kind="number" data-min="0.5" data-max="120" data-step="0.1" /></label>
        </div>
        <div class="gear-type-row">
          <label class="menu-field"><span>Rack units</span><input name="units" type="text" inputmode="numeric" data-kind="whole" data-min="1" data-max="12" data-step="1" placeholder="Wall box" /></label>
          <label class="menu-field"><span>Amps</span><input name="amps" type="text" inputmode="decimal" data-kind="number" data-min="0" data-max="80" data-step="0.01" /></label>
        </div>
        <p class="gear-type-hint">Give rack units for rack gear. Leave them blank for a box on the wall.</p>
        <p class="sheet-add-error" data-gear-type-error role="alert" hidden></p>
        <button type="submit" class="p-btn is-primary">Add it</button>
      </form>
    </details>`;
}

export function renderEquipmentStencilHtml(document: PlotDocument, layout: HandLayout): string {
  const parts = stencilParts(layout.kind);
  const groups = STENCIL_GROUPS[layout.kind].map((group) => {
    const list = parts.filter((p) => p.group === group);
    return `<section class="cat gear-cat" data-gear-group><h3 class="cat-head"><span class="cat-fold">${esc(group)}</span><span class="cat-count num">${list.length}</span></h3><div class="gear-tiles">${list.map((p) => tile(p, { id: p.id })).join("")}</div></section>`;
  }).join("");
  const typed = typedPartsOf(document);
  const yours = `<section class="cat gear-cat" data-gear-group><h3 class="cat-head"><span class="cat-fold">Your parts</span><span class="cat-count num">${typed.length}</span></h3><div class="gear-tiles">${typed.map((t) => tile(typedPart(t), t)).join("")}</div>${typedForm()}</section>`;
  const scales = HAND_SCALES.map((s) => `<option value="${s}" ${s === layout.scale ? "selected" : ""}>${handScaleWords(s)}</option>`).join("");
  return `
    <aside class="rail rail-left gear-stencil" data-stencil data-gear-stencil="${layout.kind}" aria-label="Equipment Template">
      <div class="panel-head stencil-head"><h2 class="gear-stencil-title">Equipment Template</h2><span class="grow"></span>${paneCloseHtml()}</div>
      <div class="search-row"><label class="search p-search">${icon("search", 14)}<span class="sr-only">Search parts</span><input type="search" data-gear-search placeholder="Search parts" autocomplete="off" spellcheck="false" /></label></div>
      <div class="rail-scroll" data-stencil-body>${groups}${yours}<p class="stencil-none" data-gear-none hidden>No parts match. Type it as a part number below.</p></div>
      <section class="rail-foot gear-foot"><label class="menu-field"><span>Scale on 11x17</span><span class="pp-select"><select data-gear-scale aria-label="Scale">${scales}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></label></section>
    </aside>`;
}
