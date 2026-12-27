import { ratingsRequest } from "../document/part-ratings-ai.ts";
import type { RatingsPatch } from "../document/part-ratings-edit.ts";
import { withKnown } from "../document/part-ratings-known.ts";
import type { PartOutput } from "../document/part-ratings.ts";
import { canEditWiring, editorState, editorTarget, renderNow, rootEl, scheduleRender, sendWiring } from "./terminal-editor.ts";
import { newSpecsAi, readAi } from "./terminal-editor-specs.ts";

/** The Specs section's edits and its "Fill with your AI" card (terminal-editor-specs.ts). Each edit is one undo step. */

const send = (values: RatingsPatch, done = "Specs saved"): boolean => {
  const target = editorTarget();
  return target ? sendWiring({ op: "setRatings", part: target.part.id, values }, done) : false;
};

/** A field of the section into its edit. Null: not one of its fields. */
export function commitSpec(field: HTMLInputElement | HTMLSelectElement): boolean | null {
  const sent = sendField(field);
  const state = editorState();
  if (sent && state && field instanceof HTMLInputElement) state.sent = field;
  return sent;
}

function sendField(field: HTMLInputElement | HTMLSelectElement): boolean | null {
  const key = field.dataset.teSpec;
  if (key) return send({ [key]: field.value } as RatingsPatch);
  const at = field.dataset.teOut;
  if (!at) return null;
  const [index, name] = at.split(":") as [string, keyof PartOutput];
  const rows = outputs();
  const now = rows[Number(index)];
  if (!now) return false;
  return send({ outputs: rows.map((row) => (row === now ? { ...row, [name]: field.value } : row)) });
}

/** The rows on screen, Plot's own included, so a change to one keeps the rest. */
function outputs(): readonly PartOutput[] {
  const part = editorTarget()?.part;
  return part ? (withKnown(part).ratings?.outputs ?? []) : [];
}

function addOutput(): void {
  const state = editorState();
  const rows = outputs();
  if (!state) return;
  const names = new Set(rows.map((r) => r.name));
  let n = rows.length + 1;
  while (names.has(`Output ${n}`)) n += 1;
  state.focus = { key: `out:${rows.length}:name` };
  send({ outputs: [...rows, { name: `Output ${n}` }] }, "Output added; type what it gives");
}

function copyRequest(): void {
  const state = editorState();
  const target = editorTarget();
  const ai = state?.specsAi;
  if (!state || !ai || !target) return;
  const done = (copied: "yes" | "failed"): void => {
    ai.copied = copied;
    if (editorState()?.specsAi === ai) scheduleRender();
  };
  const words = ratingsRequest(target.part);
  // No clipboard on a page without https, and a browser may refuse it.
  if (!navigator.clipboard?.writeText) return done("failed");
  void navigator.clipboard.writeText(words).then(() => done("yes"), () => done("failed"));
}

/** Read what is in the box, on every change to it, so a paste shows its values at once. */
function readAnswer(text: string): void {
  const ai = editorState()?.specsAi;
  if (!ai || ai.text === text) return;
  ai.text = text;
  scheduleRender();
}

export function closeSpecsAi(): void {
  const state = editorState();
  if (!state) return;
  state.specsAi = null;
  state.focus = { key: "ai-open" };
  renderNow();
}

/** A click in the section. True when it was one of its buttons. */
export function clickSpecs(target: Element): boolean {
  const state = editorState();
  const hit = (selector: string): HTMLElement | null => target.closest<HTMLElement>(selector);
  if (!state || !canEditWiring()) return false;
  if (hit("[data-te-ai-open]")) {
    if (state.specsAi) closeSpecsAi();
    else {
      state.specsAi = newSpecsAi();
      state.focus = { key: "ai-copy" };
      renderNow();
    }
    return true;
  }
  if (hit("[data-te-ai-close]")) return closeSpecsAi(), true;
  if (hit("[data-te-ai-copy]")) return copyRequest(), true;
  if (hit("[data-te-ai-use]")) {
    const target = editorTarget();
    const patch = target && state.specsAi ? readAi(target.part, state.specsAi).answer?.patch : undefined;
    if (patch && send(patch, "Specs filled from your AI's answer")) {
      state.specsAi = null;
      state.focus = { key: "ai-open" };
    }
    return true;
  }
  if (hit("[data-te-out-add]")) return addOutput(), true;
  const del = hit("[data-te-out-delete]");
  if (del) {
    state.focus = { key: "outadd" };
    send({ outputs: outputs().filter((_row, i) => i !== Number(del.dataset.teOutDelete)) }, "Output deleted");
    return true;
  }
  return false;
}

export function bindSpecs(): void {
  document.addEventListener("input", (event) => {
    const box = event.target;
    if (box instanceof HTMLTextAreaElement && box.dataset.teAiText !== undefined && rootEl()?.contains(box)) readAnswer(box.value);
  });
}
