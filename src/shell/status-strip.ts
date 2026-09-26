import { deskFocus, MODE_WORD, statusFacts, type StatusFacts } from "./contracts.ts";
import type { PlotDocument } from "../document/model.ts";
import { drawingScaleLabel, drawingSizeLabel, sheetInSet, type Sheet } from "../document/sheet.ts";
import { TOOL_FACTS } from "./tool-labels.ts";
import type { DeskTool } from "../sheet/draw-ui.ts";
import { icon } from "./icons.ts";

/**
 * §2.7 — the 28px status strip. It states facts, in this order: the mode word,
 * the armed tool in words, where the pointer is, the Drawing Scale, and whether
 * Snap is on. Then the flexible gap, then the paper size and the sheet in set.
 *
 * It replaces version 1's floating dark HUD pill (CH-5) and the bottom-left
 * sentence that changed per tool (ST-3). Nothing here floats over the paper.
 */

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * Which units the cursor readout is in, said out loud. On an uncalibrated Sheet
 * the only true statement is paper inches; once a Drawing Scale exists the
 * strip can talk in feet and inches. Either way it names which.
 */
export function cursorReadout(cursor: string | null, scaleLabel: string): string {
  if (!cursor) {
    return "—";
  }
  return scaleLabel === "None" ? `Paper ${cursor}` : `Plan ${cursor}`;
}

/**
 * W2 fills `statusFacts` from the camera and the pointer. Until it does, the
 * three facts that are already in the document are read straight off it, so the
 * strip is never blank and never wrong.
 */
function factsFor(document: PlotDocument, sheet: Sheet | null): StatusFacts {
  const facts = statusFacts.get();
  if (!sheet) {
    return { ...facts, scaleLabel: "None", paperSize: null, sheetInSet: null };
  }
  const place = sheetInSet(document, sheet.id);
  return {
    ...facts,
    scaleLabel: facts.scaleLabel === "None" ? drawingScaleLabel(sheet) : facts.scaleLabel,
    paperSize: facts.paperSize ?? drawingSizeLabel(sheet),
    sheetInSet: facts.sheetInSet ?? (place ? `Sheet ${place.index} of ${place.total}` : null),
  };
}

/**
 * Item 44 bans toasts. `main.ts` still builds one for every "Saved", "Opened" or
 * error, so the frame hands the words here instead and the strip says them, in
 * the one place he already looks for facts about this Sheet.
 */
export function noteFromToastHtml(toastHtml: string | undefined): { text: string; kind: string } | null {
  if (!toastHtml) {
    return null;
  }
  const kind = /data-kind="([a-z]+)"/.exec(toastHtml)?.[1] ?? "ok";
  const text = toastHtml
    .replace(/<[^>]*>/g, "")
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .trim();
  return text.length > 0 ? { text, kind } : null;
}

export function renderStatusStripHtml(input: {
  tool: DeskTool;
  document: PlotDocument;
  sheet: Sheet | null;
  note?: { text: string; kind: string } | null;
}): string {
  const facts = factsFor(input.document, input.sheet);
  const mode = MODE_WORD[deskFocus.get()];
  const toolWord = TOOL_FACTS[input.tool].label;
  const scaleWord = facts.scaleLabel === "None" ? "Scale None" : `Scale ${facts.scaleLabel}`;
  const scaleWhy =
    facts.scaleLabel === "None"
      ? "No Drawing Scale yet. Click to calibrate one off the Underlay."
      : "Click to calibrate the Drawing Scale again";
  return `
    <footer class="status-strip" data-status-strip>
      <span class="status-mode" data-status-mode>${escapeAttr(mode)}</span>
      <span data-status-tool>${escapeAttr(toolWord)}</span>
      <span class="num" data-command-readout></span>
      <span class="num" data-status-cursor>${escapeAttr(cursorReadout(facts.cursor, facts.scaleLabel))}</span>
      <button type="button" class="status-btn" data-status-scale data-scale="${escapeAttr(facts.scaleLabel)}" data-forward="[data-calibrate-start]" title="${escapeAttr(scaleWhy)}">${escapeAttr(scaleWord)}</button>
      <button type="button" class="status-btn" data-snap-toggle aria-pressed="${facts.snapOn}" title="Snap ${facts.snapOn ? "on" : "off"} · hold Shift to constrain to 15°">Snap ${facts.snapOn ? "on" : "off"}</button>
      <span class="spacer"></span>
      ${input.note ? `<span class="status-note" data-status-note data-kind="${escapeAttr(input.note.kind)}" role="status">${escapeAttr(input.note.text)}</span>` : ""}
      ${facts.warning ? `<span class="status-warn" data-status-warning>${icon("warn", 12)}${escapeAttr(facts.warning)}</span>` : ""}
      <span class="status-paper" data-status-paper>${escapeAttr(facts.paperSize ?? "")}</span>
      <span class="num status-set" data-status-set>${escapeAttr(facts.sheetInSet ?? "")}</span>
    </footer>`;
}

/**
 * The strip is repainted by `main.ts` on every action, but the cursor moves
 * hundreds of times between those paints, so W2's `statusFacts` changes are
 * written straight into the live nodes instead.
 */
export function refreshStatusStrip(root: ParentNode = document): void {
  const facts = statusFacts.get();
  const set = (selector: string, text: string): void => {
    const node = root.querySelector<HTMLElement>(selector);
    if (node) {
      node.textContent = text;
    }
  };
  set("[data-status-mode]", MODE_WORD[deskFocus.get()]);
  const scaleShown = root.querySelector<HTMLElement>("[data-status-scale]")?.dataset.scale ?? facts.scaleLabel;
  set("[data-status-cursor]", cursorReadout(facts.cursor, facts.scaleLabel === "None" ? scaleShown : facts.scaleLabel));
  if (facts.paperSize) {
    set("[data-status-paper]", facts.paperSize);
  }
  if (facts.sheetInSet) {
    set("[data-status-set]", facts.sheetInSet);
  }
  // Snap has two faces — the tool bar toggle and this button. They agree always.
  root.querySelectorAll<HTMLElement>("[data-snap-toggle]").forEach((node) => {
    node.setAttribute("aria-pressed", String(facts.snapOn));
    if (node.classList.contains("status-btn")) {
      node.textContent = `Snap ${facts.snapOn ? "on" : "off"}`;
    }
  });
}
