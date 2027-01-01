/**
 * How Select picks, as in Survey (src/utils/selectModes.js): a box, a line drawn round things by
 * hand, or the words on the plan. It lasts for the visit; V goes back to the box.
 */
export type SelectMode = "box" | "lasso" | "text";

export const SELECT_MODES = [
  { mode: "box", label: "Rectangle Select", icon: "boxSelect", key: "V" },
  { mode: "lasso", label: "Lasso Select", icon: "lassoSelect", key: "select-lasso" },
  { mode: "text", label: "Text Select", icon: "textSelect", key: "select-text" },
] as const;

let mode: SelectMode = "box";
const listeners = new Set<() => void>();

export const selectMode = (): SelectMode => mode;

export function setPickMode(next: SelectMode): void {
  if (next === mode) return;
  mode = next;
  for (const listener of [...listeners]) listener();
}

export function onSelectMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
