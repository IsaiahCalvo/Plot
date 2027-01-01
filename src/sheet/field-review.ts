import { fieldSummaryLine, type FieldChoice, type FieldSuggestion } from "../document/field-changes.ts";
import type { FieldFileAge } from "../document/field-file-age.ts";
import { mediaSort } from "../document/walk-media.ts";
import { followReviewLock } from "./review-lock.ts";

/**
 * Field changes from Survey (KAL-619): each suggestion the job file brings back, ticked, for the designer to accept
 * or leave. Nothing changes until Accept. Built like the Excel import review (import-review.ts): it mounts on the
 * body, outside Plot's repaint, so a save or a toast does not close it.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

const GROUPS: readonly { readonly kind: Exclude<FieldSuggestion["kind"], "ambiguous">; readonly title: string }[] = [
  { kind: "move", title: "Moved" },
  { kind: "tag", title: "Retagged" },
  { kind: "block", title: "New Category" },
  { kind: "location", title: "New Location" },
  { kind: "wing", title: "New Wing" },
  { kind: "description", title: "Field notes and descriptions" },
  { kind: "photos", title: "New photos" },
  { kind: "new", title: "Found in the field" },
  { kind: "remove", title: "Deleted in the field" },
  { kind: "redline", title: "Red lines" },
  { kind: "redline-update", title: "Red line edits" },
  { kind: "redline-remove", title: "Red line deletions" },
];

/** A found Device with no Block of its name, or an ambiguous shared id, can't be accepted here: it stays listed, unticked. */
export function canAccept(s: FieldSuggestion): boolean {
  if (s.kind === "ambiguous") return false;
  return s.kind !== "new" || s.blockId !== null;
}

function choiceGroup(suggestions: readonly FieldSuggestion[], choices?: readonly FieldChoice[]): string {
  const list: readonly FieldChoice[] = choices && choices.length > 0
    ? choices
    : suggestions
        .filter((s): s is Extract<FieldSuggestion, { kind: "ambiguous" }> => s.kind === "ambiguous")
        .map((s) => ({
          pickKey: s.pickKey,
          suiteId: s.suiteId,
          label: `${s.tag || "Field item"}${s.sheet ? ` on ${s.sheet}` : ""}`,
          candidates: s.candidates,
        }));
  if (list.length === 0) return "";
  const unresolved = list.filter((c) => !c.pickedDeviceId).length;
  const hint = unresolved > 0
    ? `<p class="wr-hint">More than one Block shares this id. Pick which one gets the field changes, or leave it out.</p>`
    : `<p class="wr-hint">Pick a different Block or Leave out to change your choice.</p>`;
  const rows = list.map((choice, index) => {
    const options = [
      `<option value="">Leave out</option>`,
      ...choice.candidates.map(
        (cand) =>
          `<option value="${escapeHtml(cand.deviceId)}"${cand.deviceId === choice.pickedDeviceId ? " selected" : ""}>${escapeHtml(cand.tag)} (${escapeHtml(cand.sheet)})</option>`,
      ),
    ];
    return `<li class="wr-li wr-pick"><label class="ir-why" for="fr-pick-device-${index}">${escapeHtml(choice.label)}</label><select id="fr-pick-device-${index}" class="p-input ir-pick" data-fr-pick-device="${escapeHtml(choice.pickKey)}" aria-label="Block for ${escapeHtml(choice.label)}">${options.join("")}</select></li>`;
  });
  return `
    <section class="ir-group">
      <h3>Choose which Block <span class="num">${list.length}</span></h3>
      ${hint}
      <ul class="ir-rows">${rows.join("")}</ul>
    </section>`;
}

export function renderFieldReviewHtml(input: { suggestions: readonly FieldSuggestion[]; notes: readonly string[]; choices?: readonly FieldChoice[]; source: string; otherJob?: string; age?: Pick<FieldFileAge, "words" | "older"> }): string {
  const pickers = choiceGroup(input.suggestions, input.choices);
  const groups = GROUPS.map((group) => {
    const rows = input.suggestions.filter((s) => s.kind === group.kind);
    if (rows.length === 0) return "";
    const title = rows.some((s) => s.kind === "photos" && s.takeOff) ? "Photos and media"
      : rows.every((s) => s.kind !== "photos" || s.attachments.every((entry) => mediaSort(entry) === "photo")) ? group.title : "New Media";
    return `
    <section class="ir-group">
      <h3>${title} <span class="num">${rows.length}</span></h3>
      <ul class="ir-rows">${rows.map((s) => `
        <li class="fr-li"><label class="p-check fr-row"><input type="checkbox" data-fr-pick="${s.n}" ${!canAccept(s) ? "disabled" : input.age?.older(s) ? "" : "checked"} /><span>${escapeHtml(s.words)}</span></label></li>`).join("")}</ul>
    </section>`;
  }).join("");
  const notes = input.notes.length === 0 ? "" : `
    <section class="ir-group">
      <h3>Left out <span class="num">${input.notes.length}</span></h3>
      <ul class="ir-rows">${input.notes.map((note) => `<li class="fr-li"><span class="ir-why">${escapeHtml(note)}</span></li>`).join("")}</ul>
    </section>`;
  const count = input.suggestions.filter(canAccept).length;
  const ticked = input.suggestions.filter((s) => canAccept(s) && !input.age?.older(s)).length;
  const pending = input.suggestions.length - count;
  const sub = pending === 0 ? fieldSummaryLine(count, input.notes)
    : `${count} ready to accept. ${pending} need a choice or must be added by hand.`;
  return `
    <div class="dialog-backdrop" data-field-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="field-review-title">
        <div class="dialog-head">
          <h2 id="field-review-title">Field changes from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-fr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${input.otherJob && input.suggestions.length ? `${escapeHtml(input.otherJob)} ` : ""}${input.age?.words ? `${escapeHtml(input.age.words)} ` : ""}${sub}</p>
        <div class="ir-list">${pickers}${groups}${notes}</div>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-fr-close>${count ? "Not now" : "Close"}</button>
          ${count ? `<button type="button" data-fr-accept ${ticked ? "" : "disabled"}>Accept ${ticked}</button>` : ""}
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;

export function closeFieldReview(): void {
  mounted?.remove();
  mounted = null;
}

/** Show the review. `onAccept` gets the ticked suggestions, and the box stays up until it is done; `onPick` resolves an ambiguous shared id. */
export function openFieldReview(input: {
  suggestions: readonly FieldSuggestion[];
  notes: readonly string[];
  choices?: readonly FieldChoice[];
  source: string;
  otherJob?: string;
  age?: Pick<FieldFileAge, "words" | "older">;
  onAccept: (picked: FieldSuggestion[]) => Promise<void>;
  onPick?: (pickKey: string, deviceId: string) => void;
}): void {
  const scroll = mounted?.querySelector(".ir-list")?.scrollTop ?? 0;
  closeFieldReview();
  const host = document.createElement("div");
  host.innerHTML = renderFieldReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const listEl = root.querySelector<HTMLElement>(".ir-list");
  if (listEl) listEl.scrollTop = scroll;
  root.querySelectorAll<HTMLSelectElement>("[data-fr-pick-device]").forEach((select) =>
    select.addEventListener("change", () => input.onPick?.(select.dataset.frPickDevice ?? "", select.value)),
  );
  const picked = (): FieldSuggestion[] => {
    const on = new Set([...root.querySelectorAll<HTMLInputElement>("[data-fr-pick]")].filter((box) => box.checked).map((box) => Number(box.dataset.frPick)));
    return input.suggestions.filter((s) => on.has(s.n));
  };
  const accept = root.querySelector<HTMLButtonElement>("[data-fr-accept]");
  const paintAccept = followReviewLock(root, accept, "accept", () => `Accept ${picked().length}`);
  const busy = (): boolean => accept?.getAttribute("aria-busy") === "true";
  const dismiss = (): void => {
    if (!busy()) closeFieldReview();
  };
  root.addEventListener("change", (event) => {
    if ((event.target as HTMLElement | null)?.matches("[data-fr-pick-device]")) return;
    if (!accept) return;
    accept.disabled = picked().length === 0;
    paintAccept();
  });
  accept?.addEventListener("click", () => {
    const list = picked();
    if (busy() || !list.length) return;
    accept.setAttribute("aria-busy", "true");
    root.querySelectorAll<HTMLButtonElement | HTMLSelectElement | HTMLInputElement>("button, select, input").forEach((field) => { field.disabled = true; });
    void input.onAccept(list).finally(() => {
      if (mounted === root) closeFieldReview();
    });
  });
  root.querySelectorAll("[data-fr-close]").forEach((button) => button.addEventListener("click", dismiss));
  root.addEventListener("click", (event) => {
    if (event.target === root) dismiss();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      dismiss();
    }
  });
  (accept ?? root.querySelector<HTMLElement>("[data-fr-close]"))?.focus();
}
