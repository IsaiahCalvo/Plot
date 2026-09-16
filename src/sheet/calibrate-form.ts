import type { Sheet } from "../document/model.ts";
import { scalePreview, type CalibrateSession } from "./calibrate-ui.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/**
 * The Calibrate form, moved out of desk.ts unchanged. It lives beside the
 * session rather than inside the desk so the legacy viewport-tools strip in
 * src/shell/ can render it without importing the camera.
 */
export function calibrateFormHtml(sheet: Sheet, session: CalibrateSession): string {
  const underlay = sheet.viewport.underlay;
  const pdf = underlay?.source.kind === "pdf";
  const pageCount = underlay?.source.pageCount ?? 1;
  const preview = scalePreview(session);
  return `
    <form class="calibrate-form" data-calibrate-form>
      <p class="calibrate-step">${
        session.step === "a"
          ? "Click the first point on the Underlay"
          : session.step === "b"
            ? "Click the second point"
            : "Type the real-world length between those points"
      }</p>
      ${
        session.step === "length"
          ? `<label class="calibrate-length">Length
              <input data-calibrate-length value="${escapeAttr(session.length)}" placeholder="20' or 10'-6&quot;" inputmode="text" autocomplete="off" />
            </label>
            <p class="calibrate-preview" data-calibrate-preview>${escapeAttr(preview)}</p>
            <fieldset class="calibrate-apply">
              <legend>Apply this scale to</legend>
              <label><input type="radio" name="calibrate-apply" data-calibrate-apply value="thisPage" ${session.applyKind === "thisPage" ? "checked" : ""} /> This page</label>
              <label><input type="radio" name="calibrate-apply" data-calibrate-apply value="allPages" ${session.applyKind === "allPages" ? "checked" : ""} /> All pages of this Underlay</label>
              <label class="calibrate-range">
                <input type="radio" name="calibrate-apply" data-calibrate-apply value="range" ${session.applyKind === "range" ? "checked" : ""} />
                Range
                <input data-calibrate-from inputmode="numeric" value="${escapeAttr(session.rangeFrom)}" aria-label="Range start" />
                <span>to</span>
                <input data-calibrate-to inputmode="numeric" value="${escapeAttr(session.rangeTo || String(pageCount))}" aria-label="Range end" />
              </label>
            </fieldset>
            <p class="calibrate-note">${
              pdf
                ? pageCount > 1
                  ? `This PDF has ${pageCount} pages. Plot still draws page ${underlay?.source.page ?? 1} in the Viewport; the other pages store the same calibration.`
                  : "This PDF is one page. A later page is stored on the document when the range or all-pages scope names it."
                : "Images have one page. All pages and a 1–1 range apply to this picture."
            }</p>`
          : ""
      }
      ${session.error ? `<p class="calibrate-error" data-calibrate-error>${escapeAttr(session.error)}</p>` : ""}
      <div class="calibrate-actions">
        ${session.step === "length" ? `<button type="submit" data-calibrate-apply-btn>Apply Drawing Scale</button>` : ""}
        <button type="button" class="secondary" data-calibrate-cancel>Cancel</button>
      </div>
    </form>`;
}
