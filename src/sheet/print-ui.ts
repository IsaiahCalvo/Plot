import type { PlotDocument, PatchingTableStyle, PrintScope } from "../document/model.ts";
import { issuedSheets } from "../document/print.ts";

function escapeAttr(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

export type PrintPrompt = {
  readonly kind: "all" | "range";
  readonly from: string;
  readonly to: string;
  readonly typePt: string;
  readonly rowHeightIn: string;
  readonly cellPaddingIn: string;
  readonly marginIn: string;
  readonly headerIn: string;
  readonly footerIn: string;
  readonly error: string;
  readonly pageCount: number;
};

export function printPromptFrom(document: PlotDocument): PrintPrompt {
  const style = document.patchingTableStyle;
  const count = issuedSheets(document).length;
  return {
    kind: "all",
    from: "1",
    to: String(Math.max(1, count)),
    typePt: String(style.typePt),
    rowHeightIn: String(style.rowHeightIn),
    cellPaddingIn: String(style.cellPaddingIn),
    marginIn: String(style.marginIn),
    headerIn: String(style.headerIn),
    footerIn: String(style.footerIn),
    error: "",
    pageCount: count,
  };
}

export function styleFromPrompt(prompt: PrintPrompt): Partial<PatchingTableStyle> {
  return {
    typePt: Number(prompt.typePt),
    rowHeightIn: Number(prompt.rowHeightIn),
    cellPaddingIn: Number(prompt.cellPaddingIn),
    marginIn: Number(prompt.marginIn),
    headerIn: Number(prompt.headerIn),
    footerIn: Number(prompt.footerIn),
  };
}

export function scopeFromPrompt(prompt: PrintPrompt): PrintScope {
  if (prompt.kind === "all") {
    return { kind: "all" };
  }
  return { kind: "range", from: Number(prompt.from), to: Number(prompt.to) };
}

export function previewIssueCount(prompt: PrintPrompt): number {
  if (prompt.kind === "all") {
    return prompt.pageCount;
  }
  const from = Number(prompt.from);
  const to = Number(prompt.to);
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
    return 0;
  }
  return Math.max(0, Math.min(to, prompt.pageCount) - from + 1);
}

export function renderPrintDialogHtml(prompt: PrintPrompt, busy = false): string {
  const error = prompt.error ? `<p class="field-error" data-print-error>${escapeAttr(prompt.error)}</p>` : "";
  const count = previewIssueCount(prompt);
  const preview =
    prompt.pageCount === 0
      ? "This Project has no Sheets to Issue."
      : `This Issue is ${count} Arch D Sheet${count === 1 ? "" : "s"}.`;
  const disabled = busy ? "disabled" : "";
  return `
    <div class="dialog-backdrop" data-print-dialog>
      <div class="dialog print-dialog" role="dialog" aria-modal="true" aria-labelledby="print-set-title">
        <h2 id="print-set-title">Issue</h2>
        <p>Issue one PDF of this Project’s Sheets. Every page is Arch D. Floor plans and Patching Sheets share that size.</p>
        <form id="print-set-form">
          <div class="print-body">
          <fieldset class="print-scope">
            <legend>Pages</legend>
            <label class="bring-devices">
              <input data-print-kind="all" type="radio" name="print-scope" ${prompt.kind === "all" ? "checked" : ""} />
              Whole issued set
            </label>
            <label class="bring-devices">
              <input data-print-kind="range" type="radio" name="print-scope" ${prompt.kind === "range" ? "checked" : ""} />
              Page range
            </label>
            <div class="print-range" ${prompt.kind === "range" ? "" : "hidden"}>
              <label>From
                <input data-print-from type="number" min="1" step="1" inputmode="numeric" value="${escapeAttr(prompt.from)}" ${disabled} />
              </label>
              <label>To
                <input data-print-to type="number" min="1" step="1" inputmode="numeric" value="${escapeAttr(prompt.to)}" ${disabled} />
              </label>
            </div>
          </fieldset>
          <details class="print-advanced">
            <summary>Advanced</summary>
            <fieldset class="print-style">
              <legend>Patching table</legend>
              <label>Type size (pt)
                <input data-print-type type="number" min="8" max="18" step="0.5" inputmode="decimal" value="${escapeAttr(prompt.typePt)}" ${disabled} />
              </label>
              <label>Row height (in)
                <input data-print-row type="number" min="0.28" max="1.6" step="0.01" inputmode="decimal" value="${escapeAttr(prompt.rowHeightIn)}" ${disabled} />
              </label>
              <label>Cell padding (in)
                <input data-print-pad type="number" min="0.03" max="0.2" step="0.01" inputmode="decimal" value="${escapeAttr(prompt.cellPaddingIn)}" ${disabled} />
              </label>
              <label>Margins (in)
                <input data-print-margin type="number" min="0.18" max="1.2" step="0.01" inputmode="decimal" value="${escapeAttr(prompt.marginIn)}" ${disabled} />
              </label>
              <label>Header (in)
                <input data-print-header type="number" min="0.32" max="1.2" step="0.01" inputmode="decimal" value="${escapeAttr(prompt.headerIn)}" ${disabled} />
              </label>
              <label>Footer (in)
                <input data-print-footer type="number" min="0.14" max="1" step="0.01" inputmode="decimal" value="${escapeAttr(prompt.footerIn)}" ${disabled} />
              </label>
            </fieldset>
          </details>
          </div>
          <div class="print-footer">
            ${error || `<p class="print-preview" data-print-preview>${escapeAttr(preview)}</p>`}
            <div class="dialog-actions">
              <button type="submit" data-print-confirm ${disabled}>Issue PDF</button>
              <button type="button" class="secondary" data-print-cancel ${disabled}>Cancel</button>
            </div>
          </div>
        </form>
      </div>
    </div>`;
}

export function bindPrintDialog(input: {
  root: ParentNode;
  onChange: (patch: Partial<PrintPrompt>) => void;
  onConfirm: () => void;
  onCancel: () => void;
}): void {
  const form = input.root.querySelector("#print-set-form");
  form?.addEventListener("submit", (event) => {
    event.preventDefault();
    input.onConfirm();
  });
  input.root.querySelector("[data-print-cancel]")?.addEventListener("click", () => input.onCancel());
  input.root.querySelectorAll<HTMLInputElement>("[data-print-kind]").forEach((radio) => {
    radio.addEventListener("change", () => {
      if (radio.checked) {
        input.onChange({ kind: radio.dataset.printKind === "range" ? "range" : "all" });
      }
    });
  });
  const bindNumber = (selector: string, key: keyof PrintPrompt): void => {
    const field = input.root.querySelector(selector);
    if (field instanceof HTMLInputElement) {
      field.addEventListener("input", () => input.onChange({ [key]: field.value }));
    }
  };
  bindNumber("[data-print-from]", "from");
  bindNumber("[data-print-to]", "to");
  bindNumber("[data-print-type]", "typePt");
  bindNumber("[data-print-row]", "rowHeightIn");
  bindNumber("[data-print-pad]", "cellPaddingIn");
  bindNumber("[data-print-margin]", "marginIn");
  bindNumber("[data-print-header]", "headerIn");
  bindNumber("[data-print-footer]", "footerIn");
}
