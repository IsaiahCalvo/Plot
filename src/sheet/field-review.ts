import type { FieldSuggestion } from "../document/field-changes.ts";

/**
 * Field changes from Survey (KAL-619): each suggestion the job file brings back, ticked, for the designer to accept
 * or leave. Nothing changes until Accept. Built like the Excel import review (import-review.ts): it mounts on the
 * body, outside Plot's repaint, so a save or a toast does not close it.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

const GROUPS: readonly { readonly kind: FieldSuggestion["kind"]; readonly title: string }[] = [
  { kind: "move", title: "Moved" },
  { kind: "tag", title: "Retagged" },
  { kind: "location", title: "New Location" },
  { kind: "new", title: "Found in the field" },
  { kind: "redline", title: "Red lines" },
];

/** A found Device with no Block of its name can't be accepted here: it stays listed, unticked. */
export function canAccept(s: FieldSuggestion): boolean {
  return s.kind !== "new" || s.blockId !== null;
}

export function renderFieldReviewHtml(input: { suggestions: readonly FieldSuggestion[]; notes: readonly string[]; source: string }): string {
  const groups = GROUPS.map((group) => {
    const rows = input.suggestions.filter((s) => s.kind === group.kind);
    if (rows.length === 0) return "";
    return `
    <section class="ir-group">
      <h3>${group.title} <span class="num">${rows.length}</span></h3>
      <ul class="ir-rows">${rows.map((s) => `
        <li class="fr-li"><label class="p-check fr-row"><input type="checkbox" data-fr-pick="${s.n}" ${canAccept(s) ? "checked" : "disabled"} /><span>${escapeHtml(s.words)}</span></label></li>`).join("")}</ul>
    </section>`;
  }).join("");
  const notes = input.notes.length === 0 ? "" : `
    <section class="ir-group">
      <h3>Left out <span class="num">${input.notes.length}</span></h3>
      <ul class="ir-rows">${input.notes.map((note) => `<li><span class="ir-why">${escapeHtml(note)}</span></li>`).join("")}</ul>
    </section>`;
  const count = input.suggestions.filter(canAccept).length;
  const sub = input.suggestions.length === 0
    ? "Nothing to change: the job already matches the field."
    : `${input.suggestions.length} change${input.suggestions.length === 1 ? "" : "s"} from the field. Nothing changes until you accept. Red lines go on the Field marks Layer.`;
  return `
    <div class="dialog-backdrop" data-field-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="field-review-title">
        <div class="dialog-head">
          <h2 id="field-review-title">Field changes from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-fr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${sub}</p>
        <div class="ir-list">${groups}${notes}</div>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-fr-close>${count ? "Not now" : "Close"}</button>
          ${count ? `<button type="button" data-fr-accept>Accept ${count}</button>` : ""}
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;

export function closeFieldReview(): void {
  mounted?.remove();
  mounted = null;
}

/** Show the review. `onAccept` gets the ticked suggestions. */
export function openFieldReview(input: { suggestions: readonly FieldSuggestion[]; notes: readonly string[]; source: string; onAccept: (picked: FieldSuggestion[]) => void }): void {
  closeFieldReview();
  const host = document.createElement("div");
  host.innerHTML = renderFieldReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const picked = (): FieldSuggestion[] => {
    const on = new Set([...root.querySelectorAll<HTMLInputElement>("[data-fr-pick]")].filter((box) => box.checked).map((box) => Number(box.dataset.frPick)));
    return input.suggestions.filter((s) => on.has(s.n));
  };
  const accept = root.querySelector<HTMLButtonElement>("[data-fr-accept]");
  root.addEventListener("change", () => {
    if (!accept) return;
    const n = picked().length;
    accept.disabled = n === 0;
    accept.textContent = `Accept ${n}`;
  });
  accept?.addEventListener("click", () => {
    const list = picked();
    closeFieldReview();
    if (list.length) input.onAccept(list);
  });
  root.querySelectorAll("[data-fr-close]").forEach((button) => button.addEventListener("click", closeFieldReview));
  root.addEventListener("click", (event) => {
    if (event.target === root) closeFieldReview();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeFieldReview();
    }
  });
  (accept ?? root.querySelector<HTMLElement>("[data-fr-close]"))?.focus();
}
