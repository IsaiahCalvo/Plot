import { createStore, type Store } from "./store.ts";

/** Whether every mark is hidden (Survey's marksHidden.js). Never saved: a reload always shows them. */
export const marksHidden: Store<boolean> = createStore<boolean>(false);

/** Every PDF line one pixel wide (Survey's pdfLineWeight.js), kept on this device. */
const LINE_WEIGHT_KEY = "plot.pdfLineWeight.v1";

function readUniform(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(LINE_WEIGHT_KEY) === "uniform";
  } catch {
    return false;
  }
}

export const uniformLines: Store<boolean> = createStore<boolean>(readUniform());

export function setUniformLines(on: boolean): void {
  try {
    localStorage.setItem(LINE_WEIGHT_KEY, on ? "uniform" : "as-drawn");
  } catch {
    // Kept for this visit only.
  }
  uniformLines.set(on);
}

/** On the end of a drawn plan's key, so the two looks never stand in for each other. */
export function uniformLinesKey(): string {
  return uniformLines.get() ? "~uniform-lines" : "";
}
