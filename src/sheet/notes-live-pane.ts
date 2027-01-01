import type { PlotAction, PlotDocument } from "../document/model.ts";
import { choiceName, findTypedNumbers, liveAskWords, liveEdits, liveMadeWords, makeLivePlan, type LiveEdit, type LiveFind } from "../document/note-refs-live.ts";
import type { RefChoice } from "../document/note-ref-choices.ts";
import { allSheets } from "../document/sheet.ts";
import { currentDocument, repaintApp, showStatus } from "../shell/contracts.ts";
import { panelAction } from "../shell/selection-panel.ts";

/**
 * "Make page numbers live" in the Notes pane (slice 15 leftover). When an old
 * job opens, Plot makes the sure ones live once and lists them here with Undo;
 * the unsure ones wait here for him to pick a page. The button does the same
 * any time.
 */

type Made = { readonly find: LiveFind; readonly choice: RefChoice; readonly before: string; readonly after: string };

type Report = {
  readonly from: "open" | "button";
  made: Made[];
  ask: LiveFind[];
  undone: boolean;
};

let report: Report | null = null;

const esc = (value: string): string => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

const noteTextOf = (doc: PlotDocument, sheetId: string, noteId: string): string | undefined =>
  allSheets(doc).find((sheet) => sheet.id === sheetId)?.notes?.notes.find((note) => note.id === noteId)?.text;

/** Each sure find with its note's words before and after. */
function madeOf(doc: PlotDocument, finds: readonly LiveFind[], edits: readonly LiveEdit[]): Made[] {
  return finds.flatMap((find) => {
    const edit = edits.find((item) => item.sheetId === find.sheetId && item.noteId === find.noteId);
    const before = noteTextOf(doc, find.sheetId, find.noteId);
    return edit && before !== undefined && find.certain ? [{ find, choice: find.certain, before, after: edit.text }] : [];
  });
}

function madeHtml(made: readonly Made[], undone: boolean): string {
  if (made.length === 0) return "";
  const notes = new Set(made.map((item) => `${item.find.sheetId}/${item.find.noteId}`)).size;
  const head = undone
    ? `<p class="nl-live-say">You put back ${plural(made.length, "typed page number", "typed page numbers")}.</p>`
    : `<p class="nl-live-say">Plot made ${plural(made.length, "page number", "page numbers")} in ${plural(notes, "keynote", "keynotes")} live, so they follow a renumber:</p>`;
  const list = `<ul class="nl-live-list">${made.map((item) => `<li>${esc(liveMadeWords(item.find, item.choice))}</li>`).join("")}</ul>`;
  const undo = undone ? "" : `<button type="button" class="p-btn" data-nl-live-undo>Undo</button>`;
  return `${head}${list}${undo}`;
}

function askHtml(ask: readonly LiveFind[]): string {
  if (ask.length === 0) return "";
  const rows = ask
    .map((find, at) => {
      const options = find.choices.map((item) => `<option value="${esc(item.token)}">${esc(item.label)} (${esc(item.prints)})</option>`).join("");
      return `<div class="nl-live-ask" data-nl-live-ask="${at}">
        <p class="nl-live-say">${esc(liveAskWords(find))}</p>
        <div class="nl-lib-row"><span class="pp-select nl-lib-pick"><select data-nl-live-choice aria-label="The page keynote ${find.number} means">${options}</select><svg class="pp-caret" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3"/></svg></span></div>
        <div class="nl-lib-row"><button type="button" class="p-btn" data-nl-live-pick>Make live</button><button type="button" class="p-btn" data-nl-live-leave>Leave it</button></div>
      </div>`;
    })
    .join("");
  return `<p class="nl-live-say">${ask.length === 1 ? "One typed page number could mean more than one page." : `${ask.length} typed page numbers could mean more than one page.`} Pick the page, or leave the number as typed.</p>${rows}`;
}

/** The block in the Notes pane: the button, and what the last run did. */
export function notesLiveHtml(): string {
  const body = report
    ? report.made.length === 0 && report.ask.length === 0
      ? `<p class="nl-hint" role="status">Plot found no typed page numbers it can make live.</p>`
      : `${madeHtml(report.made, report.undone)}${askHtml(report.ask)}`
    : `<p class="nl-hint">Turns a typed page number like "See C01" into a live one that follows a renumber, when Plot is sure which page it means.</p>`;
  return `
    <div class="nl-live" data-notes-live>
      <p class="nl-lib-head">Page numbers in keynotes</p>
      <p class="nl-hint">Type { in a keynote, or press Insert page, to pick a page. The keynote prints that page's number, even after the Pages renumber.</p>
      <div class="nl-lib-row"><button type="button" class="p-btn" data-nl-live-run>Make page numbers live</button></div>
      <div role="status">${body}</div>
    </div>`;
}

const send = (action: PlotAction, done: string): void => {
  panelAction.peek()?.(action, done);
};

/** Find, make the sure ones live in one step, and keep the rest to ask. */
function runMakeLive(doc: PlotDocument, from: Report["from"]): Report {
  const plan = makeLivePlan(doc);
  const made = madeOf(doc, plan.made, plan.edits);
  report = { from, made, ask: plan.ask, undone: false };
  return report;
}

function onRun(): void {
  const doc = currentDocument.peek()?.();
  if (!doc) return;
  const next = runMakeLive(doc, "button");
  if (next.made.length > 0) send({ type: "makeNotesLive", edits: makeLivePlan(doc).edits }, `Made ${plural(next.made.length, "page number", "page numbers")} live`);
  else repaintApp.peek()?.();
}

function onUndo(): void {
  const doc = currentDocument.peek()?.();
  if (!doc || !report) return;
  // Only notes still as Plot left them go back; one he typed in since keeps his words.
  const byNote = new Map<string, LiveEdit>();
  for (const item of report.made) {
    if (noteTextOf(doc, item.find.sheetId, item.find.noteId) === item.after) byNote.set(`${item.find.sheetId}/${item.find.noteId}`, { sheetId: item.find.sheetId, noteId: item.find.noteId, text: item.before });
  }
  report.undone = true;
  if (byNote.size === 0) return showStatus.peek()?.("Those keynotes changed since. Use Ctrl+Z or type the numbers back.", "error");
  send({ type: "makeNotesLive", edits: [...byNote.values()], undo: true }, `Put back ${plural(report.made.length, "typed page number", "typed page numbers")}`);
}

function onPick(at: number, token: string): void {
  const doc = currentDocument.peek()?.();
  const find = report?.ask[at];
  if (!doc || !report || !find) return;
  // The note may have changed since: find the same number in it again.
  const now = findTypedNumbers(doc).find((item) => item.sheetId === find.sheetId && item.noteId === find.noteId && item.typed === find.typed && !item.certain);
  const choice = find.choices.find((item) => item.token === token);
  if (!now || !choice) {
    report.ask.splice(at, 1);
    return showStatus.peek()?.("That keynote changed since. Press Make page numbers live again.", "error");
  }
  const before = noteTextOf(doc, find.sheetId, find.noteId) ?? "";
  const edits = liveEdits(doc, [{ find: now, token }]);
  report.ask.splice(at, 1);
  report.made.push({ find: now, choice, before, after: edits[0]?.text ?? before });
  report.undone = false;
  send({ type: "makeNotesLive", edits }, `${find.typed} now follows ${choiceName(choice)}`);
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target?.closest("[data-notes-live]")) return;
  if (target.closest("[data-nl-live-run]")) return onRun();
  if (target.closest("[data-nl-live-undo]")) return onUndo();
  const row = target.closest<HTMLElement>("[data-nl-live-ask]");
  if (!row || !report) return;
  const at = Number(row.dataset.nlLiveAsk);
  if (target.closest("[data-nl-live-pick]")) return onPick(at, row.querySelector<HTMLSelectElement>("[data-nl-live-choice]")?.value ?? "");
  if (target.closest("[data-nl-live-leave]")) {
    const find = report.ask.splice(at, 1)[0];
    showStatus.peek()?.(find ? `Keynote ${find.number} keeps ${find.typed} as typed.` : "", "ok");
  }
}

/**
 * Once per job, when it opens on the desk: the sure ones go live in one undo
 * step and the pane lists them; the unsure ones wait there.
 */
export function makeLiveOnOpen(doc: PlotDocument, input: { save: () => void; say: (message: string) => void }): void {
  report = null;
  const next = runMakeLive(doc, "open");
  if (next.made.length > 0) {
    send({ type: "makeNotesLive", edits: makeLivePlan(doc).edits }, `Made ${plural(next.made.length, "typed page number", "typed page numbers")} in your keynotes live, so they follow a renumber. The Keynotes pane lists them, with Undo.`);
    return;
  }
  input.save();
  if (next.ask.length > 0) input.say(`${plural(next.ask.length, "typed page number", "typed page numbers")} in your keynotes could mean more than one page. The Keynotes pane asks which.`);
  else report = null;
}

let installed = false;

/** Once, from main.ts. */
export function installNotesLivePane(): void {
  if (installed || typeof document === "undefined") return;
  installed = true;
  document.addEventListener("click", onClick);
}

/** A job closed or another opened: last job's list goes. */
export function clearNotesLiveReport(): void {
  report = null;
}
