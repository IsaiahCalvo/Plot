/**
 * Excel's Paste Special for the Schedule grid. Sources: Microsoft, "Paste
 * options": "Keyboard Shortcut: Press Ctrl+Alt+V"; "Column widths: Pastes the
 * width of one copied column or range of columns to another column or range of
 * columns"; "Skip blanks: Avoids replacing values in your paste area when blank
 * cells occur in the copy area"; "Transpose: Changes columns of copied data to
 * rows and vice versa". A schedule's cells hold words only (no formulas or
 * formats), so All and Values paste the same; the box offers All.
 */

export type PasteHow = { readonly what: "all" | "widths"; readonly skipBlanks: boolean; readonly transpose: boolean };

/** Rows become columns. */
export function transposeBlock(block: readonly (readonly string[])[]): string[][] {
  const cols = Math.max(0, ...block.map((row) => row.length));
  return Array.from({ length: cols }, (_, c) => block.map((row) => row[c] ?? ""));
}

/**
 * The block Paste Special lands: transposed if asked, and with Skip blanks each
 * blank copied cell takes the word already under it, so the paste leaves it be.
 * `under(r, c)` is the cell r rows and c columns from the paste's top left, or
 * null past the grid's edge.
 */
export function pasteSpecialBlock(block: readonly (readonly string[])[], how: PasteHow, under: (r: number, c: number) => string | null): string[][] {
  const turned = how.transpose ? transposeBlock(block) : block.map((row) => [...row]);
  if (!how.skipBlanks) return turned;
  return turned.map((row, r) => row.map((value, c) => (value.trim() === "" ? (under(r, c) ?? value) : value)));
}

/** The Paste Special box: Paste All or Column widths, Skip blanks, Transpose, OK and Cancel. Modal, as Excel's is. */
export function askPasteSpecial(canWidths: boolean, onOk: (how: PasteHow) => void, onCancel: () => void): void {
  window.document.querySelector("[data-grid-paste-special]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridPasteSpecial = "";
  wrap.innerHTML = `
    <form class="dialog sc-paste-special" role="dialog" aria-modal="true" aria-labelledby="grid-paste-special-title">
      <div class="dialog-head"><h2 id="grid-paste-special-title">Paste Special</h2></div>
      <fieldset class="sc-paste-group">
        <legend>Paste</legend>
        <label><input type="radio" name="paste-what" value="all" checked /> All</label>
        <label><input type="radio" name="paste-what" value="widths" ${canWidths ? "" : "disabled"} /> Column widths</label>
      </fieldset>
      <div class="sc-paste-group">
        <label><input type="checkbox" data-paste-skip /> Skip blanks</label>
        <label><input type="checkbox" data-paste-transpose /> Transpose</label>
      </div>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-paste-cancel>Cancel</button>
        <button type="submit" data-paste-ok>OK</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const skip = form.querySelector<HTMLInputElement>("[data-paste-skip]")!;
  const transpose = form.querySelector<HTMLInputElement>("[data-paste-transpose]")!;
  // Column widths takes no Skip blanks or Transpose, as in Excel.
  const paint = (): void => {
    const widths = (form.querySelector<HTMLInputElement>('input[name="paste-what"]:checked')?.value ?? "all") === "widths";
    skip.disabled = widths;
    transpose.disabled = widths;
  };
  form.addEventListener("change", paint);
  const done = (go: boolean): void => {
    const what = form.querySelector<HTMLInputElement>('input[name="paste-what"]:checked')?.value === "widths" ? "widths" : "all";
    wrap.remove();
    if (go) onOk({ what, skipBlanks: what === "all" && skip.checked, transpose: what === "all" && transpose.checked });
    else onCancel();
  };
  form.querySelector("[data-paste-cancel]")?.addEventListener("click", () => done(false));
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
