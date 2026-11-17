import type { WalkPlan } from "../document/walk-import.ts";

/**
 * Import a walk (KAL-616): what a Walkthru job file would add, before anything changes. Built like the field changes
 * review (field-review.ts): it mounts on the body, outside Plot's repaint, so a save or a toast does not close it.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

function group(title: string, count: number, rows: readonly string[]): string {
  if (rows.length === 0) return "";
  return `
    <section class="ir-group">
      <h3>${title} <span class="num">${count}</span></h3>
      <ul class="ir-rows">${rows.map((row) => `<li class="wr-li"><span class="ir-why">${escapeHtml(row)}</span></li>`).join("")}</ul>
    </section>`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function renderWalkReviewHtml(input: { plan: WalkPlan; source: string }): string {
  const { plan } = input;
  const fresh = plan.pages.filter((page) => page.isNew);
  const pages = plan.pages.map((page) => `${page.page} ${page.isNew ? "becomes" : "is already"} ${page.sheet}${page.title ? `, ${page.title}` : ""}`);
  const blocks = plan.byBlock.map((one) => `${one.count} × ${one.block}`);
  const missing = plan.notInJob.map((one) => `${one.count} × ${one.category}${one.tags.length ? `: ${one.tags.join(", ")}` : ""}`);
  const here = plan.alreadyHere.count ? [`${plural(plan.alreadyHere.count, "device is", "devices are")} in this job already, so ${plan.alreadyHere.count === 1 ? "it is" : "they are"} skipped.`] : [];
  const notInJob = plan.notInJob.reduce((sum, one) => sum + one.count, 0);
  const can = plan.actions.length > 0;
  const sub = can
    ? `Adds ${plural(fresh.length, "plan Sheet", "plan Sheets")} and ${plural(plan.devices.length, "device", "devices")}. Nothing changes until you import. Ctrl+Z takes it all back.`
    : "Nothing to add: this job already has this walk.";
  return `
    <div class="dialog-backdrop" data-walk-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="walk-review-title">
        <div class="dialog-head">
          <h2 id="walk-review-title">Import a walk from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-wr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${sub}</p>
        <div class="ir-list">${group("Pages", plan.pages.length, pages)}${group("Devices", plan.devices.length, blocks)}${group("Not in this job", notInJob, missing)}${group("Already here", plan.alreadyHere.count, here)}${group("Notes", plan.notes.length, plan.notes)}</div>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-wr-close>${can ? "Not now" : "Close"}</button>
          ${can ? `<button type="button" data-wr-import>Import</button>` : ""}
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;

export function closeWalkReview(): void {
  mounted?.remove();
  mounted = null;
}

/** Show the review. `onImport` runs when he presses Import. */
export function openWalkReview(input: { plan: WalkPlan; source: string; onImport: () => void }): void {
  closeWalkReview();
  const host = document.createElement("div");
  host.innerHTML = renderWalkReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const go = root.querySelector<HTMLButtonElement>("[data-wr-import]");
  go?.addEventListener("click", () => {
    closeWalkReview();
    input.onImport();
  });
  root.querySelectorAll("[data-wr-close]").forEach((button) => button.addEventListener("click", closeWalkReview));
  root.addEventListener("click", (event) => {
    if (event.target === root) closeWalkReview();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      closeWalkReview();
    }
  });
  (go ?? root.querySelector<HTMLElement>("[data-wr-close]"))?.focus();
}
