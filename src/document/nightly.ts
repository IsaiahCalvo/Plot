/**
 * Plot Nightly (docs/suite/plot-nightly.md): features built for Eastern DataComm that are still being tried, such as
 * the labor estimate. Survey and Walkthru turn theirs on with a Nightly build; Plot has one build, so Nightly is a
 * switch instead. In the desk it is saved on this device (`plot.nightly`), turned on by opening Plot with
 * `?nightly=1` and off with `?nightly=0` or the File menu. On the command line it is `PLOT_NIGHTLY=1` or `--nightly`.
 * Off, Plot looks and acts as it always has: no Nightly word or feature shows anywhere.
 */

export const NIGHTLY_KEY = "plot.nightly";

let forced: boolean | null = null;

/** Set Nightly for this run (a test, a `--nightly` command); null goes back to the saved choice. */
export function setNightlyForRun(on: boolean | null): boolean | null {
  const was = forced;
  forced = on;
  return was;
}

function stored(): boolean {
  try {
    return typeof localStorage !== "undefined" && localStorage.getItem(NIGHTLY_KEY) === "1";
  } catch {
    return false;
  }
}

function fromEnv(): boolean {
  const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env;
  return env?.PLOT_NIGHTLY === "1";
}

/** True when Nightly is on for this run, this device or this shell. */
export function isNightly(): boolean {
  if (forced !== null) return forced;
  return stored() || fromEnv();
}

/** Save the choice on this device (the desk). */
export function saveNightly(on: boolean): void {
  try {
    if (on) localStorage.setItem(NIGHTLY_KEY, "1");
    else localStorage.removeItem(NIGHTLY_KEY);
  } catch {
    // A browser that blocks storage keeps the choice for this visit only.
  }
  forced = on;
}
