import { leftOutWords, newMediaWords, type WalkChoice, type WalkPlan } from "../document/walk-import.ts";
import type { WalkTypicalRow } from "../document/walk-typicals.ts";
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

/** A few Tags to know a Category by, not all sixteen of them. */
const someTags = (tags: readonly string[]): string => (tags.length > 6 ? `${tags.slice(0, 5).join(", ")} and ${tags.length - 5} more` : tags.join(", "));

const auto = (on: boolean | undefined): string => (on ? `<span class="wr-auto">Picked for you</span>` : "");

/** The Typicals to pick from: the Block's own first, then the job's, then the library's. */
function typicalSelect(row: WalkTypicalRow, id: string): string {
  const option = (value: string, words: string, on: boolean) => `<option value="${escapeHtml(value)}"${on ? " selected" : ""}>${escapeHtml(words)}</option>`;
  const inGroup = (label: string, list: readonly WalkTypicalRow["choices"][number][]) => (list.length ? `<optgroup label="${label}">${list.map((one) => option(one.id, one.label, one.id === row.typicalId)).join("")}</optgroup>` : "");
  return `<select id="${id}" class="p-input ir-pick" data-wr-typical="${escapeHtml(row.category)}" aria-label="Typical for ${escapeHtml(row.category)}">${option("", row.own ? `${row.own} (Block's)` : "No Typical yet", !row.typicalId)}${inGroup("In this job", row.choices.filter((one) => one.inJob))}${inGroup("From the library", row.choices.filter((one) => !one.inJob))}</select>`;
}

/**
 * One row for each Category: the Block it comes in as, and the Typical all its devices take (KAL-1011). Walkthru has
 * no Category Types, so a Category may have several Blocks here. It starts on the Block Plot would use, marked as
 * picked for the designer; one with none is left out. A Category with one Block only shows its name.
 *
 * Rows always stay in their original order inside one list so picking a Block for one Category never shifts the
 * remaining pickers (#569). When any Category has a Block picked, the heading switches from "Not in this job" to
 * "Block for each Category" so it never reads "Not in this job 0" (#550).
 */
function pickGroup(plan: WalkPlan): string {
  const typicals = new Map((plan.typicals ?? []).map((one) => [one.category, one]));
  const settled = [...typicals.values()].filter((one) => !plan.notInJob.some((row) => row.category === one.category));
  if (plan.notInJob.length + settled.length === 0) return "";
  const line = (index: number, what: string, block: string, typical: WalkTypicalRow | undefined): string =>
    `<li class="wr-li wr-pick"><span class="ir-why">${what}</span>${block}${typical ? typicalSelect(typical, `wr-typical-${index}`) : typicals.size ? `<span class="wr-none" aria-hidden="true"></span>` : ""}</li>`;
  const row = (one: WalkPlan["notInJob"][number], index: number): string => {
    const typical = typicals.get(one.category);
    const tags = one.blockId || !one.tags.length ? "" : `: ${someTags(one.tags)}`;
    const count = one.blockId ? one.total : one.count;
    const what = `<label for="wr-pick-${index}">${count ? `${count} × ` : ""}${escapeHtml(one.category)}${escapeHtml(tags)}</label>${auto(Boolean(one.blockId) && (one.auto || typical?.auto))}`;
    return line(index, what, `<select id="wr-pick-${index}" class="p-input ir-pick" data-wr-pick="${escapeHtml(one.category)}" aria-label="Block for ${escapeHtml(one.category)}"><option value="">Leave out</option>${optionsHtml(one.choices, one.blockId)}</select>`, typical);
  };
  const settledRow = (one: WalkTypicalRow, index: number): string =>
    line(plan.notInJob.length + index, `${one.total} × ${escapeHtml(one.category)}${auto(one.auto)}`, `<span class="wr-block">${escapeHtml(one.block)}</span>`, one);
  const left = plan.notInJob.filter((one) => !one.blockId);
  const pickedCount = plan.notInJob.length - left.length + settled.length;
  const leftDevices = left.reduce((sum, one) => sum + one.count, 0);
  const title = pickedCount === 0 ? "Not in this job" : typicals.size ? "Block and Typical for each Category" : "Block for each Category";
  const count = pickedCount === 0 ? leftDevices : plan.notInJob.length + settled.length;
  const leftNote = pickedCount > 0 && leftDevices > 0
    ? ` ${leftDevices} ${leftDevices === 1 ? "device is" : "devices are"} still left out.`
    : "";
  const words = [
    ...(plan.notInJob.length ? ["Pick a Block to bring a Category in, or leave it out."] : []),
    ...(typicals.size ? ["Every device in the Category gets the Typical you pick."] : []),
  ].join(" ");
  return `
    <section class="ir-group">
      <h3>${title} <span class="num">${count}</span></h3>
      <p class="wr-hint">${words}${leftNote}</p>
      <ul class="ir-rows">${plan.notInJob.map(row).join("")}${settled.map(settledRow).join("")}</ul>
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
function goneGroup(rows: readonly string[], from: string): string {
  if (rows.length === 0) return "";
  return `
    <section class="ir-group">
      <h3>Gone from ${from} <span class="num">${rows.length}</span></h3>
      <p class="wr-hint">${rows.length === 1 ? "It stays in this job. Delete it here if you don't need it." : "They stay in this job. Delete them here if you don't need them."}</p>
      <ul class="ir-rows">${rows.map((row) => `<li class="wr-li"><span class="ir-why">${escapeHtml(row)}</span></li>`).join("")}</ul>
    </section>`;
}

/** What the person wrote about the whole walk. */
function noteGroup(note: string | undefined, from: string): string {
  if (!note) return "";
  return `
    <section class="ir-group">
      <h3>Note from ${from}</h3>
      <p class="wr-hint">It stays with this job and goes to Survey with it.</p>
      <ul class="ir-rows"><li class="wr-li"><span class="ir-why wr-note">${escapeHtml(note)}</span></li></ul>
    </section>`;
}

export function renderWalkReviewHtml(input: { plan: WalkPlan; source: string; survey?: boolean; plot?: boolean; newDocumentIn?: string; away?: string }): string {
  const { plan } = input;
  const from = plan.survey ? "Survey" : "the walk";
  const fresh = plan.pages.filter((page) => page.isNew);
  const added = plan.addedSheets ?? [];
  // A Survey page already reads as its document's name (#885): the Sheet's same name is not said twice.
  const pages = plan.pages.map((page) => {
    // "Depot.pdf, page 1 becomes B02" says it all when the Sheet's title is "Depot" or "Depot, page 1".
    const said = page.page.replace(/\.pdf(?=, page \d+$)/i, "");
    const title = page.title && ![page.page, said].some((label) => label === page.title || label.startsWith(`${page.title}, page `)) ? `, ${page.title}` : "";
    return `${page.page} ${page.isNew ? "becomes" : "is already"} ${page.sheet}${title}`;
  });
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
  /** Only photos or the note come in: the line says those, not "0 plan Pages". */
  const small = nothingNew && (media.length > 0 || Boolean(plan.walkNote));
  const summaryParts: string[] = [];
  if (fresh.length > 0 || (!small && added.length === 0 && plan.devices.length === 0)) summaryParts.push(plural(fresh.length, "plan Page", "plan Pages"));
  if (added.length > 0) summaryParts.push(`${plural(added.length, "other Page", "other Pages")} (${added.map((one) => one.sheet).join(", ")})`);
  if (closets.length > 0) summaryParts.push(closetsWords(closets.length));
  if (!small) summaryParts.push(plural(plan.devices.length, "device", "devices"));
  if (media.length > 0) summaryParts.push(`${newMediaWords(plan)} for devices already here`);
  if (small && plan.walkNote) summaryParts.push(plan.survey ? "the note from Survey" : "the walk's note");
  const onlyChanges = taken > 0 && nothingNew && !small;
  const joined = summaryParts.length === 1 ? summaryParts[0] : summaryParts.length === 2
    ? `${summaryParts[0]} and ${summaryParts[1]}`
    : `${summaryParts.slice(0, -1).join(", ")}, and ${summaryParts.at(-1)}`;
  const sub = can
    ? input.newDocumentIn
      ? `Creates a document in ${input.newDocumentIn} with ${joined}.`
      : `${onlyChanges ? `Makes ${plural(taken, "change", "changes")}` : `Adds ${joined}${taken ? `${summaryParts.length > 1 ? "," : ""} and makes ${plural(taken, "change", "changes")}` : ""}`}. Nothing changes until you import. Ctrl+Z takes it all back.`
    : waiting ? `Tick what you want from ${from}. Nothing is ticked now, so nothing changes.`
    : input.newDocumentIn ? "Plot couldn't find any pages or devices it could bring in." : input.survey ? "This document already has this Survey package." : input.plot ? "Nothing to add: this document already has this Plot job." : "Nothing to add: this job already has this walk.";
  return `
    <div class="dialog-backdrop" data-walk-review>
      <div class="dialog import-review" role="dialog" aria-modal="true" aria-labelledby="walk-review-title">
        <div class="dialog-head">
          <h2 id="walk-review-title">${input.plot ? "Import Plot job" : `${input.survey ? "Import Survey package" : "Import a walk"} from`} ${escapeHtml(input.source)}</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-wr-close aria-label="Close">${CLOSE_SVG}</button>
        </div>
        ${input.away ? `<p class="dialog-sub" data-wr-away>${escapeHtml(input.away)}</p>` : ""}<p class="dialog-sub">${escapeHtml(sub)}</p>
        <div class="ir-list">${group("Pages", plan.pages.length, pages)}${group("Closets", closets.length, closetRows)}${pickGroup(plan)}${tickGroup(`Changed in ${from}`, "Ticked changes are made here when you import.", changes)}${tickGroup("You deleted these here", "Tick one to bring it back.", deleted)}${group(mediaTitle, media.length, media.map((one) => `${mediaWords(one.media)} on ${one.tag}`))}${noteGroup(plan.walkNote, from)}${goneGroup(gone, from)}${group("Devices", plan.devices.length, blocks)}${group("Other Sheets added", added.length, extraSheets)}${group("Already here", plan.alreadyHere.count, here)}${group("Notes", plan.notes.length, plan.notes)}</div>
        <div class="dialog-actions"${leftOut ? " data-beside" : ""}>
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

const fieldOf = (kind: "pick" | "typical" | "tick", value: string): string => `[data-wr-${kind}="${value.replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"]`;

export function closeWalkReview(): void {
  mounted?.remove();
  mounted = null;
}

/** Show the review. A pick rebuilds its plan before Import can use it. */
export function openWalkReview(input: {
  plan: WalkPlan;
  source: string;
  survey?: boolean;
  /** The file is another Plot job, not a walk. */
  plot?: boolean;
  newDocumentIn?: string;
  /** Said first when the file belongs to a Plot document this device does not have (awayJobWords). */
  away?: string;
  onImport: () => Promise<void>;
  onPick?: (category: string, blockId: string) => Promise<void>;
  onTypical?: (category: string, typicalId: string) => Promise<void>;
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
  const typicals = root.querySelectorAll<HTMLSelectElement>("[data-wr-typical]");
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
    [...selects, ...typicals, ...ticks].forEach((field) => { field.disabled = true; });
    void run.catch((error) => {
      if (mounted !== root) return;
      dismiss();
      input.onError(error);
    });
  };
  selects.forEach((select) => select.addEventListener("change", () => answer(fieldOf("pick", select.dataset.wrPick ?? ""), input.onPick?.(select.dataset.wrPick ?? "", select.value))));
  typicals.forEach((select) => select.addEventListener("change", () => answer(fieldOf("typical", select.dataset.wrTypical ?? ""), input.onTypical?.(select.dataset.wrTypical ?? "", select.value))));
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
      : input.plan.pages.some((page) => page.isNew) ? "Importing Pages…" : "Importing…";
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
