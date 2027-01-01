/**
 * Excel's Go To Special for the Schedule grid. Sources: Microsoft, "Find and
 * select cells that meet specific conditions": Ctrl+G (or F5), then Special;
 * "Blanks: Empty cells"; "Constants: Cells that contain constants"; "Visible
 * cells only: Only cells that are visible in a range that crosses hidden rows
 * or columns"; "If you select one cell before ... Excel searches the entire
 * worksheet", a range searches only that range. Microsoft, "Keyboard shortcuts
 * in Excel": "Alt+Semicolon: Select only the visible cells". Excel's own reply
 * when nothing matches: "No cells were found."
 * Plot's columns carry names, not letters, so the Go To box's Reference has
 * nothing to take: Ctrl+G opens its Special list straight away.
 */

export type GoToKind = "blanks" | "constants" | "visible";

export const NO_CELLS = "No cells were found.";

export function askGoToSpecial(onOk: (kind: GoToKind) => void, onCancel: () => void): void {
  window.document.querySelector("[data-grid-goto]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridGoto = "";
  wrap.innerHTML = `
    <form class="dialog sc-paste-special" role="dialog" aria-modal="true" aria-labelledby="grid-goto-title">
      <div class="dialog-head"><h2 id="grid-goto-title">Go To Special</h2></div>
      <fieldset class="sc-paste-group">
        <legend>Select</legend>
        <label><input type="radio" name="goto-kind" value="blanks" checked /> Blanks</label>
        <label><input type="radio" name="goto-kind" value="constants" /> Constants</label>
        <label><input type="radio" name="goto-kind" value="visible" /> Visible cells only</label>
      </fieldset>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-goto-cancel>Cancel</button>
        <button type="submit" data-goto-ok>OK</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const done = (go: boolean): void => {
    const kind = (form.querySelector<HTMLInputElement>('input[name="goto-kind"]:checked')?.value ?? "blanks") as GoToKind;
    wrap.remove();
    if (go) onOk(kind);
    else onCancel();
  };
  form.querySelector("[data-goto-cancel]")?.addEventListener("click", () => done(false));
  wrap.addEventListener("click", (event) => {
    if (event.target === wrap) done(false);
  });
  form.addEventListener("keydown", (event) => {
    event.stopPropagation();
    if (event.key === "Escape") {
      event.preventDefault();
      done(false);
    }
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    done(true);
  });
}
