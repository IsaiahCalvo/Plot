import type { PlotAction, PlotDocument } from "../document/model.ts";
import { modalShown } from "../shell/modal-trap.ts";
import type { PlanTextBox } from "../document/plan-text.ts";
import { findReplaceHits, hitsToReplace, replaceCount, type ReplaceHit, type ReplaceQuery } from "../document/text-replace.ts";
import { findInProject, type FindHit } from "./find-search.ts";
import { byPage, groupedHtml, matchParts, statusText } from "./find-panel.ts";
import { nextAfterReplace, planWordMatches, replacedMessage, replaceHitToFind } from "./find-replace.ts";
import { MORE_SVG, planNoteText, replaceEmptyHtml, replaceHitHtml, replaceSectionHtml } from "./find-replace-ui.ts";
import { drawingNumber } from "../document/sheet.ts";
import { isRedoKeyEvent, isUndoKeyEvent } from "../document/history.ts";
import { registerCommand } from "../shell/command-registry.ts";
import { keyText, matchesShortcut } from "../shell/keymap.ts";
import { focusDeskForKeys } from "../shell/tab-start.ts";
import { glideFrom } from "../shell/flip-glide.ts";
import { applyChromeState } from "../shell/bind-chrome.ts";
import { chromeState, openLeftPanel, setChromeState } from "../shell/chrome-state.ts";
import { isPhoneWindow } from "../shell/layout.ts";
import { onLeftPanel } from "../shell/left-seat.ts";
import { tipAttrs } from "../shell/tooltip.ts";

/**
 * Find. On a computer it is the Search text panel on the left rail, as in
 * Survey (KAL-1001): it stays open while you step through the hits. Ctrl+F on
 * the desk, the rail's glass and the Find button in a Schedule card open it. On
 * the phone it is a box on the body, opened from the bottom bar. Either way it
 * is one node outside Plot's repaint, and it keeps the last query.
 *
 * Ctrl+H, the typed REPLACE, or the chevron opens its Replace half (AutoCAD's
 * FIND with Replace, find-replace-ui.ts). There a click on a hit goes to it and
 * the list stays open, so you can look, then replace.
 */

function escapeHtml(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

const SEARCH_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const UP_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>`;
/** The count and its arrows, in Survey's words. */
const STATUS_HTML = `<div class="find-status is-idle" aria-live="polite" data-find-status>
        <span class="find-count num" data-find-count></span>
        <button type="button" class="p-btn is-icon" data-find-prev ${tipAttrs("Previous match", keyText("find-prev"))}>${UP_SVG}</button>
        <button type="button" class="p-btn is-icon" data-find-next ${tipAttrs("Next match", keyText("find-next"))}>${MORE_SVG}</button>
      </div>`;
const CLOSE_SVG = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;

type Wiring = {
  readonly document: () => PlotDocument | null;
  /** Which job is open: another one starts the panel again. */
  readonly job?: () => string | null;
  readonly onGo: (hit: FindHit) => void;
  /** The rooms the plan names for Devices with a blank Location, as the Schedule grid shows them. */
  readonly rooms?: (document: PlotDocument) => Promise<ReadonlyMap<string, string>>;
  /** The words printed on each Sheet's plan, by Sheet id. */
  readonly planWords?: (document: PlotDocument) => Promise<ReadonlyMap<string, readonly PlanTextBox[]>>;
  /** The words Plot prints on each page (page-words.ts). */
  readonly pageWords?: (document: PlotDocument) => Promise<ReadonlyMap<string, readonly PlanTextBox[]>>;
  /** Says a line in the status toast: Find next's "2 of 9". */
  readonly say?: (words: string, tone?: "error") => void;
  /** Make one tracked edit (a `replaceText`); returns why it failed, if it did. */
  readonly send?: (action: PlotAction, done: string) => string | undefined | void;
  /** Undo or redo one step of the job's history. */
  readonly history?: (direction: "undo" | "redo") => unknown;
};

let wiring: Wiring | null = null;
let pop: HTMLElement | null = null;
let lastQuery = "";
let hits: FindHit[] = [];
let active = 0;
let rooms: ReadonlyMap<string, string> = new Map();
let planWords: ReadonlyMap<string, readonly PlanTextBox[]> = new Map();
let pageWords: ReadonlyMap<string, readonly PlanTextBox[]> = new Map();
let replaceOpen = false;
let lastWith = "";
let matchCase = false;
let wholeWord = false;
let replaceHits: ReplaceHit[] = [];
/** What the box last did ("Replaced 7 in 5 places"), until you type again. */
let said: { text: string; error?: boolean } | null = null;
/** Right after a replace, Ctrl+Z in the box's fields undoes it, not the typing. */
let undoArmed = false;
/** The job the list was worked out from: an undo elsewhere makes it stale. */
let seenDoc: PlotDocument | null = null;
let pressedInPop = false;
/** The job the panel was built for, and the field in it that has the keys. */
let builtFor: string | null = null;
let keysIn: HTMLElement | null = null;
let fromRail = false;
let leaving = 0;
let catchUp = 0;

/** The panel lists every hit it can; the phone's short box keeps to the best ones. */
const PANEL_LIMIT = 300;
const PHONE_LIMIT = 40;

function docked(): boolean {
  return pop !== null && pop.classList.contains("is-docked");
}

function hitsIn(document: PlotDocument, query: string): FindHit[] {
  return isPhoneWindow() ? findInProject(document, query, PHONE_LIMIT, rooms, planWords, undefined, pageWords) : byPage(findInProject(document, query, PANEL_LIMIT, rooms, planWords, PANEL_LIMIT, pageWords));
}

/** The words you typed stand out in each row, as in Survey. */
function marked(text: string): string {
  return matchParts(text, lastQuery).map((part) => (part.match ? `<b class="find-match">${escapeHtml(part.text)}</b>` : escapeHtml(part.text))).join("");
}

function hitHtml(hit: FindHit, index: number): string {
  const on = index === active;
  if (hit.kind === "note") {
    return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
      <span class="find-tag num">Keynote ${hit.number}</span><span class="find-where num">${escapeHtml(drawingNumber(hit.sheetId))}</span>
      <span class="find-line">${hit.text ? marked(hit.text) : "Empty keynote"}</span></li>`;
  }
  if (hit.kind === "annotation" || hit.kind === "plan" || hit.kind === "page") {
    // Plan words are the architect's, printed on the PDF; page words are Plot's own; an Annotation is words he put on the Page.
    return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
      <span class="find-tag">${hit.kind === "plan" ? "On the plan" : hit.kind === "page" ? "On the page" : "Annotation"}</span><span class="find-where num">${escapeHtml(drawingNumber(hit.sheetId))}</span>
      <span class="find-line">${marked(hit.text)}</span></li>`;
  }
  const line = hit.value ? `${hit.field === "Description" ? "" : `${hit.field} `}${hit.value}` : "No description";
  return `<li role="option" id="find-hit-${index}" class="find-hit" aria-selected="${on}" data-find-hit="${index}">
    <span class="find-tag num">${marked(hit.tag)}</span><span class="find-where num">${escapeHtml(hit.sheet === "Unplaced" ? hit.sheet : drawingNumber(hit.sheet))}</span>
    <span class="find-line">${marked(line)}</span></li>`;
}

function replaceQuery(): ReplaceQuery {
  return { find: lastQuery, with: lastWith, ...(matchCase ? { matchCase } : {}), ...(wholeWord ? { wholeWord } : {}) };
}

/** The Replace bar and the lines under the list, from the hits as they stand. */
function paintReplace(): void {
  if (!pop) return;
  const one = pop.querySelector<HTMLButtonElement>("[data-replace-one]");
  const all = pop.querySelector<HTMLButtonElement>("[data-replace-all]");
  const current = replaceHits[active];
  const total = replaceCount(hitsToReplace(replaceHits));
  if (one) {
    one.disabled = !current || Boolean(current.locked);
    one.dataset.tip = current?.locked ? "This one is on a locked Layer" : "Replace this one and go to the next";
  }
  if (all) {
    all.disabled = total === 0;
    all.textContent = total > 0 ? `Replace all (${total})` : "Replace all";
  }
  const plan = pop.querySelector<HTMLElement>("[data-find-plan]");
  if (plan) {
    plan.textContent = replaceOpen ? planNoteText(planWordMatches(planWords, lastQuery.trim() ? lastQuery : "", { matchCase, wholeWord })) : "";
    plan.hidden = plan.textContent === "";
  }
  const note = pop.querySelector<HTMLElement>("[data-find-said]");
  if (note) {
    note.textContent = replaceOpen && said ? said.text : "";
    note.classList.toggle("is-error", Boolean(said?.error));
    note.hidden = note.textContent === "";
  }
}

function paintHits(): void {
  if (!pop) return;
  const list = pop.querySelector<HTMLElement>("[data-find-list]");
  const input = pop.querySelector<HTMLInputElement>("[data-find-input]");
  if (!list || !input) return;
  const query = input.value.trim();
  const shown = replaceOpen ? replaceHits.length : hits.length;
  if (replaceOpen) {
    list.innerHTML = shown > 0 ? replaceHits.map((hit, index) => replaceHitHtml(hit, index, index === active, lastQuery, lastWith, { matchCase, wholeWord })).join("") : replaceEmptyHtml(lastQuery);
  } else {
    list.innerHTML = hits.length > 0
      ? docked() ? groupedHtml(hits, hitHtml) : hits.map(hitHtml).join("")
      : query ? `<li class="find-empty">Nothing matches “${escapeHtml(query)}”. Try a tag like C-2-04, a room, or an IP.</li>` : `<li class="find-empty">Type a tag, a room, an IP, keynote text, or any words on a page.</li>`;
  }
  input.setAttribute("aria-activedescendant", shown > 0 ? `find-hit-${active}` : "");
  list.querySelector(`[data-find-hit="${active}"]`)?.scrollIntoView({ block: "nearest" });
  paintStatus(query, shown);
  paintReplace();
}

/** Survey's line under the field: "3 of 12", and the arrows. It keeps its room before you type. */
function paintStatus(query: string, count: number): void {
  const status = pop?.querySelector<HTMLElement>("[data-find-status]");
  if (!pop || !status) return;
  status.classList.toggle("is-idle", query === "");
  status.querySelector<HTMLElement>("[data-find-count]")!.textContent = statusText({ typed: query !== "", count, at: active, most: !replaceOpen && count >= PANEL_LIMIT });
  status.querySelectorAll<HTMLButtonElement>("button").forEach((button) => (button.disabled = count === 0));
  const clear = pop.querySelector<HTMLElement>("[data-find-clear]");
  if (clear) clear.hidden = query === "";
}

function search(): void {
  const input = pop?.querySelector<HTMLInputElement>("[data-find-input]");
  const document = wiring?.document() ?? null;
  lastQuery = input?.value ?? "";
  seenDoc = document;
  hits = document ? hitsIn(document, lastQuery) : [];
  replaceHits = document && replaceOpen ? findReplaceHits(document, replaceQuery()) : [];
  active = 0;
  paintHits();
}

/** The hits Find last went to, kept after it closes so Find next steps on through them. */
let stepping: { query: string; hits: FindHit[]; at: number } | null = null;

/** Work the list out again when the job changed under the box (an undo, an edit on the plan). */
function refreshIfStale(): void {
  if (!pop || wiring?.document() === seenDoc) return;
  const was = active;
  search();
  active = Math.min(was, Math.max(0, (replaceOpen ? replaceHits.length : hits.length) - 1));
  paintHits();
}

function go(index: number): void {
  if (!wiring) return;
  if (replaceOpen) {
    // Replace mode keeps the box open: look at the hit, then replace it.
    const document = wiring.document();
    const hit = replaceHits[index];
    const target = hit && document ? replaceHitToFind(hit, document) : null;
    if (!target) return;
    active = index;
    paintHits();
    const focused = window.document.activeElement;
    wiring.onGo(target);
    if (focused instanceof HTMLElement && pop?.contains(focused)) focused.focus({ preventScroll: true });
    return;
  }
  const hit = hits[index];
  if (!hit) return;
  stepping = { query: lastQuery, hits, at: index };
  const stays = docked();
  if (stays) {
    active = index;
    paintHits();
  } else closeFind();
  // A hit picked answers an earlier "Find something first".
  wiring.say?.("");
  wiring.onGo(hit);
  if (stays) keysIn?.focus({ preventScroll: true });
}

/** The panel's arrows, Enter and Shift+F4: to the hit the list stands on, then on to the next one, or the one before. */
function walkHits(by: 1 | -1): void {
  const count = replaceOpen ? replaceHits.length : hits.length;
  if (count === 0) return;
  // The list may have been read again since: the hit he went to is known by what it is.
  const was = stepping?.query === lastQuery ? stepping.hits[stepping.at] : undefined;
  const there = replaceOpen || (was !== undefined && sameHit(was, hits[active]!));
  go(there ? (active + (by > 0 ? 1 : count - 1)) % count : active);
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
  if ((a.kind === "plan" && b.kind === "plan") || (a.kind === "page" && b.kind === "page")) return a.sheetId === b.sheetId && a.box.x0 === b.box.x0 && a.box.y0 === b.box.y0;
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
  if (findOpen() && docked() && lastQuery.trim()) {
    walkHits(by);
    return;
  }
  if (findOpen() && !docked()) {
    const count = replaceOpen ? replaceHits.length : hits.length;
    if (count > 0) active = (active + (by > 0 ? 1 : count - 1)) % count;
    paintHits();
    return;
  }
  if (!stepping || !stepping.query.trim()) {
    wiring.say?.(`Find something first: press ${keyText("find")}, type, and pick a hit.`, "error");
    return;
  }
  const was = stepping.hits[stepping.at];
  const now = hitsIn(job, stepping.query);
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
  wiring.say?.(`${at + 1} of ${now.length}${now.length >= (isPhoneWindow() ? PHONE_LIMIT : PANEL_LIMIT) ? " or more" : ""}: ${hitLabel(now[at]!)}`);
}

/** Replace in the hits named by id, or in every one; true when the job changed. */
function applyReplace(ids?: readonly string[]): boolean {
  const document = wiring?.document();
  if (!document || !wiring?.send) return false;
  const query = replaceQuery();
  const doing = hitsToReplace(findReplaceHits(document, query), ids);
  if (doing.length === 0) {
    said = { text: "Nothing here you can change." };
    paintReplace();
    return false;
  }
  const message = replacedMessage(replaceCount(doing), doing.length, keyText("undo"));
  const why = wiring.send({ type: "replaceText", ...query, ...(ids ? { hitIds: ids } : {}) }, message.split(".")[0]!);
  if (wiring.document() === document) {
    said = { text: typeof why === "string" && why ? why : "Nothing changed. Plot can't edit the job in this tab.", error: true };
    paintReplace();
    return false;
  }
  said = { text: message };
  undoArmed = true;
  return true;
}

function replaceOne(): void {
  const hit = replaceHits[active];
  if (hit?.locked) {
    said = { text: "That one is on a locked Layer. Unlock the Layer to change it." };
    paintReplace();
  }
  if (!hit || hit.locked) return;
  const before = replaceHits;
  const index = active;
  if (!applyReplace([hit.id])) return;
  search();
  active = nextAfterReplace(before, replaceHits, index);
  paintHits();
  if (replaceHits[active]) go(active);
}

function replaceAll(): void {
  if (!applyReplace()) return;
  search();
}

/** Open or shut the Replace half; opening puts the caret in "Replace with". */
function setReplaceOpen(open: boolean): void {
  replaceOpen = open;
  said = null;
  if (!pop) return;
  // From 1000 px wide the box moves to the plan's top right with Replace open (workflow-find.css);
  // it leapt there in one frame, and back. It glides from where it stood now (KAL-864).
  const was = pop.getBoundingClientRect();
  pop.toggleAttribute("data-replace", open);
  pop.querySelector<HTMLElement>("[data-find-replace-fold]")!.classList.toggle("is-shut", !open);
  const more = pop.querySelector<HTMLElement>("[data-find-more]");
  more?.setAttribute("aria-expanded", String(open));
  if (more) more.dataset.tip = open ? "Hide Replace" : "Replace";
  if (!docked()) glideFrom(pop, was);
  search();
  const field = pop.querySelector<HTMLInputElement>(open ? "[data-find-with]" : "[data-find-input]");
  field?.focus();
  field?.select();
}

export function closeFind(): void {
  // The keys go back to the desk: with Find gone they sat on the page body, and Tab started at the left rail, not at the first Device.
  const held = pop !== null && document.activeElement instanceof Node && pop.contains(document.activeElement);
  if (docked()) {
    setChromeState({ leftPanel: null, leftPanelChosen: true });
    applyChromeState();
  } else {
    pop?.remove();
    pop = null;
  }
  if (held) focusDeskForKeys(document.querySelector<HTMLElement>("[data-desk]"));
}

export function findOpen(): boolean {
  return pop !== null && pop.isConnected && (!docked() || chromeState().leftPanel === "search");
}

/** Move the row the arrow keys stand on. */
function step(down: boolean): void {
  const count = replaceOpen ? replaceHits.length : hits.length;
  if (count > 0) active = (active + (down ? 1 : count - 1)) % count;
  paintHits();
}

/** `replace` opens the Replace half too (Ctrl+H, REPLACE); a plain open is Find alone. */
export function openFind(replace = false): void {
  if (!wiring?.document()) return;
  if (!isPhoneWindow() && chromeState().leftPanel !== "search") {
    openLeftPanel("search");
    applyChromeState();
  }
  if (findOpen()) {
    if (replace && !replaceOpen) setReplaceOpen(true);
    const field = pop?.querySelector<HTMLInputElement>(replace ? "[data-find-with]" : "[data-find-input]");
    field?.focus({ preventScroll: true });
    field?.select();
    return;
  }
  document.body.append(buildFind(replace, false));
  const first = pop!.querySelector<HTMLInputElement>(replace ? "[data-find-with]" : "[data-find-input]")!;
  first.focus();
  first.select();
}

/** The panel and the box are one thing: the field, its Replace half and the list. */
function buildFind(replace: boolean, inPanel: boolean): HTMLElement {
  replaceOpen = replace;
  said = null;
  undoArmed = false;
  const host = document.createElement("div");
  host.innerHTML = `
    <div class="find-pop${inPanel ? " is-docked" : ""}" ${inPanel ? `role="search" aria-label="Search text"` : `role="dialog" aria-label="Find"`} data-find ${replace ? "data-replace" : ""}>
      <div class="find-field">
        <button type="button" class="p-btn is-icon find-more" data-find-more aria-expanded="${replace}" aria-label="Replace" data-tip="${replace ? "Hide Replace" : "Replace"}" data-tip-key="${keyText("grid-replace")}" data-tip-side="bottom">${MORE_SVG}</button>
        ${SEARCH_SVG}
        <input type="search" class="find-input" data-find-input placeholder="Find a tag, room, keynote or plan words" aria-label="Find" role="combobox" aria-expanded="true" aria-controls="find-list" autocomplete="off" spellcheck="false" enterkeyhint="go" value="${escapeHtml(lastQuery)}" />
        ${inPanel
          ? `<button type="button" class="p-btn is-icon" data-find-clear hidden ${tipAttrs("Clear search")}>${CLOSE_SVG}</button>`
          : `<button type="button" class="p-btn is-icon" data-find-close aria-label="Close Find" title="Close (Esc)">${CLOSE_SVG}</button>`}
      </div>
      ${replaceSectionHtml({ with: lastWith, matchCase, wholeWord }, replace)}
      ${inPanel ? STATUS_HTML : ""}
      <ul class="find-list" id="find-list" role="listbox" data-find-list></ul>
      <p class="find-note" data-find-plan hidden></p>
      <p class="find-note find-said" data-find-said role="status" hidden></p>
    </div>`;
  pop = host.firstElementChild as HTMLElement;
  const input = pop.querySelector<HTMLInputElement>("[data-find-input]")!;
  const withInput = pop.querySelector<HTMLInputElement>("[data-find-with]")!;
  const typed = (): void => {
    said = null;
    undoArmed = false;
    lastWith = withInput.value;
    search();
  };
  input.addEventListener("input", typed);
  withInput.addEventListener("input", typed);
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      step(event.key === "ArrowDown");
    } else if (replaceOpen && matchesShortcut(event, "replace-all")) {
      event.preventDefault();
      replaceAll();
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (inPanel) walkHits(event.shiftKey ? -1 : 1);
      else go(active);
    }
  });
  withInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      step(event.key === "ArrowDown");
    } else if (matchesShortcut(event, "replace-all")) {
      event.preventDefault();
      replaceAll();
    } else if (event.key === "Enter" && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      replaceOne();
    }
  });
  pop.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeFind();
      return;
    }
    // Right after a replace, Ctrl+Z here takes the replace back, not the last letters typed;
    // on a button it is the job's undo, and the list follows it.
    const undo = isUndoKeyEvent(event);
    const inField = event.target instanceof HTMLInputElement;
    if ((undoArmed || !inField) && wiring?.history && (undo || isRedoKeyEvent(event))) {
      event.preventDefault();
      event.stopPropagation();
      void Promise.resolve(wiring.history(undo ? "undo" : "redo")).then(() => {
        said = { text: undo ? `Undone. ${keyText("redo")} puts it back.` : "Replaced again." };
        refreshIfStale();
        paintReplace();
      });
    }
  });
  pop.addEventListener("focusin", refreshIfStale);
  pop.addEventListener("pointerenter", refreshIfStale);
  pop.querySelector("[data-find-close]")?.addEventListener("click", closeFind);
  pop.querySelector("[data-find-prev]")?.addEventListener("click", () => walkHits(-1));
  pop.querySelector("[data-find-next]")?.addEventListener("click", () => walkHits(1));
  pop.querySelector("[data-find-clear]")?.addEventListener("click", () => {
    input.value = "";
    typed();
    input.focus();
  });
  if (inPanel) {
    // A repaint takes the panel off the page and drops the keys: seatFind gives them back to this one.
    pop.addEventListener("focusin", (event) => (keysIn = event.target instanceof HTMLElement ? event.target : null));
    pop.addEventListener("focusout", () => queueMicrotask(() => {
      if (pop?.isConnected && !pop.contains(document.activeElement)) keysIn = null;
    }));
  }
  pop.querySelector("[data-find-more]")?.addEventListener("click", () => setReplaceOpen(!replaceOpen));
  pop.querySelector("[data-replace-one]")?.addEventListener("click", replaceOne);
  pop.querySelector("[data-replace-all]")?.addEventListener("click", replaceAll);
  for (const [selector, flip] of [["[data-find-case]", () => (matchCase = !matchCase)], ["[data-find-whole]", () => (wholeWord = !wholeWord)]] as const) {
    const toggle = pop.querySelector<HTMLButtonElement>(selector);
    toggle?.addEventListener("click", () => {
      toggle.setAttribute("aria-pressed", String(flip()));
      said = null;
      undoArmed = false;
      search();
    });
  }
  const list = pop.querySelector<HTMLElement>("[data-find-list]")!;
  // A press on a row keeps the caret in its field, so Enter still replaces.
  list.addEventListener("mousedown", (event) => {
    if (replaceOpen) event.preventDefault();
  });
  list.addEventListener("click", (event) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-find-hit]") : null;
    if (item) go(Number(item.dataset.findHit));
  });
  search();
  const job = wiring?.document();
  if (job && wiring?.rooms) readLater(job, wiring.rooms(job), (found) => (rooms = found));
  if (job && wiring?.planWords) readLater(job, wiring.planWords(job), (found) => (planWords = found));
  if (job && wiring?.pageWords) readLater(job, wiring.pageWords(job), (found) => (pageWords = found));
  return pop;
}

function takeKeys(): void {
  if (!fromRail) return;
  fromRail = false;
  const input = pop?.querySelector<HTMLInputElement>("[data-find-input]");
  input?.focus({ preventScroll: true });
  input?.select();
}

/** After each paint, and as the panel opens or shuts: the Search text panel's node goes in its seat. */
function seatFind(): void {
  const seat = document.querySelector<HTMLElement>("[data-find-seat]");
  if (chromeState().leftPanel !== "search" || isPhoneWindow() || !seat || !wiring?.document()) {
    // It stays while the panel slides shut, then goes.
    if (docked() && !leaving) {
      if (pop!.parentElement !== seat) seat?.append(pop!);
      const drop = (): void => {
        // A busy page slides for longer than the slide's own time: emptied then, the panel stood there with a
        // title and nothing under it (owner 2026-12-27). The slide keeps `display` on the panel until it ends.
        if (seat?.closest<HTMLElement>("[data-left-panel-host]")?.style.display) {
          leaving = window.setTimeout(drop, 60);
          return;
        }
        leaving = 0;
        pop?.remove();
        pop = null;
        keysIn = null;
      };
      leaving = window.setTimeout(drop, 250);
    }
    return;
  }
  window.clearTimeout(leaving);
  leaving = 0;
  const job = wiring.job?.() ?? null;
  if (pop && (!docked() || job !== builtFor)) {
    pop.remove();
    pop = null;
    keysIn = null;
  }
  if (!pop) {
    if (job !== builtFor) {
      rooms = new Map();
      planWords = new Map();
      pageWords = new Map();
      stepping = null;
    }
    builtFor = job;
    seat.append(buildFind(false, true));
    takeKeys();
    return;
  }
  if (pop.parentElement !== seat) {
    const top = pop.querySelector<HTMLElement>("[data-find-list]")?.scrollTop ?? 0;
    seat.append(pop);
    pop.querySelector<HTMLElement>("[data-find-list]")!.scrollTop = top;
    if (keysIn && (document.activeElement === null || document.activeElement === document.body)) keysIn.focus({ preventScroll: true });
  }
  takeKeys();
  // The job changed on the plan (a pick alone does not count): the list follows once he pauses.
  const now = wiring.document();
  if (now?.devices !== seenDoc?.devices || now?.sections !== seenDoc?.sections) {
    window.clearTimeout(catchUp);
    catchUp = window.setTimeout(refreshIfStale, 300);
  }
}

/** Read the plan's rooms and words once Find is open; search again when they arrive. */
function readLater<T>(document: PlotDocument, reading: Promise<T>, keep: (found: T) => void): void {
  const opened = pop;
  void reading.then((found) => {
    keep(found);
    if (pop !== opened || !findOpen() || wiring?.document() !== document) return;
    const was = active;
    search();
    active = Math.min(was, Math.max(0, (replaceOpen ? replaceHits.length : hits.length) - 1));
    paintHits();
  }).catch(() => undefined);
}

/** Once per page: Ctrl+F, the rail's Search text and every `[data-open-find]` button open Find. */
export function installFind(input: Wiring): void {
  const first = wiring === null;
  wiring = input;
  if (!first) return;
  onLeftPanel(seatFind);
  document.addEventListener("keydown", (event) => {
    // A window open over the page keeps the keys: Find would open behind it.
    if (modalShown()) return;
    // Ctrl+H is Excel's Find and Replace: a schedule cell takes it first (schedule-grid.ts), the desk gets this one.
    const replace = matchesShortcut(event, "grid-replace");
    if ((replace || matchesShortcut(event, "find")) && wiring?.document()) {
      event.preventDefault();
      event.stopPropagation();
      openFind(replace);
    }
  }, true);
  // Bubbling, after a schedule's own find again: Shift+F4 in a schedule finds the next cell there.
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || !wiring?.document() || modalShown()) return;
    const next = matchesShortcut(event, "find-next");
    if (!next && !matchesShortcut(event, "find-prev")) return;
    // Typing, or in a schedule, the keys are not the plan's: a schedule's find again is its own.
    const inField = event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable='true'], [data-schedule]") && !event.target.closest("[data-find]");
    if (inField || document.querySelector("[data-schedule]")?.contains(document.activeElement)) return;
    event.preventDefault();
    stepFind(next ? 1 : -1);
  });
  registerCommand({
    id: "find-replace",
    label: "Find and replace",
    icon: "search",
    alias: "REPLACE",
    words: "replace find change rename words text callout keynote dimension description",
    // After the click that ran it, which would close a box opened under it.
    run: () => window.setTimeout(() => openFind(true), 0),
    enabled: () => Boolean(wiring?.document()),
  });
  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-open-find]") : null;
    if (button) {
      event.preventDefault();
      openFind();
      return;
    }
    if (docked()) return;
    // A press that began in the box and let go outside it is a cancelled click, not a click away.
    if (pop && event.target instanceof Node && !pop.contains(event.target) && !pressedInPop) closeFind();
  });
  // The rail's glass gives you the field in the same press. A frame later, the first letters you typed were
  // taken again by the field's own select on a slow machine.
  document.addEventListener("click", (event) => {
    fromRail = event.target instanceof Element && event.target.closest('[data-left-panel="search"]') !== null;
  }, true);
  document.addEventListener("pointerdown", (event) => {
    pressedInPop = Boolean(pop && event.target instanceof Node && pop.contains(event.target));
  }, true);
}
