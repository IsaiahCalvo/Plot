import { leftOutWords, newMediaWords, type WalkChoice, type WalkPlan } from "../document/walk-import.ts";
import { closetsWords } from "../document/walk-closets.ts";
import { mediaSort, mediaWords } from "../document/walk-media.ts";
import { followReviewLock } from "./review-lock.ts";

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

/** The Blocks to pick from, under their Categories when they span more than one. */
function optionsHtml(choices: readonly WalkChoice[], blockId: string | undefined): string {
  const option = (one: WalkChoice) => `<option value="${escapeHtml(one.blockId)}"${one.blockId === blockId ? " selected" : ""}>${escapeHtml(one.label ?? one.name)}</option>`;
  const groups = [...new Set(choices.map((one) => one.group))];
  return groups.map((group) => {
    const options = choices.filter((one) => one.group === group).map(option).join("");
    return group === undefined ? options : `<optgroup label="${escapeHtml(group)}">${options}</optgroup>`;
  }).join("");
}

/**
 * One row for each Category with a Block to pick: Walkthru has no Category Types, so a Category may have several
 * Blocks here. It starts on the Block Plot would use, marked as picked for the designer; one with none is left out.
 *
 * Rows always stay in their original order inside one list so picking a Block for one Category never shifts the
 * remaining pickers (#569). When any Category has a Block picked, the heading switches from "Not in this job" to
 * "Block for each Category" so it never reads "Not in this job 0" (#550).
 */
function pickGroup(plan: WalkPlan): string {
  if (plan.notInJob.length === 0) return "";
  const row = (one: WalkPlan["notInJob"][number], index: number): string => {
    const tags = one.blockId || !one.tags.length ? "" : `: ${one.tags.join(", ")}`;
    const count = one.blockId ? one.total : one.count;
    const what = `${count ? `${count} × ` : ""}${escapeHtml(one.category)}${escapeHtml(tags)}${one.blockId && one.auto ? `<span class="wr-auto">Picked for you</span>` : ""}`;
    return `<li class="wr-li wr-pick"><label class="ir-why" for="wr-pick-${index}">${what}</label><select id="wr-pick-${index}" class="p-input ir-pick" data-wr-pick="${escapeHtml(one.category)}" aria-label="Block for ${escapeHtml(one.category)}"${one.choices.length ? "" : " disabled"}><option value="">Leave out</option>${optionsHtml(one.choices, one.blockId)}</select></li>`;
  };
  const left = plan.notInJob.filter((one) => !one.blockId);
  const pickedCount = plan.notInJob.length - left.length;
  const leftDevices = left.reduce((sum, one) => sum + one.count, 0);
  const title = pickedCount === 0 ? "Not in this job" : "Block for each Category";
  const count = pickedCount === 0 ? leftDevices : plan.notInJob.length;
  const leftNote = pickedCount > 0 && leftDevices > 0
    ? ` ${leftDevices} ${leftDevices === 1 ? "device is" : "devices are"} still left out.`
    : "";
  const hint = `<p class="wr-hint">Pick a Block to bring a Category in, or leave it out.${leftNote}</p>`;
  return `
    <section class="ir-group">
      <h3>${title} <span class="num">${count}</span></h3>
      ${hint}
      <ul class="ir-rows">${plan.notInJob.map((one, index) => row(one, index)).join("")}</ul>
    </section>`;
}

/** Rows with a tick each: what the walk changed, and what was deleted here. */
function tickGroup(title: string, hint: string, rows: readonly { readonly id: string; readonly words: string; readonly ticked: boolean; readonly why?: string; readonly blocked?: boolean }[]): string {
  if (rows.length === 0) return "";
  return `
    <section class="ir-group">
      <h3>${title} <span class="num">${rows.length}</span></h3>
      <p class="wr-hint">${hint}</p>
      <ul class="ir-rows">${rows.map((one) => `<li class="fr-li"><label class="p-check fr-row"><input type="checkbox" data-wr-tick="${escapeHtml(one.id)}"${one.ticked ? " checked" : ""}${one.blocked ? " disabled" : ""}/><span>${escapeHtml(one.words)}${one.why && !one.ticked ? `<span class="wr-auto">${escapeHtml(one.why)}</span>` : ""}</span></label></li>`).join("")}</ul>
    </section>`;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Pages and devices the walk no longer has. Plot deletes nothing by itself. */
function goneGroup(rows: readonly string[]): string {
  if (rows.length === 0) return "";
  return `
    <section class="ir-group">
      <h3>Gone from the walk <span class="num">${rows.length}</span></h3>
      <p class="wr-hint">${rows.length === 1 ? "It stays in this job. Delete it here if you don't need it." : "They stay in this job. Delete them here if you don't need them."}</p>
      <ul class="ir-rows">${rows.map((row) => `<li class="wr-li"><span class="ir-why">${escapeHtml(row)}</span></li>`).join("")}</ul>
    </section>`;
}

/** What the person wrote about the whole walk. */
function noteGroup(note: string | undefined): string {
  if (!note) return "";
  return `
    <section class="ir-group">
      <h3>Note from the walk</h3>
      <p class="wr-hint">It stays with this job and goes to Survey with it.</p>
      <ul class="ir-rows"><li class="wr-li"><span class="ir-why wr-note">${escapeHtml(note)}</span></li></ul>
    </section>`;
}

export function renderWalkReviewHtml(input: { plan: WalkPlan; source: string; survey?: boolean; newDocumentIn?: string }): string {
  const { plan } = input;
  const fresh = plan.pages.filter((page) => page.isNew);
  const added = plan.addedSheets ?? [];
  // A Survey page already reads as its document's name (#885): the Sheet's same name is not said twice.
  const pages = plan.pages.map((page) => `${page.page} ${page.isNew ? "becomes" : "is already"} ${page.sheet}${page.title && !page.page.startsWith(`${page.title}, page `) ? `, ${page.title}` : ""}`);
  const extraSheets = added.map((one) => `${one.sheet}${one.title ? `, ${one.title}` : ""}`);
  const closets = plan.closets ?? [];
  const closetRows = closets.map((one) => (one.had ? `${one.name} is already in this job. Its tag goes on ${one.sheet}.` : `${one.name} on ${one.sheet}`));
  const blocks = plan.byBlock.map((one) => `${one.count} × ${plan.labels?.[one.block] ?? one.block}`);
  const here = plan.alreadyHere.count ? [`${plural(plan.alreadyHere.count, "device is", "devices are")} in this job already, so ${plan.alreadyHere.count === 1 ? "it is" : "they are"} not added again.`] : [];
  const can = plan.actions.length > 0;
  const changes = plan.changes ?? [];
  const deleted = plan.deletedHere ?? [];
  const gone = plan.gone ?? [];
  /** Nothing is ticked yet, but a tick would give Import something to do. */
  const waiting = !can && (changes.length > 0 || deleted.length > 0);
  const taken = changes.filter((one) => one.ticked).length;
  const leftOut = leftOutWords(plan);
  const media = plan.newMedia ?? [];
  const mediaTitle = media.every((one) => one.media.every((entry) => mediaSort(entry) === "photo")) ? "New photos" : "New Media";
  const nothingNew = fresh.length === 0 && added.length === 0 && plan.devices.length === 0 && closets.length === 0;
  /** Only photos or the note come in: the line says those, not "0 plan Sheets". */
  const small = nothingNew && (media.length > 0 || Boolean(plan.walkNote));
  const summaryParts: string[] = [];
  if (fresh.length > 0 || (!small && added.length === 0 && plan.devices.length === 0)) summaryParts.push(plural(fresh.length, "plan Sheet", "plan Sheets"));
  if (added.length > 0) summaryParts.push(`${plural(added.length, "other Sheet", "other Sheets")} (${added.map((one) => one.sheet).join(", ")})`);
  if (closets.length > 0) summaryParts.push(closetsWords(closets.length));
  if (!small) summaryParts.push(plural(plan.devices.length, "device", "devices"));
  if (media.length > 0) summaryParts.push(`${newMediaWords(plan)} for devices already here`);
  if (small && plan.walkNote) summaryParts.push("the walk's note");
  const onlyChanges = taken > 0 && nothingNew && !small;
  const joined = summaryParts.length === 1 ? summaryParts[0] : summaryParts.length === 2
    ? `${summaryParts[0]} and ${summaryParts[1]}`
    : `${summaryParts.slice(0, -1).join(", ")}, and ${summaryParts.at(-1)}`;
  const sub = can
    ? input.newDocumentIn
      ? `Creates a document in ${input.newDocumentIn} with ${joined}.`
      : `${onlyChanges ? `Makes ${plural(taken, "change", "changes")}` : `Adds ${joined}${taken ? `${summaryParts.length > 1 ? "," : ""} and makes ${plural(taken, "change", "changes")}` : ""}`}. Nothing changes until you import. Ctrl+Z takes it all back.`
    : waiting ? "Tick what you want from the walk. Nothing is ticked now, so nothing changes."
    : input.newDocumentIn ? "Plot couldn't find any pages or devices it could bring in." : input.survey ? "This document already has this Survey package." : "Nothing to add: this job already has this walk.";
  return `
    <div class="dialog-backdrop" data-walk-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="walk-review-title">
        <div class="dialog-head">
          <h2 id="walk-review-title">${input.survey ? "Import Survey package" : "Import a walk"} from ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-wr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        <p class="dialog-sub">${escapeHtml(sub)}</p>
        <div class="ir-list">${group("Pages", plan.pages.length, pages)}${group("Closets", closets.length, closetRows)}${pickGroup(plan)}${tickGroup("Changed in the walk", "Ticked changes are made here when you import.", changes)}${tickGroup("You deleted these here", "Tick one to bring it back.", deleted)}${group(mediaTitle, media.length, media.map((one) => `${mediaWords(one.media)} on ${one.tag}`))}${noteGroup(plan.walkNote)}${goneGroup(gone)}${group("Devices", plan.devices.length, blocks)}${group("Other Sheets added", added.length, extraSheets)}${group("Already here", plan.alreadyHere.count, here)}${group("Notes", plan.notes.length, plan.notes)}</div>
        <div class="dialog-actions">
          ${leftOut ? `<p class="wr-left">Left out: ${escapeHtml(leftOut)}</p>` : ""}
          <button type="button" class="secondary" data-wr-close>${can || waiting ? "Not now" : "Close"}</button>
          ${can || waiting ? `<button type="button" data-wr-import${can ? "" : " disabled"}>Import</button>` : ""}
        </div>
      </div>
    </div>`;
}

let mounted: HTMLElement | null = null;
/** The picker or tick just answered: the review is built again after it, and the focus goes back there. */
let answered: string | null = null;

/**
 * What has the focus when the review opens, so what Enter presses. Import only when nothing is left out (KAL-1005): a
 * walk with devices left out starts on their Category's picker, so Enter can't make a job without them by accident.
 */
export function walkReviewStart(plan: WalkPlan): string {
  const notNow = ".dialog-actions [data-wr-close]";
  const leftOut = plan.notInJob.filter((one) => !one.blockId && one.count > 0);
  if (leftOut.length > 0) {
    const open = leftOut.find((one) => one.choices.length > 0);
    return open ? fieldOf("pick", open.category) : notNow;
  }
  if (plan.actions.length > 0) return "[data-wr-import]";
  const tick = [...(plan.changes ?? []), ...(plan.deletedHere ?? [])].find((one) => !("blocked" in one && one.blocked));
  return tick ? fieldOf("tick", tick.id) : notNow;
}

const fieldOf = (kind: "pick" | "tick", value: string): string => `[data-wr-${kind}="${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"]`;

export function closeWalkReview(): void {
  mounted?.remove();
  mounted = null;
}

/** Show the review. A pick rebuilds its plan before Import can use it. */
export function openWalkReview(input: {
  plan: WalkPlan;
  source: string;
  survey?: boolean;
  newDocumentIn?: string;
  onImport: () => Promise<void>;
  onPick?: (category: string, blockId: string) => Promise<void>;
  onTick?: (id: string, on: boolean) => Promise<void>;
  onClose: () => void;
  onError: (error: unknown) => void;
}): void {
  const scroll = mounted?.querySelector(".ir-list")?.scrollTop ?? 0;
  closeWalkReview();
  const host = document.createElement("div");
  host.innerHTML = renderWalkReviewHtml(input);
  const root = host.firstElementChild as HTMLElement;
  document.body.append(root);
  mounted = root;
  const list = root.querySelector<HTMLElement>(".ir-list");
  if (list) list.scrollTop = scroll;
  const go = root.querySelector<HTMLButtonElement>("[data-wr-import]");
  const selects = root.querySelectorAll<HTMLSelectElement>("[data-wr-pick]");
  const dismiss = (): void => {
    if (mounted !== root || go?.getAttribute("aria-busy") === "true") return;
    closeWalkReview();
    answered = null;
    input.onClose();
  };
  if (!input.newDocumentIn) followReviewLock(root, go, "import", () => "Import");
  const ticks = root.querySelectorAll<HTMLInputElement>("[data-wr-tick]");
  /** Work the plan out again on a changed answer; nothing else may change meanwhile. */
  const answer = (field: string, run: Promise<void> | undefined): void => {
    if (!run) return;
    answered = field;
    if (go) go.disabled = true;
    [...selects, ...ticks].forEach((field) => { field.disabled = true; });
    void run.catch((error) => {
      if (mounted !== root) return;
      dismiss();
      input.onError(error);
    });
  };
  selects.forEach((select) => select.addEventListener("change", () => answer(fieldOf("pick", select.dataset.wrPick ?? ""), input.onPick?.(select.dataset.wrPick ?? "", select.value))));
  ticks.forEach((tick) => tick.addEventListener("change", () => answer(fieldOf("tick", tick.dataset.wrTick ?? ""), input.onTick?.(tick.dataset.wrTick ?? "", tick.checked))));
  go?.addEventListener("click", () => {
    if (go?.getAttribute("aria-busy") === "true") return;
    go.setAttribute("aria-busy", "true");
    root.querySelectorAll<HTMLButtonElement | HTMLSelectElement | HTMLInputElement>("button, select, input").forEach((field) => { field.disabled = true; });
    const progress = document.createElement("span");
    progress.className = "wr-progress";
    progress.setAttribute("role", "status");
    progress.tabIndex = -1;
    progress.innerHTML = '<span class="save-spin" aria-hidden="true"></span><span></span>';
    progress.lastElementChild!.textContent = input.plan.devices.length
      ? `Importing ${plural(input.plan.devices.length, "device", "devices")}…`
      : input.plan.pages.some((page) => page.isNew) ? "Importing Sheets…" : "Importing…";
    go.before(progress);
    progress.focus({ preventScroll: true });
    void input.onImport().catch(input.onError).finally(() => {
      if (mounted === root) closeWalkReview();
    });
  });
  root.querySelectorAll("[data-wr-close]").forEach((button) => button.addEventListener("click", dismiss));
  root.addEventListener("click", (event) => {
    if (event.target === root) dismiss();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      dismiss();
    }
  });
  const back = answered ? root.querySelector<HTMLElement>(answered) : null;
  answered = null;
  if (back) back.focus({ preventScroll: true });
  else root.querySelector<HTMLElement>(walkReviewStart(input.plan))?.focus();
}
