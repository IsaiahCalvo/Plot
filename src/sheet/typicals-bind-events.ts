import type { TypicalKind } from "../document/typicals.ts";
import { libraryIdOf } from "../document/typicals-library.ts";
import { typicalDeletedWords } from "../document/typical-numbers.ts";
import { repaintApp } from "../shell/contracts.ts";
import { showIssueSheet } from "./print-ui.ts";
import {
  canEdit,
  commitField,
  commitOnLeave,
  currentLibrary,
  editTypical,
  focusKey,
  openTypical,
  saveToLibrary,
  say,
  beginTypical,
  settleTypical,
  showTypical,
  showTypicalList,
  send,
  showError,
  typicalsDocument,
} from "./typicals-bind.ts";
import { filterLibraryRows, typicalsPaneState } from "./typicals-pane.ts";
import { heightsPaneState } from "./mounting-heights-pane.ts";
import { setHeightDone } from "../document/mounting-heights-actions.ts";
import type { PartKind } from "../document/typical-gen/types.ts";
import { readTypicalPicture } from "./typical-picture.ts";
import { openTerminalEditor } from "./terminal-editor.ts";
import { bindTerminalEditorEvents } from "./terminal-editor-bind.ts";

/** Clicks, changes and keys in the Typicals panel. */

function inPane(target: EventTarget | null): HTMLElement | null {
  return target instanceof Element ? target.closest<HTMLElement>("[data-typicals-pane]") : null;
}

function newId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

function onClick(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  if (!target || !inPane(target)) return;
  const hit = (selector: string): HTMLElement | null => target.closest<HTMLElement>(selector);
  const open = hit("[data-ty-open]");
  if (open) {
    showTypical(open.dataset.tyOpen ?? "");
    return;
  }
  if (hit("[data-ty-close]")) {
    showTypicalList();
    return;
  }
  const detail = hit("[data-ty-detail]");
  if (detail) {
    // The form stays open beside the Sheet, so an edit shows on the detail as it is made.
    showIssueSheet.peek()?.(detail.dataset.tyDetail ?? "");
    return;
  }
  if (hit("[data-ty-heights-open]")) {
    heightsPaneState.open = true;
    // The job's heights are on the list of all Typicals. From inside a Typical the button opened
    // them where he could not see them and nothing moved (broken-feel audit, 2026-11-10).
    if (typicalsPaneState.openId !== null) showTypicalList();
    else repaintApp.peek()?.();
    requestAnimationFrame(() => {
      const fold = document.querySelector<HTMLElement>('[data-ty-fold="heights"]');
      fold?.scrollIntoView({ block: "start" });
      fold?.querySelector<HTMLElement>("[data-ty-height]")?.focus();
    });
    return;
  }
  if (!canEdit()) return;
  const doc = typicalsDocument();
  const reset = hit("[data-ty-height-reset]");
  if (reset) {
    const action = { type: "resetMountingHeight" as const, kind: reset.dataset.tyHeightReset as PartKind };
    const refused = send(action, setHeightDone(action));
    if (refused) showError(reset, refused);
    return;
  }
  const typical = openTypical();
  if (hit("[data-ty-add]")) {
    const kind = (document.querySelector<HTMLSelectElement>("[data-ty-new-kind]")?.value ?? "door") as TypicalKind;
    const id = newId("typical");
    beginTypical(id);
    const refused = send({ type: "addTypical", kind, id }, "Typical added");
    if (refused) typicalsPaneState.openId = null;
    settleTypical();
    if (refused) say(refused);
    requestAnimationFrame(() => focusKey("subtitle"));
    return;
  }
  const copy = hit("[data-ty-copy]");
  if (copy) {
    const library = currentLibrary();
    const source = library.typicals.find((item) => libraryIdOf(item) === copy.dataset.tyCopy);
    if (!source) return;
    const id = newId("typical");
    beginTypical(id);
    const refused = send({ type: "copyLibraryTypical", typical: source, cableTypes: library.cableTypes, id }, "Typical copied into this job");
    if (refused) typicalsPaneState.openId = null;
    settleTypical();
    if (refused) say(refused);
    else requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-ty-editor-title]")?.focus({ preventScroll: true }));
    return;
  }
  const renumber = hit("[data-ty-renumber]");
  if (renumber) {
    const refused = send({ type: "renumberTypicals", family: renumber.dataset.tyRenumber ?? "" }, `${renumber.dataset.tyRenumber} Typicals numbered with no gaps`);
    if (refused) say(refused);
    return;
  }
  const tagStyle = hit("[data-ty-tag-style]");
  if (tagStyle) {
    const style = tagStyle.dataset.tyTagStyle as "auto" | "name" | "bubble";
    send({ type: "setTagStyle", style }, style === "bubble" ? "Tags show split bubbles" : style === "name" ? "Tags show names only" : "Tags follow the Devices");
    return;
  }
  const tagFit = hit("[data-ty-tag-fit]");
  if (tagFit) {
    const fit = tagFit.dataset.tyTagFit as "auto" | "regular" | "compact";
    send({ type: "setTagFit", fit }, fit === "compact" ? "Bubbles are small on every plan" : fit === "regular" ? "Bubbles are regular on every plan" : "Bubble size follows the plans");
    return;
  }
  const cableDelete = hit("[data-ty-cable-delete]");
  if (cableDelete) {
    const refused = send({ type: "deleteCableType", cableTypeId: cableDelete.dataset.tyCableDelete ?? "" }, "Cable Type deleted");
    if (refused) showError(cableDelete, refused);
    return;
  }
  if (hit("[data-ty-cable-add]")) {
    const taken = new Set(doc?.cableTypes.map((type) => type.code) ?? []);
    let n = 1;
    while (taken.has(`X${n}`)) n += 1;
    const id = newId("cable");
    const refused = send({ type: "addCableType", cableType: { id, code: `X${n}`, description: "", application: "", installation: "Plenum, Indoor", maker: "", partNumber: "" } }, `Cable X${n} added; type its code`);
    if (refused) say(refused);
    requestAnimationFrame(() => focusKey(`cable-${id}-code`));
    return;
  }
  if (!typical) return;
  onEditorClick(hit, typical.id);
}

function onEditorClick(hit: (selector: string) => HTMLElement | null, typicalId: string): void {
  const typical = openTypical()!;
  const terminals = hit("[data-ty-terminals]");
  if (terminals) {
    openTerminalEditor(typicalId, terminals.dataset.tyTerminals ?? "");
    return;
  }
  const kind = hit("[data-ty-drawing-kind]");
  if (kind) {
    const want = kind.dataset.tyDrawingKind;
    if (want === "reference" && typical.drawing.kind !== "reference") editTypical(kind, { drawing: { kind: "reference", sheet: "", detail: "", subDetail: "" } }, "Points at another firm's drawing");
    if (want === "image" && (typical.drawing.kind === "reference" || typical.drawing.kind === "generated")) editTypical(kind, { drawing: { kind: "none" } }, "Ready for a picture");
    if (want === "generated" && typical.drawing.kind !== "generated") editTypical(kind, { drawing: { kind: "generated", generator: "typical-gen", spec: null } }, "Drawn from its wiring");
    return;
  }
  const clear = hit("[data-ty-clear-picture]");
  if (clear) {
    editTypical(clear, { drawing: { kind: "none" } }, "Picture removed");
    return;
  }
  const add = hit("[data-ty-part-add]");
  if (add) {
    const refused = send({ type: "editTypical", typicalId, patch: { parts: [...typical.parts, { key: typical.parts.length + 1, description: "", maker: "", partNumber: "", byOthers: false }] } }, "Part added");
    if (refused) say(refused);
    requestAnimationFrame(() => focusKey(`part-${typical.parts.length}-description`));
    return;
  }
  const drop = hit("[data-ty-part-delete]");
  if (drop) {
    const index = Number(drop.dataset.tyPartDelete);
    send({ type: "editTypical", typicalId, patch: { parts: typical.parts.filter((_part, at) => at !== index) } }, "Part deleted");
    return;
  }
  const blockClear = hit("[data-ty-block-clear]");
  if (blockClear) {
    send({ type: "setBlockDefaultTypical", blockId: blockClear.dataset.tyBlockClear ?? "", typicalId: null }, "New Devices of that Block take no Typical");
    return;
  }
  if (hit("[data-ty-duplicate]")) {
    const id = newId("typical");
    beginTypical(id);
    const refused = send({ type: "duplicateTypical", typicalId, id }, `Copy of ${typical.family}${typical.number} added`);
    if (refused) typicalsPaneState.openId = typicalId;
    settleTypical();
    if (refused) say(refused);
    else requestAnimationFrame(() => focusKey("subtitle"));
    return;
  }
  if (hit("[data-ty-save-library]")) {
    const doc = typicalsDocument();
    void saveToLibrary(typical, doc?.cableTypes ?? [])
      .then(() => say(`${typical.family}${typical.number} saved to the EDC library`))
      .catch((error: unknown) => say(error instanceof Error ? error.message : "Plot can't save the library"));
    return;
  }
  const remove = hit("[data-ty-delete]");
  if (remove) {
    const refused = send({ type: "deleteTypical", typicalId }, typicalDeletedWords(typicalsDocument(), typical));
    if (refused) showError(remove, refused);
    else showTypicalList();
  }
}

function onChange(event: Event): void {
  const field = event.target;
  if (!inPane(field)) return;
  if (field instanceof HTMLSelectElement && field.dataset.tyBlockGive !== undefined) {
    const typical = openTypical();
    if (typical && field.value) send({ type: "setBlockDefaultTypical", blockId: field.value, typicalId: typical.id }, `New Devices of that Block take ${typical.family}${typical.number}`);
    return;
  }
  if (field instanceof HTMLInputElement && field.dataset.tyImport !== undefined) {
    const file = field.files?.[0];
    field.value = "";
    const typical = openTypical();
    if (!file || !typical) return;
    say(`Reading ${file.name}…`);
    void readTypicalPicture(file)
      .then((picture) => {
        if (picture) send({ type: "editTypical", typicalId: typical.id, patch: { drawing: picture } }, `Picture set for ${typical.family}${typical.number}`);
      })
      .catch((error: unknown) => say(error instanceof Error ? error.message : "Plot can't read that file"));
    return;
  }
  if ((field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) && field.dataset.tyKey && canEdit()) {
    // A press since the last key in a field: he left it by clicking, so the keys stay where he clicked.
    if (pressAt > keyAt) commitOnLeave(field, pressedKey);
    else commitField(field);
  }
}

/** When he last pressed and last typed in a field of the pane, and the field he pressed (null: not one). */
let pressAt = 0;
let keyAt = 0;
let pressedKey: string | null = null;

function onPress(event: PointerEvent): void {
  pressAt = performance.now();
  const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-ty-key]") : null;
  pressedKey = target && inPane(target) ? target.dataset.tyKey ?? null : null;
}

/** The library's Search field filters as you type; Esc clears it, then leaves it. */
function onLibrarySearch(event: Event): void {
  const box = event.target;
  if (!(box instanceof HTMLInputElement) || box.dataset.tyLibSearch === undefined) return;
  const pane = inPane(box);
  if (pane) filterLibraryRows(pane, box.value);
}

function onLibrarySearchKey(event: KeyboardEvent, box: HTMLInputElement): void {
  if (event.key === "Escape") {
    event.preventDefault();
    event.stopPropagation();
    if (box.value) {
      box.value = "";
      const pane = inPane(box);
      if (pane) filterLibraryRows(pane, "");
    } else box.blur();
  } else if (event.key === "Enter") event.preventDefault();
}

function onKey(event: KeyboardEvent): void {
  const field = event.target;
  if (field instanceof HTMLInputElement && field.dataset.tyLibSearch !== undefined && inPane(field)) {
    onLibrarySearchKey(event, field);
    return;
  }
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) || !inPane(field) || !field.dataset.tyKey) return;
  keyAt = performance.now();
  if (field instanceof HTMLInputElement && field.type === "file") return;
  if (event.key === "Escape") {
    if (field.type === "checkbox") return;
    event.preventDefault();
    event.stopPropagation();
    // A refused value keeps "was" so a blur doesn't send it again; Esc goes back to the saved one.
    field.value = field.dataset.saved ?? field.dataset.was ?? "";
    if (field.dataset.saved !== undefined) field.dataset.was = field.dataset.saved;
    delete field.dataset.saved;
    field.closest(".pp-row, .ty-part, .ty-cable-row, .ty-height-row")?.parentElement?.querySelectorAll(".pp-error[data-ty-error]").forEach((note) => note.remove());
    field.removeAttribute("aria-invalid");
    field.blur();
  } else if (event.key === "Enter" && field instanceof HTMLInputElement && field.type !== "checkbox" && !event.isComposing) {
    event.preventDefault();
    if (canEdit()) commitField(field);
  } else if (event.key === "Tab" && field.type !== "checkbox") {
    event.preventDefault();
    event.stopPropagation();
    if (canEdit()) commitField(field, event.shiftKey ? -1 : 1);
    else focusKey(field.dataset.tyKey, event.shiftKey ? -1 : 1);
  }
}

export function bindTypicalsEvents(): void {
  bindTerminalEditorEvents();
  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  // On the window, so it runs before any press handler that blurs the field (tab-start.ts leaveField).
  window.addEventListener("pointerdown", onPress, true);
  document.addEventListener("input", onLibrarySearch);
  document.addEventListener("keydown", onKey, true);
  document.addEventListener("toggle", (event) => {
    const details = event.target instanceof HTMLDetailsElement ? event.target : null;
    const fold = details?.dataset.tyFold;
    if (fold === "library") typicalsPaneState.libraryOpen = details!.open;
    if (fold === "cables") typicalsPaneState.cablesOpen = details!.open;
    if (fold === "heights") heightsPaneState.open = details!.open;
  }, true);
}
