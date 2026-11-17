import type { PlotDocument } from "../document/model.ts";
import type { PlanTextBox } from "../document/plan-text.ts";
import { findInProject, type FindHit } from "./find-search.ts";
import { drawingNumber } from "../document/sheet.ts";
import { keyText, matchesShortcut } from "../shell/keymap.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";

/**
 * The Find box. Ctrl+F on the desk, the Find button in a Schedule card, and
 * the Find stop on the phone bar all open it. It lives on the body, outside
 * Plot's repaint, like the browser's own find bar, and keeps the last query.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const SEARCH_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

type Wiring = {
  readonly document: () => PlotDocument | null;
  readonly onGo: (hit: FindHit) => void;
  /** The rooms the plan names for Devices with a blank Location, as the Schedule grid shows them. */
  readonly rooms?: (document: PlotDocument) => Promise<ReadonlyMap<string, string>>;
  /** The words printed on each Sheet's plan, by Sheet id. */
  readonly planWords?: (document: PlotDocument) => Promise<ReadonlyMap<string, readonly PlanTextBox[]>>;
  /** Says a line in the status toast: Find next's "2 of 9". */
  readonly say?: (words: string, tone?: "error") => void;
};

let wiring: Wiring | null = null;
let pop: HTMLElement | null = null;
let lastQuery = "";
let hits: FindHit[] = [];
let active = 0;
let rooms: ReadonlyMap<string, string> = new Map();
let planWords: ReadonlyMap<string, readonly PlanTextBox[]> = new Map();

function hitHtml(hit: FindHit, index: number): string {
  const on = index === active;
  if (hit.kind === "note") {
    return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
      <span class="find-tag num">Keynote ${hit.number}</span><span class="find-where num">${escapeHtml(drawingNumber(hit.sheetId))}</span>
      <span class="find-line">${escapeHtml(hit.text || "Empty keynote")}</span></li>`;
  }
  if (hit.kind === "annotation" || hit.kind === "plan") {
    // Plan words are the architect's, printed on the PDF; an Annotation is words he put on the Page.
    return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
      <span class="find-tag">${hit.kind === "plan" ? "On the plan" : "Annotation"}</span><span class="find-where num">${escapeHtml(drawingNumber(hit.sheetId))}</span>
      <span class="find-line">${escapeHtml(hit.text)}</span></li>`;
  }
  const line = hit.value ? `${hit.field === "Description" ? "" : `${hit.field} `}${hit.value}` : "No description";
  return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
    <span class="find-tag num">${escapeHtml(hit.tag)}</span><span class="find-where num">${escapeHtml(hit.sheet === "Unplaced" ? hit.sheet : drawingNumber(hit.sheet))}</span>
    <span class="find-line">${escapeHtml(line)}</span></li>`;
}

function paintHits(): void {
  if (!pop) return;
  const list = pop.querySelector<HTMLElement>("[data-find-list]");
  const input = pop.querySelector<HTMLInputElement>("[data-find-input]");
  if (!list || !input) return;
  const query = input.value.trim();
  list.innerHTML = hits.length > 0
    ? hits.map(hitHtml).join("")
    : query ? `<li class="find-empty">Nothing matches “${escapeHtml(query)}”. Try a tag like C-2-04, a room, or an IP.</li>` : `<li class="find-empty">Type a tag, a room, an IP, keynote text, or words on the plan.</li>`;
  input.setAttribute("aria-activedescendant", hits.length > 0 ? `find-hit-${active}` : "");
  list.querySelector(`[data-find-hit="${active}"]`)?.scrollIntoView({ block: "nearest" });
}

function search(): void {
  const input = pop?.querySelector<HTMLInputElement>("[data-find-input]");
  const document = wiring?.document();
  lastQuery = input?.value ?? "";
  hits = document ? findInProject(document, lastQuery, 40, rooms, planWords) : [];
  active = 0;
  paintHits();
}

/** The hits Find last went to, kept after it closes so Find next steps on through them. */
let stepping: { query: string; hits: FindHit[]; at: number } | null = null;

function go(index: number): void {
  const hit = hits[index];
  if (!hit || !wiring) return;
  stepping = { query: lastQuery, hits, at: index };
  closeFind();
  // A hit picked answers an earlier "Find something first".
  wiring.say?.("");
  wiring.onGo(hit);
}

/** One hit's name for the toast: its tag, keynote, or words. */
export function hitLabel(hit: FindHit): string {
  if (hit.kind === "device") return hit.tag;
  if (hit.kind === "note") return `Keynote ${hit.number}`;
  const words = hit.text.length > 40 ? `${hit.text.slice(0, 39)}…` : hit.text;
  return `“${words}”`;
}

/** Same hit, found again after the job changed: a Device by id, a keynote or Annotation by id, plan words by spot. */
function sameHit(a: FindHit, b: FindHit): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === "device" && b.kind === "device") return a.deviceId === b.deviceId;
  if (a.kind === "note" && b.kind === "note") return a.noteId === b.noteId;
  if (a.kind === "annotation" && b.kind === "annotation") return a.shapeId === b.shapeId;
  if (a.kind === "plan" && b.kind === "plan") return a.sheetId === b.sheetId && a.box.x0 === b.box.x0 && a.box.y0 === b.box.y0;
  return false;
}

/**
 * Find next (Shift+F4) and the one before (Ctrl+Shift+F4), with Find shut: the next of the hits Find last went
 * to, searched again on the job as it is now, and "2 of 9" in the toast. With Find open, the same keys move down
 * or up its list. Open PDF Studio's F3; F3 is Snap in Plot, so the keys are Excel's find again.
 */
export function stepFind(by: 1 | -1): void {
  const job = wiring?.document();
  if (!wiring || !job) return;
  if (findOpen()) {
    if (hits.length > 0) active = (active + (by > 0 ? 1 : hits.length - 1)) % hits.length;
    paintHits();
    return;
  }
  if (!stepping || !stepping.query.trim()) {
    wiring.say?.(`Find something first: press ${keyText("find")}, type, and pick a hit.`, "error");
    return;
  }
  const was = stepping.hits[stepping.at];
  const now = findInProject(job, stepping.query, 40, rooms, planWords);
  if (now.length === 0) {
    wiring.say?.(`Nothing matches “${stepping.query.trim()}” now.`, "error");
    stepping = null;
    return;
  }
  const from = was ? now.findIndex((hit) => sameHit(hit, was)) : -1;
  const at = from < 0 ? (by > 0 ? 0 : now.length - 1) : (from + by + now.length) % now.length;
  stepping = { query: stepping.query, hits: now, at };
  hits = now;
  active = at;
  // Going there can open another Page, which clears the toast: say it after.
  wiring.onGo(now[at]!);
  wiring.say?.(`${at + 1} of ${now.length}${now.length >= 40 ? " or more" : ""}: ${hitLabel(now[at]!)}`);
}

export function closeFind(): void {
  // The keys go back to the desk: with Find gone they sat on the page body, and Tab started at the left rail, not at the first Device.
  const held = pop !== null && document.activeElement instanceof Node && pop.contains(document.activeElement);
  pop?.remove();
  pop = null;
  if (held) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
}

export function findOpen(): boolean {
  return pop !== null && pop.isConnected;
}

export function openFind(): void {
  if (!wiring?.document()) return;
  if (findOpen()) {
    pop?.querySelector<HTMLInputElement>("[data-find-input]")?.select();
    return;
  }
  const host = document.createElement("div");
  host.innerHTML = `
    <div class="find-pop" role="dialog" aria-label="Find" data-find>
      <div class="find-field">${SEARCH_SVG}
        <input type="search" class="find-input" data-find-input placeholder="Find a tag, room, keynote or plan words" aria-label="Find" role="combobox" aria-expanded="true" aria-controls="find-list" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${escapeHtml(lastQuery)}" />
        <button type="button" class="p-btn is-icon" data-find-close aria-label="Close Find" title="Close (Esc)">${CLOSE_SVG}</button>
      </div>
      <ul class="find-list" id="find-list" role="listbox" data-find-list></ul>
    </div>`;
  pop = host.firstElementChild as HTMLElement;
  document.body.append(pop);
  const input = pop.querySelector<HTMLInputElement>("[data-find-input]")!;
  input.addEventListener("input", search);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (hits.length > 0) active = (active + (event.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length;
      paintHits();
    } else if (event.key === "Enter") {
      event.preventDefault();
      go(active);
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeFind();
    }
  });
  pop.querySelector("[data-find-close]")?.addEventListener("click", closeFind);
  pop.querySelector("[data-find-list]")?.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-find-hit]") : null;
    if (item) go(Number(item.dataset.findHit));
  });
  search();
  input.focus();
  input.select();
  const job = wiring.document();
  if (job && wiring.rooms) readLater(job, wiring.rooms(job), (found) => (rooms = found));
  if (job && wiring.planWords) readLater(job, wiring.planWords(job), (found) => (planWords = found));
}

/** Read the plan's rooms and words once Find is open; search again when they arrive. */
function readLater<T>(document: PlotDocument, reading: Promise<T>, keep: (found: T) => void): void {
  const opened = pop;
  void reading.then((found) => {
    keep(found);
    if (pop !== opened || !findOpen() || wiring?.document() !== document) return;
    const was = active;
    search();
    active = Math.min(was, Math.max(0, hits.length - 1));
    paintHits();
  }).catch(() => undefined);
}

/** Once per page: Ctrl+F and every `[data-open-find]` button open Find. */
export function installFind(input: Wiring): void {
  const first = wiring === null;
  wiring = input;
  if (!first) return;
  document.addEventListener("keydown", (event) => {
    if (matchesShortcut(event, "find") && wiring?.document()) {
      event.preventDefault();
      event.stopPropagation();
      openFind();
    }
  }, true);
  // Bubbling, after a schedule's own find again: Shift+F4 in a schedule finds the next cell there.
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || !wiring?.document()) return;
    const next = matchesShortcut(event, "find-next");
    if (!next && !matchesShortcut(event, "find-prev")) return;
    // Typing, or in a schedule, the keys are not the plan's: a schedule's find again is its own.
    const inField = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable='true'], [data-schedule]") && !event.target.closest("[data-find]");
    if (inField || document.querySelector("[data-schedule]")?.contains(document.activeElement)) return;
    event.preventDefault();
    stepFind(next ? 1 : -1);
  });
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-open-find]") : null;
    if (button) {
      event.preventDefault();
      openFind();
      return;
    }
    if (pop && event.target instanceof Node && !pop.contains(event.target)) closeFind();
  });
}
