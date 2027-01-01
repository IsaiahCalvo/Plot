import type { DxfPreviewFacts } from "../document/dxf-preview-facts.ts";
import { esc } from "./sheet-manage.ts";
import "../styles/dxf-preview.css";

/** The DXF preview's card: the two pictures, the facts under them, and Cancel and Export. */

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString("en-US")} ${n === 1 ? one : many}`;
const list = (items: readonly string[]): string => `<ul>${items.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`;

export function dxfPreviewHtml(number: string, facts: DxfPreviewFacts, unread: string | null): string {
  const { counts } = facts;
  const file = [
    `${plural(counts.layers, "layer")}, ${plural(counts.entities, "entity", "entities")}${counts.blocks ? `, ${plural(counts.blocks, "Block")}` : ""}.`,
    facts.units,
  ];
  const stage = (side: "page" | "dxf", label: string, wait: string | null): string => `
    <figure class="dxp-pane">
      <figcaption>${esc(label)}</figcaption>
      <div class="dxp-stage" data-dxp-stage="${side}" ${wait ? "aria-busy=\"true\"" : ""}>
        <canvas aria-label="${esc(label)}"></canvas>
        <p class="dxp-wait" data-dxp-wait ${wait ? "" : "hidden"}>${esc(wait ?? "")}</p>
      </div>
    </figure>`;
  return `
    <form class="dialog dxf-preview" role="dialog" aria-modal="true" aria-labelledby="dxf-preview-title">
      <div class="dialog-head"><h2 id="dxf-preview-title">Export ${esc(number)} as DXF</h2></div>
      <div class="dxp-tools">
        <label class="p-check dxp-check"><input type="checkbox" data-dxp-overlay /><span>Show the Page under the DXF</span></label>
        <button type="button" class="p-btn dxp-fit" data-dxp-fit>Fit</button>
        <span class="dxp-hint">Scroll to zoom both sides. Drag to move.</span>
      </div>
      <div class="dxp-panes">
        ${stage("page", "The Page in Plot", "Drawing the Page…")}
        ${stage("dxf", "The DXF, read back", unread ? `Plot can't read the file back: ${unread}` : null)}
      </div>
      <p class="dxp-note">The DXF side shows lines and words only. CAD also shows the file's colors, line weights, dashes and fills.</p>
      <div class="dxp-facts">
        <section><h3>Not in the file</h3>${list(facts.leftOut)}</section>
        <section><h3>Different in CAD</h3>${list(facts.changed.length ? facts.changed : ["Nothing else changes."])}</section>
        <section><h3>The file</h3>${list(file)}<p class="dxp-dwg">Plot writes DXF, which AutoCAD opens. It can't write DWG.</p></section>
      </div>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-dxp-cancel>Cancel</button>
        <button type="submit" data-autofocus data-dxp-export>Export DXF</button>
      </div>
    </form>`;
}
