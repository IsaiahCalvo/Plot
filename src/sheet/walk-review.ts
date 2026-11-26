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

/**
 * One row for each Category Plot can't match by itself, with a menu of the Blocks to place its Nodes as. Walkthru has
 * no Category Types, so a Category with several Blocks here waits for a pick; until then it is left out.
 *
 * A Category with a Block picked comes in, so it is not "Not in this job": its row moves under its own heading,
 * "Block for each Category", counted by its rows. "Not in this job" counts only the devices still left out
 * (tester report #550: it said 0 over three picked rows).
 */
function pickGroup(plan: WalkPlan): string {
  if (plan.notInJob.length === 0) return "";
  const row = (one: WalkPlan["notInJob"][number], index: number): string => {
    const tags = one.blockId ? "" : `${one.tags.length ? `: ${one.tags.join(", ")}` : ""}`;
    const what = one.blockId ? `${escapeHtml(one.category)} comes in as ${escapeHtml(one.block ?? "")}` : `${one.count} × ${escapeHtml(one.category)}${escapeHtml(tags)}`;
    const options = [`<option value="">Leave out</option>`, ...one.choices.map((choice) => `<option value="${escapeHtml(choice.blockId)}"${choice.blockId === one.blockId ? " selected" : ""}>${escapeHtml(choice.name)}</option>`)];
    return `<li class="wr-li wr-pick"><label class="ir-why" for="wr-pick-${index}">${what}</label><select id="wr-pick-${index}" class="p-input ir-pick" data-wr-pick="${escapeHtml(one.category)}" aria-label="Block for ${escapeHtml(one.category)}"${one.choices.length ? "" : " disabled"}>${options.join("")}</select></li>`;
  };
  const numbered = plan.notInJob.map((one, index) => ({ one, index }));
  const left = numbered.filter(({ one }) => !one.blockId);
  const picked = numbered.filter(({ one }) => one.blockId);
  const hint = `<p class="wr-hint">Pick a Block to bring a Category in, or leave it out.</p>`;
  const section = (title: string, count: number, rows: typeof numbered, withHint: boolean): string => `
    <section class="ir-group">
      <h3>${title} <span class="num">${count}</span></h3>
      ${withHint ? hint : ""}
      <ul class="ir-rows">${rows.map(({ one, index }) => row(one, index)).join("")}</ul>
    </section>`;
  const leftOut = left.length ? section("Not in this job", left.reduce((sum, { one }) => sum + one.count, 0), left, true) : "";
  const brought = picked.length ? section("Block for each Category", picked.length, picked, left.length === 0) : "";
  return `${leftOut}${brought}`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function renderWalkReviewHtml(input: { plan: WalkPlan; source: string }): string {
  const { plan } = input;
  const fresh = plan.pages.filter((page) => page.isNew);
  const added = plan.addedSheets ?? [];
  const pages = plan.pages.map((page) => `${page.page} ${page.isNew ? "becomes" : "is already"} ${page.sheet}${page.title ? `, ${page.title}` : ""}`);
  const extraSheets = added.map((one) => `${one.sheet}${one.title ? `, ${one.title}` : ""}`);
  const blocks = plan.byBlock.map((one) => `${one.count} × ${one.block}`);
  const here = plan.alreadyHere.count ? [`${plural(plan.alreadyHere.count, "device is", "devices are")} in this job already, so ${plan.alreadyHere.count === 1 ? "it is" : "they are"} skipped.`] : [];
  const can = plan.actions.length > 0;
  const summaryParts: string[] = [];
  if (fresh.length > 0 || added.length === 0) summaryParts.push(plural(fresh.length, "plan Sheet", "plan Sheets"));
  if (added.length > 0) summaryParts.push(`${plural(added.length, "other Sheet", "other Sheets")} (${added.map((one) => one.sheet).join(", ")})`);
  summaryParts.push(plural(plan.devices.length, "device", "devices"));
  const joined = summaryParts.length === 2
    ? `${summaryParts[0]} and ${summaryParts[1]}`
    : `${summaryParts.slice(0, -1).join(", ")}, and ${summaryParts.at(-1)}`;
  const sub = can
    ? `Adds ${joined}. Nothing changes until you import. Ctrl+Z takes it all back.`
    : "Nothing to add: this job already has this walk.";
  return `
    <div class="dialog-backdrop" data-walk-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="walk-review-title">
        <div class="dialog-head">
          <h2 id="walk-review-title">Import a walk from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-wr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${sub}</p>
        <div class="ir-list">${group("Pages", plan.pages.length, pages)}${group("Other Sheets added", added.length, extraSheets)}${group("Devices", plan.devices.length, blocks)}${pickGroup(plan)}${group("Already here", plan.alreadyHere.count, here)}${group("Notes", plan.notes.length, plan.notes)}</div>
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

/** Show the review. `onImport` runs when you press Import; `onPick` when you pick a Block for a Category. */
export function openWalkReview(input: { plan: WalkPlan; source: string; onImport: () => void; onPick?: (category: string, blockId: string) => void }): void {
  const scroll = mounted?.querySelector(".ir-list")?.scrollTop ?? 0;
  closeWalkReview();
  const host = document.createElement("div");
  host.innerHTML = renderWalkReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const list = root.querySelector<HTMLElement>(".ir-list");
  if (list) list.scrollTop = scroll;
  root.querySelectorAll<HTMLSelectElement>("[data-wr-pick]").forEach((select) => select.addEventListener("change", () => input.onPick?.(select.dataset.wrPick ?? "", select.value)));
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
