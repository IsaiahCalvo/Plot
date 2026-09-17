import { createSlot, type Slot } from "./store.ts";

/**
 * §8 — the tool bar's Undo and Redo read the one history `main.ts` builds with
 * `createHistory`. W1 does not invent a second stack.
 *
 * `contracts.ts` is the integrator's file and does not carry this slot yet, so
 * it lives here and `docs/ui/integration-requests/w1.md` asks for the one line
 * in `main.ts` that fills it. Until that line lands, `adoptHistoryFromEntry`
 * below picks the same object up out of the already-running entry module.
 */
export type HistoryFacts = {
  canUndo(): boolean;
  canRedo(): boolean;
  undoLabel(): string | null;
  redoLabel(): string | null;
  onChange(listener: () => void): () => void;
};

export const historyFacts: Slot<HistoryFacts> = createSlot<HistoryFacts>("historyFacts");

let asked = false;

/**
 * The workaround, kept in one function so deleting it later is one deletion.
 * `main.ts` is the browser's entry module, so by the time the chrome binds it
 * has already been evaluated and this import resolves out of the module cache.
 * It is never attempted under a test runner, where importing the entry would
 * boot the whole app.
 */
export function adoptHistoryFromEntry(): void {
  if (asked || historyFacts.peek() !== null || !runningAsTheApp()) {
    return;
  }
  asked = true;
  void import("../main.ts")
    .then((entry) => {
      historyFacts.provide(entry.documentHistory);
    })
    .catch(() => {
      // No history to bind. The two buttons stay disabled and say why.
    });
}

function runningAsTheApp(): boolean {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if ("__vitest_worker__" in globalThis || "__vitest_environment__" in globalThis) {
    return false;
  }
  return document.querySelector("[data-app-frame]") !== null;
}
