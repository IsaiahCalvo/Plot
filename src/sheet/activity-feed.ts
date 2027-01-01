import type { ActivityEvent, ActivityKind } from "../document/activity.ts";
import type { PlotDocument } from "../document/model.ts";
import { allSheets, drawingNumber } from "../document/sheet.ts";
import { icon, type IconName } from "../shell/icons.ts";
import { sheetHost } from "./sheet-manage.ts";
import { repaintApp } from "../shell/contracts.ts";
import { suiteState } from "../suite/suite-account.ts";
import { activityLines } from "./activity-log.ts";
import { goToMarks, markGlyph } from "./markups-panel.ts";

/**
 * Survey's History (components/revisions/RevisionsPanel.jsx, KAL-1001): who
 * changed what, newest first, by day. Repeat edits of one mark by one person
 * fold into one line. A click goes to the marks; a deleted one offers Restore.
 */
type Filter = "all" | "me" | "deleted";
type Status = "created" | "edited" | "deleted" | "restored" | "other";

const FILTERS: readonly (readonly [Filter, string])[] = [["all", "Everyone"], ["me", "Only me"], ["deleted", "Deleted"]];
const LEGEND: readonly (readonly [Status, string])[] = [["created", "Added"], ["edited", "Edited"], ["deleted", "Deleted"], ["restored", "Restored"]];

export const view = {
  tab: "changes" as "changes" | "steps",
  searching: false,
  text: "",
  filter: "all" as Filter,
  statuses: new Set<Status>(),
  picked: null as string | null,
  open: new Set<string>(),
  shown: 150,
};

const FOLD_MS = 15 * 60 * 1000;
const FOLDS: ReadonlySet<ActivityKind> = new Set(["moved", "resized", "rotated", "recolored", "erased", "textEdited", "edited"]);
const SHORT: Partial<Record<ActivityKind, string>> = { moved: "Moved it", resized: "Resized it", rotated: "Rotated it", recolored: "Changed its look", erased: "Erased part of it", textEdited: "Edited its text" };

const statusOf = (kind: ActivityKind): Status => (kind === "created" || kind === "deleted" || kind === "restored" ? kind : kind === "undo" || kind === "redo" ? "other" : "edited");

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const isMe = (event: ActivityEvent): boolean => (event.by ?? "") === (suiteState().name ?? "");
/** "You", the first name, or "Someone" for work done with no account, seen from one. */
const nameOf = (event: ActivityEvent): string => (isMe(event) ? "You" : !event.by ? "Someone" : (event.by.split("@")[0] ?? event.by).split(/\s+/)[0]!);

function startOfDay(ms: number): number {
  return new Date(ms).setHours(0, 0, 0, 0);
}

/** "Today", "Yesterday", "Tuesday" this week, "Mon, Sep 21", and with the year when it is another one. */
export function dayLabel(ms: number, now: number): string {
  const days = Math.round((startOfDay(now) - startOfDay(ms)) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  const date = new Date(ms);
  if (days < 7) return date.toLocaleDateString("en-US", { weekday: "long" });
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", ...(date.getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) });
}

let clock: Intl.DateTimeFormat | null = null;
function clockLabel(ms: number, now: number): string {
  if (now - ms >= 0 && now - ms < 60_000) return "Just now";
  clock ??= new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });
  return clock.format(ms);
}

/** A folded line's time: "2:10–2:41 PM". */
export function rangeLabel(first: number, last: number, now: number): string {
  const [from, to] = [clockLabel(first, now), clockLabel(last, now)];
  if (from === to) return to;
  if (to === "Just now") return `${from}–now`;
  return `${from.slice(-2) === to.slice(-2) ? from.slice(0, -3) : from}–${to}`;
}

export type ActivityGroup = { readonly key: string; readonly events: readonly ActivityEvent[]; readonly last: ActivityEvent };

/** Newest first, with repeat edits of one mark by one person close together as one line. */
export function foldActivity(events: readonly ActivityEvent[]): readonly ActivityGroup[] {
  const groups: ActivityEvent[][] = [];
  for (const event of events) {
    const prev = groups.at(-1)?.at(-1);
    const same = prev && FOLDS.has(event.kind) && prev.kind === event.kind && event.markIds && prev.markIds?.join() === event.markIds.join() && prev.by === event.by && event.at - prev.at < FOLD_MS;
    if (same) groups.at(-1)!.push(event);
    else groups.push([event]);
  }
  return groups.map((list) => ({ key: list[0]!.id, events: list, last: list.at(-1)! })).reverse();
}

function sentence(event: ActivityEvent): string {
  return [event.verb, event.noun].filter(Boolean).join(" ");
}

const pageOf = (event: ActivityEvent): string => (event.sheetId ? drawingNumber(event.sheetId) : "");

export function filterActivity(groups: readonly ActivityGroup[], by: { readonly filter: Filter; readonly statuses: ReadonlySet<Status>; readonly text: string }): readonly ActivityGroup[] {
  const words = by.text.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return groups.filter(({ last }) => {
    if (by.filter === "me" && !isMe(last)) return false;
    if (by.filter === "deleted" && last.kind !== "deleted") return false;
    if (by.statuses.size > 0 && !by.statuses.has(statusOf(last.kind))) return false;
    if (words.length === 0) return true;
    const hay = `${nameOf(last)} ${last.by ?? ""} ${sentence(last)} page ${pageOf(last)}`.toLowerCase();
    return words.every((word) => hay.includes(word));
  });
}

function glyphOf(event: ActivityEvent): IconName {
  if (event.kind === "undo" || event.kind === "redo") return event.kind;
  if (event.mark) return markGlyph(event.mark);
  if (event.markIds) return "annotations";
  const words = event.noun;
  if (/Block|Device|camera|part/i.test(words)) return "block";
  if (/Keynote|note/i.test(words)) return "notes";
  if (/Layer/i.test(words)) return "layers";
  if (/cable|Pathway|run/i.test(words)) return "route";
  if (/Schedule|Bill of Materials/i.test(words)) return "table";
  if (/closet|riser|backbone|MDF|IDF/i.test(words)) return "network";
  if (/Typical/i.test(words)) return "typical";
  if (/Page|Sheet|plan|view/i.test(words)) return "sheet";
  return "pen";
}

/** Where each mark is now: a mark moved to another Page is still found. */
function placesOf(document: PlotDocument): ReadonlyMap<string, string> {
  return new Map(allSheets(document).flatMap((sheet) => sheet.shapes.map((shape) => [shape.id, sheet.id] as const)));
}

function actionsHtml(event: ActivityEvent, places: ReadonlyMap<string, string>): string {
  if (!event.markIds || event.markIds.some((id) => places.has(id))) return event.kind === "deleted" && event.markIds ? `<span class="dh-note">Back on the page now</span>` : "";
  if (event.gone) return `<button type="button" class="dh-restore" data-dh-restore="${esc(event.id)}">${icon("sRestore", 15)}<span>Restore</span></button>`;
  return `<span class="dh-note">${event.kind === "deleted" ? "Undo can bring it back while this job is open." : `${event.markIds.length === 1 ? "This annotation is" : "These annotations are"} no longer on the page.`}</span>`;
}

function groupHtml(group: ActivityGroup, places: ReadonlyMap<string, string>, now: number): string {
  const { last, events, key } = group;
  const picked = view.picked === key;
  const folded = events.length > 1;
  const open = folded && view.open.has(key);
  const page = pageOf(last);
  const time = folded ? rangeLabel(events[0]!.at, last.at, now) : clockLabel(last.at, now);
  const act = picked ? actionsHtml(last, places) : "";
  const children = open
    ? [...events].reverse().map((event) => `<li class="dh-child"><span>${SHORT[event.kind] ?? "Edited it"}</span><span class="dh-m">${clockLabel(event.at, now)}</span></li>`).join("")
    : "";
  return `<li class="dh-item${picked ? " is-picked" : ""}" data-status="${statusOf(last.kind)}">
      <button type="button" class="dh-row" data-dh-row="${esc(key)}" aria-pressed="${picked}"><i class="dh-st" aria-hidden="true"></i><span class="dh-g">${icon(glyphOf(last), 16)}</span><span class="dh-main"><span class="dh-s"><b>${esc(nameOf(last))}</b> <span class="dh-v">${esc(last.verb)}</span>${last.noun ? ` ${esc(last.noun)}` : ""}</span><span class="dh-m">${esc([time, page].filter(Boolean).join(" · "))}</span></span></button>
      ${folded ? `<button type="button" class="dh-fold" data-dh-fold="${esc(key)}" aria-expanded="${open}">${events.length} edits${icon("caret", 12)}</button>` : ""}
      ${act ? `<div class="dh-act">${act}</div>` : ""}${children ? `<ol class="dh-children">${children}</ol>` : ""}</li>`;
}

function emptyWords(): string {
  if (view.text.trim()) return "Nothing matches that search.";
  if (view.statuses.size > 0) return "Nothing matches this filter.";
  if (view.filter === "me") return "You haven’t changed anything in this job yet.";
  if (view.filter === "deleted") return "Nothing has been deleted. Deleted annotations show up here so you can bring them back.";
  return "No changes yet. Marks and Blocks people add, change or delete show up here.";
}

let lastDocument: PlotDocument | null = null;

function bodyHtml(): string {
  if (!lastDocument) return "";
  const now = Date.now();
  const groups = filterActivity(foldActivity(activityLines(lastDocument)), view);
  if (groups.length === 0) return `<p class="empty-line">${emptyWords()}</p>`;
  const places = placesOf(lastDocument);
  let day = "";
  const rows = groups.slice(0, view.shown).map((group) => {
    const label = dayLabel(group.last.at, now);
    const head = label === day ? "" : `<li class="dh-day">${label}</li>`;
    day = label;
    return `${head}${groupHtml(group, places, now)}`;
  });
  const more = groups.length > view.shown ? `<button type="button" class="dh-more" data-dh-more>Show older</button>` : "";
  return `<p class="dh-count" aria-live="polite">${groups.length === 1 ? "1 entry" : `${groups.length} entries`}</p><ol class="dh-list">${rows.join("")}</ol>${more}`;
}

export function renderActivityHtml(document: PlotDocument): string {
  lastDocument = document;
  const search = view.searching ? `<label class="p-search">${icon("search", 14)}<input type="search" data-dh-search placeholder="Search history" value="${esc(view.text)}" aria-label="Search history" autocomplete="off" spellcheck="false" /></label>` : "";
  // Nothing to sort through yet: the line alone, with no filters or color key over it (KAL-1076).
  if (activityLines(document).length === 0) return `<div data-dh-body>${bodyHtml()}</div>`;
  return `<div class="dh-head">${search}
      <div class="seg pp-seg" role="group" aria-label="Whose changes">${FILTERS.map(([id, label]) => `<button type="button" class="seg-item" data-dh-filter="${id}" aria-pressed="${view.filter === id}">${label}</button>`).join("")}</div>
      <div class="dh-legend" role="group" aria-label="Kind of change">${LEGEND.map(([id, label]) => `<button type="button" data-dh-status="${id}" data-status="${id}" aria-pressed="${view.statuses.has(id)}"><i class="dh-st" aria-hidden="true"></i>${label}</button>`).join("")}</div>
    </div><div data-dh-body>${bodyHtml()}</div>`;
}

/** Repaints the list alone, so a search or a pick costs no paint of the desk. */
function paint(): void {
  const body = document.querySelector<HTMLElement>("[data-dh-body]");
  if (body) body.innerHTML = bodyHtml();
  for (const button of document.querySelectorAll<HTMLElement>("[data-dh-filter]")) button.setAttribute("aria-pressed", String(button.dataset.dhFilter === view.filter));
  for (const button of document.querySelectorAll<HTMLElement>("[data-dh] [data-dh-status]")) button.setAttribute("aria-pressed", String(view.statuses.has(button.dataset.dhStatus as Status)));
}

function flip<T>(set: Set<T>, item: T): void {
  if (!set.delete(item)) set.add(item);
}

function pick(key: string): void {
  view.picked = view.picked === key ? null : key;
  const event = lastDocument && foldActivity(activityLines(lastDocument)).find((group) => group.key === key)?.last;
  if (!event || !lastDocument || view.picked === null) return;
  const places = placesOf(lastDocument);
  const ids = event.markIds?.filter((id) => places.has(id)) ?? [];
  const sheetId = ids.length > 0 ? places.get(ids[0]!)! : event.sheetId;
  if (ids.length > 0) goToMarks.peek()?.(sheetId!, ids.filter((id) => places.get(id) === sheetId));
  else if (sheetId && sheetId !== sheetHost.peek()?.current() && allSheets(lastDocument).some((sheet) => sheet.id === sheetId)) sheetHost.peek()?.open(sheetId);
}

function restore(id: string): void {
  const event = lastDocument && activityLines(lastDocument).find((item) => item.id === id);
  if (!event?.gone || !lastDocument) return;
  const sheets = allSheets(lastDocument);
  const sheetId = sheets.some((sheet) => sheet.id === event.sheetId) ? event.sheetId! : null;
  if (!sheetId) {
    sheetHost.peek()?.say("Its Page was deleted too. Undo that first.", "error");
    return;
  }
  const ids = event.gone.map((shape) => shape.id);
  if (sheetHost.peek()?.run([{ type: "restoreMarks", sheetId, shapes: event.gone }], "Restore Annotation", "Restored", sheetId)) goToMarks.peek()?.(sheetId, ids);
}

let bound = false;

export function bindActivityFeed(): void {
  if (bound) return;
  bound = true;
  document.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement) || !field.matches("[data-dh-search]")) return;
    view.text = field.value;
    paint();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !(event.target instanceof HTMLInputElement) || !event.target.matches("[data-dh-search]")) return;
    event.stopPropagation();
    view.searching = false;
    view.text = "";
    repaintApp.peek()?.();
  }, true);
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    const data = target?.closest<HTMLElement>("[data-dh-tab], [data-dh-search-open], [data-dh-filter], [data-dh-status], [data-dh-row], [data-dh-fold], [data-dh-restore], [data-dh-more]")?.dataset;
    if (!data) return;
    if (data.dhTab) {
      view.tab = data.dhTab === "steps" ? "steps" : "changes";
      repaintApp.peek()?.();
    } else if (data.dhSearchOpen !== undefined) {
      view.searching = !view.searching;
      view.text = "";
      repaintApp.peek()?.();
      if (view.searching) requestAnimationFrame(() => document.querySelector<HTMLInputElement>("[data-dh-search]")?.focus());
    } else if (data.dhRestore) {
      restore(data.dhRestore);
    } else {
      if (data.dhFilter) view.filter = data.dhFilter as Filter;
      else if (data.dhStatus) flip(view.statuses, data.dhStatus as Status);
      else if (data.dhFold) flip(view.open, data.dhFold);
      else if (data.dhRow) pick(data.dhRow);
      else view.shown += 150;
      paint();
      const again = data.dhRow ? `[data-dh-row="${CSS.escape(data.dhRow)}"]` : data.dhFold ? `[data-dh-fold="${CSS.escape(data.dhFold)}"]` : "";
      if (again) document.querySelector<HTMLElement>(again)?.focus({ preventScroll: true });
    }
  });
}
