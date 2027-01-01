import type { PlotDocument } from "../document/model.ts";
import type { PartKind } from "../document/typical-gen/types.ts";
import { generatedColumn } from "../document/typical-drawing.ts";
import { generatedColumnSvg } from "../document/typical-drawing-svg.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { fileKind, officeWords } from "../document/file-words.ts";
import {
  rankTypicals,
  readProducts,
  typicalsNamedIn,
  wantFromText,
  withNearModels,
  type KnownProduct,
  type NamedTypical,
  type NearProduct,
  type RankedTypical,
  type WantedTypical,
} from "../document/typical-match.ts";
import { typicalCode, TYPICAL_KIND_INFO, TYPICAL_KINDS, type Typical, type TypicalKind } from "../document/typicals.ts";
import { icon } from "../shell/icons.ts";
import { beginTypical, canEdit, currentLibrary, say, send, settleTypical, showTypical, typicalsDocument } from "./typicals-bind.ts";
import { typicalsPaneState } from "./typicals-pane.ts";
import { readTypicalPicture } from "./typical-picture.ts";
import { failureWords } from "../vendor/survey-feel/failureWords.js";

/**
 * The New Typical window. He says what the device has, three ways at once:
 * picks (Securitron's Door Control Wizard asks the same questions: reader,
 * lock, exit, door), words he types ("Verkada reader, strike, no REX"), or a
 * file he drops (a cut sheet, an old detail PDF, a Visio page, a Word spec).
 * Plot reads the makers, models and device words, ranks the EDC library by
 * what each Typical's wiring really draws (typical-match.ts), and shows the
 * best one drawn, as it will print. Add copies it into the job, one undo
 * step, and opens it. A picture never becomes the drawing by itself
 * (typicals-decisions.md 3); a file with no words Plot can read can still be
 * kept as a stand-in picture on a blank Typical, the old way, by choice.
 */

type Pick = { readonly kind: PartKind; readonly label: string };

/** The questions per kind, in the order an estimator answers them. */
const PICKS: Partial<Record<TypicalKind, readonly { readonly group: string; readonly picks: readonly Pick[] }[]>> = {
  door: [
    { group: "Entry", picks: [{ kind: "cardReader", label: "Card reader" }, { kind: "intercom", label: "Intercom" }] },
    { group: "Lock", picks: [{ kind: "strike", label: "Electric strike" }, { kind: "lock", label: "Mortise lock" }, { kind: "maglock", label: "Maglock" }, { kind: "exitDevice", label: "Exit device" }] },
    { group: "Exit", picks: [{ kind: "rex", label: "REX motion" }, { kind: "pushButton", label: "Push button" }] },
    { group: "Other", picks: [{ kind: "doorContact", label: "Door contact" }, { kind: "doorOperator", label: "Operator" }] },
  ],
  av: [{ group: "Parts", picks: [{ kind: "speaker", label: "Speaker" }, { kind: "horn", label: "Horn" }, { kind: "strobe", label: "Strobe" }, { kind: "callSwitch", label: "Call switch" }, { kind: "amplifier", label: "Amplifier" }] }],
};

/** Form and mount words per kind: they tell two cameras or two speakers apart. */
const WORD_PICKS: Partial<Record<TypicalKind, readonly string[]>> = {
  camera: ["dome", "mini", "bullet", "fisheye", "ptz", "multisensor", "dual", "outdoor", "interior", "ceiling", "wall", "pendant", "pole", "corner", "arm", "solar"],
  av: ["ceiling", "wall", "ip", "outdoor"],
  door: ["wireless", "elevator", "pedestal"],
  network: ["ceiling", "wall", "rack", "outdoor"],
};

const DOORS: readonly { readonly value: NonNullable<WantedTypical["door"]>; readonly label: string }[] = [
  { value: "single", label: "Single" },
  { value: "double", label: "Pair" },
  { value: "rollup", label: "Roll-up" },
  { value: "gate", label: "Gate" },
];

type State = {
  kind: TypicalKind | null;
  parts: Set<PartKind>;
  words: Set<string>;
  door: WantedTypical["door"];
  text: string;
  file: { name: string; words: string; picture: File | null } | null;
  /** The result row he picked (library id); null follows the best one. */
  chosen: string | null;
  ranked: RankedTypical[];
  near: readonly NearProduct[];
  products: readonly KnownProduct[];
  /** Every library Typical the dropped file names (a Visio page of a job): "Add all" copies them in one step. */
  named: readonly NamedTypical[];
};

const state: State = { kind: null, parts: new Set(), words: new Set(), door: undefined, text: "", file: null, chosen: null, ranked: [], near: [], products: [], named: [] };

function esc(value: string): string {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function root(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-tn-dialog]");
}

/** The library Typical of a job Typical's copy, by library id. */
function inJob(doc: PlotDocument | null, typical: Typical): Typical | undefined {
  const id = libraryIdOf(typical);
  return doc?.typicals.find((item) => item.library?.id === id);
}

/** What he asked, from all three ways at once. */
export function wantOf(input: Pick_<State, "kind" | "parts" | "words" | "door" | "text" | "file">, library: readonly Typical[]): WantedTypical {
  const text = [input.text, input.file?.words ?? "", input.file ? input.file.name.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ") : ""].join(" \n ");
  const fromText = wantFromText(text, library, input.kind ?? undefined);
  return {
    ...fromText,
    partKinds: [...new Set([...(fromText.partKinds ?? []), ...input.parts])],
    words: [...new Set([...(fromText.words ?? []), ...input.words])],
    ...(input.door ? { door: input.door } : {}),
  };
}

type Pick_<T, K extends keyof T> = { [P in K]: T[P] };

function asked(want: WantedTypical): boolean {
  return Boolean(want.partKinds?.length || want.products?.length || want.near?.length || want.words?.length || want.door || state.kind);
}

function rerank(): void {
  const library = currentLibrary().typicals;
  const want = wantOf(state, library);
  state.near = want.near ?? [];
  state.products = want.products ?? [];
  state.ranked = asked(want) ? rankTypicals(library, want).filter((row) => row.score > 0).slice(0, 8) : [];
  if (state.chosen && !state.ranked.some((row) => libraryIdOf(row.typical) === state.chosen)) state.chosen = null;
}

function chosenRow(): RankedTypical | undefined {
  return state.ranked.find((row) => libraryIdOf(row.typical) === state.chosen) ?? state.ranked[0];
}

function chip(attrs: string, label: string, on: boolean): string {
  return `<button type="button" class="tn-chip" ${attrs} aria-pressed="${on}">${esc(label)}</button>`;
}

function picksHtml(): string {
  const kinds = TYPICAL_KINDS.map((kind) => chip(`data-tn-kind="${kind}"`, TYPICAL_KIND_INFO[kind].label, state.kind === kind)).join("");
  const groups = state.kind ? PICKS[state.kind] ?? [] : [];
  const parts = groups.map((group) => `<div class="tn-row"><span class="tn-label">${esc(group.group)}</span><div class="tn-chips">${group.picks.map((item) => chip(`data-tn-part="${item.kind}"`, item.label, state.parts.has(item.kind))).join("")}</div></div>`).join("");
  const door = state.kind === "door" ? `<div class="tn-row"><span class="tn-label">Door</span><div class="tn-chips">${DOORS.map((item) => chip(`data-tn-door="${item.value}"`, item.label, state.door === item.value)).join("")}</div></div>` : "";
  const words = state.kind ? WORD_PICKS[state.kind] ?? [] : [];
  const form = words.length ? `<div class="tn-row"><span class="tn-label">${state.kind === "camera" ? "Form" : "Mount"}</span><div class="tn-chips">${words.map((word) => chip(`data-tn-word="${word}"`, word === "ptz" ? "PTZ" : word === "ip" ? "IP" : word[0]!.toUpperCase() + word.slice(1), state.words.has(word))).join("")}</div></div>` : "";
  return `<div class="tn-row"><span class="tn-label">Kind</span><div class="tn-chips">${kinds}</div></div>${parts}${door}${form}`;
}

function fileLine(): string {
  if (!state.file) return "";
  const found = [...state.products.map((p) => `${p.maker} ${p.model}`), ...state.near.map((n) => `${n.said} (nearest in the library: ${n.near.model})`)];
  const what = found.length ? `Found ${found.join(", ")}.` : state.file.words ? "No model the library knows. Plot used the device words in it." : "Plot found no words in it.";
  const picture = state.file.picture ? `<button type="button" class="tn-link" data-tn-picture>Keep it as a picture on a blank Typical instead</button>` : "";
  return `<p class="tn-file" data-tn-file-line>${icon("image", 12)}<span><b>${esc(state.file.name)}</b> ${esc(what)} ${picture}</span><button type="button" class="p-btn is-icon is-small" data-tn-file-clear aria-label="Forget the file">${icon("x", 12)}</button></p>${allLine()}`;
}

/** The Typicals the file names, not yet in this job. */
function namedToAdd(doc: PlotDocument | null): NamedTypical[] {
  return state.named.filter((row) => !inJob(doc, row.typical) || row.near.length);
}

/** A file that names two or more Typicals (a job's Visio page): each named, and one button for all of them. */
function allLine(): string {
  if (state.named.length < 2) return "";
  const doc = typicalsDocument();
  const fresh = namedToAdd(doc);
  const codes = state.named
    .map((row) => {
      const have = inJob(doc, row.typical);
      const tip = `${row.typical.subtitle || TYPICAL_KIND_INFO[row.typical.kind].label}: ${row.models.join(", ")}${have && !row.near.length ? `, in this job as ${typicalCode(have)}` : ""}`;
      return `<span class="tn-all-code num${have && !row.near.length ? " is-have" : ""}" data-tip="${esc(tip)}" tabindex="0">${esc(typicalCode(row.typical))}</span>`;
    })
    .join("");
  const label = fresh.length === state.named.length ? `Add all ${fresh.length}` : fresh.length ? `Add the ${fresh.length} new` : "All in this job";
  return `<div class="tn-all" data-tn-all-line><span>It names ${state.named.length} Typicals</span><span class="tn-all-codes">${codes}</span><button type="button" class="secondary is-small" data-tn-all ${fresh.length ? "" : "disabled"}>${esc(label)}</button></div>`;
}

function resultsHtml(doc: PlotDocument | null): string {
  if (!state.ranked.length) {
    return `<p class="tn-empty">${state.text || state.file || state.kind ? "No library Typical fits yet. Pick a kind or fewer parts." : "Pick what the device has, type it, or drop a file. The closest Typicals show here."}</p>`;
  }
  const pick = chosenRow();
  return state.ranked
    .map((row) => {
      const id = libraryIdOf(row.typical);
      const have = inJob(doc, row.typical);
      const facts = [row.has.length ? `Has ${row.has.join(", ")}` : "", row.lacks.length ? `No ${row.lacks.join(", ")}` : "", have ? `In this job as ${typicalCode(have)}` : ""].filter(Boolean).join(" · ");
      return `<button type="button" class="tn-result" role="option" data-tn-result="${esc(id)}" aria-selected="${row === pick}">
          <span class="tn-code num">${esc(typicalCode(row.typical))}</span>
          <span class="tn-name">${esc(row.typical.subtitle || TYPICAL_KIND_INFO[row.typical.kind].label)}<span class="tn-facts">${esc(facts)}</span></span>
        </button>`;
    })
    .join("");
}

function previewHtml(): string {
  const row = chosenRow();
  if (!row) return `<div class="tn-preview is-empty"><span>The pick draws here, as it prints.</span></div>`;
  const shown = withNearModels(row.typical, state.near);
  const result = generatedColumn(shown);
  if (!result?.ok) {
    const why = result ? result.reason : "It has no generated drawing yet; it prints as a picture or Typical to be issued.";
    return `<div class="tn-preview is-empty"><span>${esc(why)}</span></div>`;
  }
  const { box } = result.column;
  const pad = 0.08;
  const svg = `<svg viewBox="${-pad} ${-pad} ${box.w + pad * 2} ${box.h + pad * 2}" role="img" aria-label="${esc(`${typicalCode(row.typical)} as it prints`)}" preserveAspectRatio="xMidYMid meet">${generatedColumnSvg({ x: 0, y: 0, scale: 1, column: result.column, typicalId: row.typical.id })}</svg>`;
  return `<div class="tn-preview" data-tn-preview="${esc(libraryIdOf(row.typical))}">${svg}</div>`;
}

function addLabel(doc: PlotDocument | null): string {
  const row = chosenRow();
  if (!row) return "Add";
  const have = inJob(doc, row.typical);
  return have && !state.near.length ? `Open ${typicalCode(have)}` : `Add ${typicalCode(row.typical)}`;
}

export function newTypicalDialogHtml(): string {
  const doc = typicalsDocument();
  return `
    <div class="dialog-backdrop" data-tn-dialog>
      <form class="dialog tn-dialog" role="dialog" aria-modal="true" aria-labelledby="tn-title" novalidate>
        <div class="dialog-head">
          <h2 id="tn-title">New Typical</h2>
          <button type="button" class="p-btn is-icon dialog-x" data-tn-cancel aria-label="Close">${icon("x", 16)}</button>
        </div>
        <p class="dialog-sub">Pick what the device has, type it, or drop a cut sheet, old detail or Visio file. Plot finds the closest Typical in the library and draws it.</p>
        <div class="tn-top">
          <label class="tn-search">${icon("search", 14)}<span class="sr-only">What the device has</span><input type="text" data-kind="text" data-tn-text placeholder="Verkada reader, strike, no REX" autocomplete="off" spellcheck="false" value="${esc(state.text)}" /></label>
          <label class="p-btn tn-file-btn">${icon("image", 14)}Choose a file<input type="file" data-tn-file accept=".pdf,.vsdx,.vsdm,.docx,.xlsx,.xlsm,.txt,.csv,.png,.jpg,.jpeg" aria-label="Read a cut sheet, old detail, Visio or Word file" /></label>
        </div>
        <div class="tn-drop" data-tn-drop>
          <div class="tn-picks" data-tn-picks>${picksHtml()}</div>
          <div data-tn-file-host>${fileLine()}</div>
        </div>
        <div class="tn-body">
          <div class="tn-results" role="listbox" aria-label="Closest library Typicals" data-tn-results>${resultsHtml(doc)}</div>
          <div data-tn-preview-host>${previewHtml()}</div>
        </div>
        <p class="pp-error" data-tn-error role="alert" hidden></p>
        <div class="dialog-actions">
          <button type="button" class="secondary" data-tn-blank title="A Typical with no drawing yet, to fill in by hand">Blank Typical</button>
          <span class="tn-gap"></span>
          <button type="button" class="secondary" data-tn-cancel>Cancel</button>
          <button type="submit" data-tn-add ${state.ranked.length ? "" : "disabled"}>${esc(addLabel(doc))}</button>
        </div>
      </form>
    </div>`;
}

/** Repaints the parts that change, keeping the search box and its caret. */
function paint(parts: { picks?: boolean; file?: boolean } = {}): void {
  const host = root();
  if (!host) return;
  rerank();
  const doc = typicalsDocument();
  if (parts.picks) host.querySelector("[data-tn-picks]")!.innerHTML = picksHtml();
  if (parts.file || parts.picks) host.querySelector("[data-tn-file-host]")!.innerHTML = fileLine();
  host.querySelector("[data-tn-results]")!.innerHTML = resultsHtml(doc);
  const preview = host.querySelector<HTMLElement>("[data-tn-preview-host]")!;
  const want = chosenRow() ? libraryIdOf(chosenRow()!.typical) : "";
  // The same pick keeps its drawing: rebuilding the SVG on every key made it blink.
  if ((preview.firstElementChild as HTMLElement | null)?.dataset.tnPreview !== want || !want) preview.innerHTML = previewHtml();
  const add = host.querySelector<HTMLButtonElement>("[data-tn-add]")!;
  add.disabled = !state.ranked.length;
  add.textContent = addLabel(doc);
  host.querySelector<HTMLElement>("[data-tn-error]")?.setAttribute("hidden", "");
}

function refuse(why: string): void {
  const error = root()?.querySelector<HTMLElement>("[data-tn-error]");
  if (!error) return;
  error.textContent = why.endsWith(".") ? why : `${why}.`;
  error.hidden = false;
}

function reset(): void {
  state.kind = null;
  state.parts = new Set();
  state.words = new Set();
  state.door = undefined;
  state.text = "";
  state.file = null;
  state.chosen = null;
  state.ranked = [];
  state.near = [];
  state.products = [];
  state.named = [];
}

let opener: HTMLElement | null = null;

export function openNewTypical(kind?: TypicalKind): void {
  if (root() || !canEdit()) return;
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  reset();
  if (kind) state.kind = kind;
  rerank();
  document.body.insertAdjacentHTML("beforeend", newTypicalDialogHtml());
  root()?.querySelector<HTMLInputElement>("[data-tn-text]")?.focus();
}

function close(): void {
  root()?.remove();
  (opener?.isConnected ? opener : document.querySelector<HTMLElement>("[data-ty-add]"))?.focus({ preventScroll: true });
  opener = null;
}

function newId(): string {
  return `typical-${crypto.randomUUID()}`;
}

/** Copies the pick into the job and opens it, or opens the job's copy when it is already here. */
function add(): void {
  const row = chosenRow();
  if (!row) return;
  const doc = typicalsDocument();
  const have = inJob(doc, row.typical);
  if (have && !state.near.length) {
    close();
    showTypical(have.id);
    return;
  }
  const library = currentLibrary();
  const typical = withNearModels(row.typical, state.near);
  const id = newId();
  beginTypical(id);
  const swapped = state.near.length ? ` with ${state.near.map((n) => n.said).join(", ")} in its key` : "";
  const refused = send({ type: "copyLibraryTypical", typical, cableTypes: library.cableTypes, id }, `${typicalCode(row.typical)} copied into this job${swapped}`);
  if (refused) {
    typicalsPaneState.openId = null;
    refuse(refused);
    return;
  }
  close();
  settleTypical();
  requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-ty-editor-title]")?.focus({ preventScroll: true }));
}

/** Every Typical the file names that the job lacks, copied in one undo step; the first one opens. */
function addAll(): void {
  const doc = typicalsDocument();
  const rows = namedToAdd(doc);
  if (!rows.length) return;
  const library = currentLibrary();
  const ids = rows.map(() => newId());
  beginTypical(ids[0]!);
  const codes = rows.map((row) => typicalCode(row.typical)).join(", ");
  const refused = send({ type: "copyLibraryTypicals", typicals: rows.map((row) => withNearModels(row.typical, row.near)), cableTypes: library.cableTypes, ids }, `${codes} copied into this job`);
  if (refused) {
    typicalsPaneState.openId = null;
    refuse(refused);
    return;
  }
  close();
  settleTypical();
}

/** A blank Typical of the kind he picked; with a picture file, that file as its stand-in drawing. */
function addBlank(picture: File | null): void {
  const kind = state.kind ?? chosenRow()?.typical.kind ?? "door";
  const id = newId();
  beginTypical(id);
  const refused = send({ type: "addTypical", kind, id }, "Typical added");
  if (refused) {
    typicalsPaneState.openId = null;
    refuse(refused);
    return;
  }
  close();
  settleTypical();
  if (picture) {
    say(`Reading ${picture.name}…`);
    void readTypicalPicture(picture)
      .then((image) => {
        if (image) send({ type: "editTypical", typicalId: id, patch: { drawing: image } }, "Picture set on the new Typical");
        else say("");
      })
      .catch((error: unknown) => say(failureWords("Plot can't read that file", error)));
  }
  requestAnimationFrame(() => document.querySelector<HTMLElement>('[data-ty-key="subtitle"]')?.focus({ preventScroll: true }));
}

/** pdf.js loads only when he drops a PDF. */
async function pdfWords(bytes: Uint8Array): Promise<string> {
  const { pdfjs } = await import("./pdfjs.ts");
  const pdf = await pdfjs.getDocument({ data: bytes, disableAutoFetch: true, disableStream: true }).promise;
  try {
    const out: string[] = [];
    // A cut sheet says what it is in its first pages; a 60-page set is read no further than 12.
    for (let n = 1; n <= Math.min(pdf.numPages, 12); n += 1) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      out.push(content.items.map((item) => ("str" in item ? item.str : "")).join(" "));
    }
    return out.join("\n");
  } finally {
    void pdf.destroy();
  }
}

/** The words of a dropped file, for the ranking. */
export async function readFileWords(file: File): Promise<string> {
  const kind = fileKind(file.name);
  if (kind === "text") return file.text();
  if (kind === "picture" || kind === "other") return "";
  const bytes = new Uint8Array(await file.arrayBuffer());
  return kind === "pdf" ? pdfWords(bytes) : officeWords(bytes);
}

async function takeFile(file: File): Promise<void> {
  const kind = fileKind(file.name);
  if (kind === "other") return refuse(`Plot reads PDF, Visio, Word, Excel, text and picture files, not ${file.name}`);
  const picture = kind === "picture" || kind === "pdf" ? file : null;
  state.file = { name: file.name, words: "", picture };
  paint({ file: true });
  try {
    const words = await readFileWords(file);
    if (!root() || state.file?.name !== file.name) return;
    state.file = { name: file.name, words, picture };
    state.named = typicalsNamedIn(words, currentLibrary().typicals);
    // The models in the file say its kind, over the kind he had picked: a camera sheet dropped on the Door picks
    // turns the window to cameras, and the door picks go, since a camera has no strike.
    const library = currentLibrary().typicals;
    const found = readProducts(words, library);
    const kind = found.exact.length + found.near.length > 0 ? wantFromText(`${words} ${file.name}`, library).kind : undefined;
    if (kind && kind !== state.kind) {
      state.kind = kind;
      state.parts = new Set();
      state.words = new Set();
      state.door = undefined;
    }
    state.chosen = null;
    paint({ picks: true, file: true });
  } catch (error) {
    refuse(error instanceof Error ? `Plot can't read ${file.name}: ${error.message}` : `Plot can't read ${file.name}`);
  }
}

function move(step: number): void {
  if (!state.ranked.length) return;
  const at = Math.max(0, state.ranked.indexOf(chosenRow()!));
  const next = state.ranked[Math.min(state.ranked.length - 1, Math.max(0, at + step))]!;
  state.chosen = libraryIdOf(next.typical);
  paint();
  root()?.querySelector<HTMLElement>(`[data-tn-result="${CSS.escape(state.chosen)}"]`)?.scrollIntoView({ block: "nearest" });
}

let bound = false;

/** Bound once on the document, so a repaint of the pane never loses it. */
export function bindNewTypical(): void {
  if (bound || typeof document === "undefined") return;
  bound = true;
  document.addEventListener("click", (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const opening = target.closest<HTMLElement>("[data-ty-new-open]:not([disabled])");
    if (opening) {
      event.preventDefault();
      return openNewTypical();
    }
    if (!root()) return;
    if (target.closest("[data-tn-cancel]") || target.matches("[data-tn-dialog]")) return close();
    const kind = target.closest<HTMLElement>("[data-tn-kind]")?.dataset.tnKind as TypicalKind | undefined;
    if (kind) {
      state.kind = state.kind === kind ? null : kind;
      // Picks of another kind would rank nothing: a camera has no strike.
      state.parts = new Set();
      state.words = new Set();
      state.door = undefined;
      state.chosen = null;
      return paint({ picks: true });
    }
    const part = target.closest<HTMLElement>("[data-tn-part]")?.dataset.tnPart as PartKind | undefined;
    if (part) {
      if (state.parts.has(part)) state.parts.delete(part);
      else state.parts.add(part);
      state.chosen = null;
      return paint({ picks: true });
    }
    const word = target.closest<HTMLElement>("[data-tn-word]")?.dataset.tnWord;
    if (word) {
      if (state.words.has(word)) state.words.delete(word);
      else state.words.add(word);
      state.chosen = null;
      return paint({ picks: true });
    }
    const door = target.closest<HTMLElement>("[data-tn-door]")?.dataset.tnDoor as WantedTypical["door"];
    if (door) {
      state.door = state.door === door ? undefined : door;
      state.chosen = null;
      return paint({ picks: true });
    }
    const result = target.closest<HTMLElement>("[data-tn-result]");
    if (result) {
      state.chosen = result.dataset.tnResult ?? null;
      paint();
      if (event.detail >= 2) add();
      return;
    }
    if (target.closest("[data-tn-all]")) return addAll();
    if (target.closest("[data-tn-file-clear]")) {
      state.file = null;
      state.named = [];
      return paint({ file: true });
    }
    if (target.closest("[data-tn-picture]")) return addBlank(state.file?.picture ?? null);
    if (target.closest("[data-tn-blank]")) return addBlank(null);
  });
  document.addEventListener("submit", (event) => {
    if (!(event.target instanceof HTMLFormElement) || !event.target.closest("[data-tn-dialog]")) return;
    event.preventDefault();
    add();
  });
  document.addEventListener("input", (event) => {
    const field = event.target instanceof HTMLInputElement ? event.target : null;
    if (!field?.matches("[data-tn-text]")) return;
    state.text = field.value;
    state.chosen = null;
    paint();
  });
  document.addEventListener("change", (event) => {
    const field = event.target instanceof HTMLInputElement ? event.target : null;
    if (!field?.matches("[data-tn-file]")) return;
    const file = field.files?.[0];
    field.value = "";
    if (file) void takeFile(file);
  });
  document.addEventListener("dragover", (event) => {
    if (!root() || !event.dataTransfer?.types.includes("Files")) return;
    event.preventDefault();
    root()?.querySelector(".tn-dialog")?.classList.add("is-dropping");
  });
  document.addEventListener("dragleave", (event) => {
    if (event.target === root()) root()?.querySelector(".tn-dialog")?.classList.remove("is-dropping");
  });
  document.addEventListener("drop", (event) => {
    if (!root()) return;
    event.preventDefault();
    root()?.querySelector(".tn-dialog")?.classList.remove("is-dropping");
    const file = event.dataTransfer?.files?.[0];
    if (file) void takeFile(file);
  });
  document.addEventListener(
    "keydown",
    (event) => {
      if (!root()) return;
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
        return;
      }
      // Up and down walk the results from the search box, as a search list does.
      const inText = event.target instanceof HTMLElement && (event.target.matches("[data-tn-text]") || event.target.closest("[data-tn-results]"));
      if (inText && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        event.stopImmediatePropagation();
        move(event.key === "ArrowDown" ? 1 : -1);
      }
    },
    true,
  );
}

