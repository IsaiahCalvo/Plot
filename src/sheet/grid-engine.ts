import type engine from "jspreadsheet-ce";

/**
 * The spreadsheet engine behind every schedule grid (Jspreadsheet CE and jSuites, 2.5 MB). It came down with the desk
 * on every visit, for a person who only places cameras too (#775). It loads when a schedule first opens, or a moment
 * after the desk settles, so a schedule opened later finds it there, with no connection too.
 */

/** The engine. Nothing may read it before `gridEngineReady()`: every grid is made after that. */
export let jspreadsheet = undefined as unknown as typeof engine;

let loading: Promise<boolean> | null = null;

export function gridEngineReady(): boolean {
  return jspreadsheet !== undefined;
}

/** True once the engine is here; false when it could not load, and the next ask tries again. */
export function loadGridEngine(): Promise<boolean> {
  return (loading ??= import("./grid-engine-load.ts").then(
    (loaded) => {
      jspreadsheet = loaded.jspreadsheet;
      return true;
    },
    () => {
      loading = null;
      return false;
    },
  ));
}
