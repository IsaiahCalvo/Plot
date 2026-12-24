import type { Sheet } from "../document/model.ts";
import { lengthPlaceholder, printedNote, scalePreview, setButtonWords, snapButtonHtml, type CalibrateSession } from "./calibrate-ui.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const STEP_WORD: Record<CalibrateSession["step"], string> = {
  a: "Click the <b>first point</b> on the floor plan",
  b: "Click the <b>second point</b>",
  length: "Type the <b>real length</b> between the two points",
};

/**
 * The Calibrate card: a floating panel on Rayon's side-popover pattern. The
 * step is a one-line prompt with the key noun in bold, like Rayon's command
 * bar. At the length step it adds the length field, a live preview of the
 * resulting Drawing Scale, and where to apply it as a segmented toggle.
 */
export function calibrateFormHtml(sheet: Sheet, session: CalibrateSession): string {
  const underlay = sheet.viewport.underlay;
  const pdf = underlay?.source.kind === "pdf";
  const pageCount = underlay?.source.pageCount ?? 1;
  const preview = scalePreview(session);
  const seg = (value: string, label: string): string =>
    `<label class="p-seg-item"><input type="radio" name="calibrate-apply" data-calibrate-apply value="${value}" ${session.applyKind === value ? "checked" : ""} /><span>${label}</span></label>`;
  const multi = pdf && pageCount > 1;
  // The plan's own scale note, so a typo in the length shows before it is set (bughunt 35).
  const note = printedNote(sheet, session);
  const noteRow = note ? `<p class="calibrate-printed${note.off ? " is-off" : ""}" data-calibrate-printed>${escapeAttr(note.text)}</p>` : "";
  const lengthStep =
    session.step === "length"
      ? `<label class="p-row calibrate-length"><span class="p-label">Length</span>
          <input class="p-input" data-calibrate-length data-kind="real-length" value="${escapeAttr(session.length)}" placeholder="${escapeAttr(lengthPlaceholder())}" inputmode="text" autocomplete="off" spellcheck="false" autofocus ${session.error ? `aria-invalid="true"` : ""} />
        </label>
        <div class="p-row"><span class="p-label">Scale</span><span class="pp-static calibrate-preview" data-calibrate-preview>${escapeAttr(preview)}</span></div>
        ${noteRow}
        <div class="p-row calibrate-snap-row"><span class="p-label"></span><span data-calibrate-snap-slot>${snapButtonHtml(session, sheet)}</span></div>
        <fieldset class="calibrate-apply p-row" ${multi ? "" : "hidden"}>
          <legend class="p-label">Apply to</legend>
          <div class="p-seg">${seg("thisPage", "This page")}${seg("allPages", "All pages")}${seg("range", "Range")}</div>
        </fieldset>
        <div class="p-row calibrate-range" ${multi ? "" : "hidden"}><span class="p-label">Pages</span>
          <span class="pp-pair">
            <input class="p-input" data-calibrate-from data-kind="whole" inputmode="numeric" value="${escapeAttr(session.rangeFrom)}" aria-label="Range start" />
            <input class="p-input" data-calibrate-to data-kind="whole" inputmode="numeric" value="${escapeAttr(session.rangeTo || String(pageCount))}" aria-label="Range end" />
          </span>
        </div>`
      : "";
  return `
    <form class="calibrate-form" data-calibrate-form novalidate>
      <div class="calibrate-head">
        <span class="calibrate-ic" aria-hidden="true"><svg class="ic" viewBox="0 0 24 24"><path d="M3 15 15 3l6 6L9 21z"/><path d="m7 11 2 2"/><path d="m11 7 2 2"/></svg></span>
        <p class="calibrate-step">${STEP_WORD[session.step]}</p>
      </div>
      ${lengthStep}
      ${session.error ? `<p class="calibrate-error field-error" data-calibrate-error>${escapeAttr(session.error)}</p>` : ""}
      <div class="calibrate-actions dialog-actions">
        <button type="button" class="secondary" data-calibrate-cancel>Cancel</button>
        ${session.step === "length" ? `<button type="submit" data-calibrate-apply-btn title="${escapeAttr(setButtonWords(session, sheet).title)}">${escapeAttr(setButtonWords(session, sheet).label)}</button>` : ""}
      </div>
    </form>`;
}
