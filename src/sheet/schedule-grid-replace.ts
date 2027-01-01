/**
 * Excel's question before a moved range lands on cells that hold words:
 * "There's already data here. Do you want to replace it?" Enter replaces, Esc
 * or Cancel leaves both ranges as they were. Plot's dialog dress; the modal
 * trap (shell/modal-trap.ts) opens it on Replace and gives focus back to the grid.
 */
import { keyText } from "../shell/keymap.ts";
export function askReplace(onReplace: () => void, onCancel: () => void): void {
  window.document.querySelector("[data-grid-replace]")?.remove();
  const wrap = window.document.createElement("div");
  wrap.className = "dialog-backdrop";
  wrap.dataset.gridReplace = "";
  wrap.innerHTML = `
    <form class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="grid-replace-title">
      <div class="dialog-head"><h2 id="grid-replace-title">There's already data here. Do you want to replace it?</h2></div>
      <p class="dialog-sub">${keyText("undo")} puts it back.</p>
      <div class="dialog-actions">
        <button type="button" class="secondary" data-grid-replace-cancel>Cancel</button>
        <button type="submit" data-grid-replace-go>Replace</button>
      </div>
    </form>`;
  window.document.body.append(wrap);
  const form = wrap.querySelector<HTMLFormElement>("form")!;
  const done = (go: boolean): void => {
    wrap.remove();
    if (go) onReplace();
    else onCancel();
  };
  wrap.querySelector("[data-grid-replace-cancel]")?.addEventListener("click", () => done(false));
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
