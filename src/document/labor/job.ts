import { isCalculatorId, type LaborCalculatorId } from "./calculators.ts";
import { LABOR_CREWS, LABOR_RATES, laborTable, type LaborTable } from "./rates.ts";

/**
 * A job's own labor choices (Plot Nightly): which calculators apply, and the rates and crew dollars it changed. They
 * sit on top of the company table (`plot-labor-rates.json` in the jobs root), which sits on top of the calculators'
 * own numbers. Saved in the job file as `labor`; absent, the job follows the company table and its default calculators.
 */

export type RateEdit = { readonly hours?: number; readonly dollars?: number };

export type JobLabor = {
  /** The calculators this job uses; absent, Plot picks them from the job (calculators.ts). */
  readonly calculators?: readonly LaborCalculatorId[];
  readonly rates?: Readonly<Record<string, RateEdit>>;
  /** Dollars an hour, by crew id. */
  readonly crews?: Readonly<Record<string, number>>;
};

/** One labor change: null puts a value back to the company table's (or the job back on its default calculators). */
export type LaborAction = {
  readonly type: "setLabor";
  readonly calculators?: readonly LaborCalculatorId[] | null;
  readonly rates?: Readonly<Record<string, RateEdit | null>>;
  readonly crews?: Readonly<Record<string, number | null>>;
};

export class LaborError extends Error {
  readonly name = "LaborError";
}

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

function cleanEdit(id: string, edit: unknown): RateEdit | undefined {
  const rate = LABOR_RATES.find((item) => item.id === id);
  if (!rate || typeof edit !== "object" || edit === null) return undefined;
  const field = rate.hours !== undefined ? "hours" : "dollars";
  const value = (edit as Record<string, unknown>)[field];
  return isAmount(value) ? { [field]: value } : undefined;
}

/** A saved `labor`; anything Plot can't use is left out, so the job still opens. */
export function parseJobLabor(raw: unknown): JobLabor | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const value = raw as Record<string, unknown>;
  const calculators = Array.isArray(value.calculators) ? [...new Set(value.calculators.filter(isCalculatorId))] : undefined;
  const rates: Record<string, RateEdit> = {};
  if (typeof value.rates === "object" && value.rates !== null) {
    for (const [id, edit] of Object.entries(value.rates)) {
      const clean = cleanEdit(id, edit);
      if (clean) rates[id] = clean;
    }
  }
  const crews: Record<string, number> = {};
  if (typeof value.crews === "object" && value.crews !== null) {
    for (const [id, amount] of Object.entries(value.crews)) if (LABOR_CREWS.some((crew) => crew.id === id) && isAmount(amount)) crews[id] = amount;
  }
  return tidy({ ...(calculators ? { calculators } : {}), rates, crews });
}

function tidy(labor: JobLabor): JobLabor | undefined {
  const out: { calculators?: readonly LaborCalculatorId[]; rates?: Record<string, RateEdit>; crews?: Record<string, number> } = {};
  if (labor.calculators) out.calculators = labor.calculators;
  if (labor.rates && Object.keys(labor.rates).length) out.rates = { ...labor.rates };
  if (labor.crews && Object.keys(labor.crews).length) out.crews = { ...labor.crews };
  return Object.keys(out).length ? out : undefined;
}

/** The job's labor after one change. A rate or crew Plot has no such thing as is refused in words. */
export function applyLaborAction(labor: JobLabor | undefined, action: LaborAction): JobLabor | undefined {
  const rates: Record<string, RateEdit> = { ...(labor?.rates ?? {}) };
  for (const [id, edit] of Object.entries(action.rates ?? {})) {
    const rate = LABOR_RATES.find((item) => item.id === id);
    if (!rate) throw new LaborError(`No rate is "${id}". plot labor rates lists them.`);
    if (edit === null) delete rates[id];
    else {
      const clean = cleanEdit(id, edit);
      if (!clean) throw new LaborError(`Rate "${id}" takes ${rate.hours !== undefined ? "hours" : "dollars"} as a number of 0 or more.`);
      rates[id] = clean;
    }
  }
  const crews: Record<string, number> = { ...(labor?.crews ?? {}) };
  for (const [id, amount] of Object.entries(action.crews ?? {})) {
    if (!LABOR_CREWS.some((crew) => crew.id === id)) throw new LaborError(`No crew is "${id}". plot labor rates lists them.`);
    if (amount === null) delete crews[id];
    else if (!isAmount(amount)) throw new LaborError(`Crew "${id}" takes dollars an hour as a number of 0 or more.`);
    else crews[id] = amount;
  }
  const calculators = action.calculators === undefined ? labor?.calculators : action.calculators === null ? undefined : [...new Set(action.calculators.filter(isCalculatorId))];
  return tidy({ ...(calculators ? { calculators } : {}), rates, crews });
}

/** Where a value comes from: the calculator's own number, the company table, or this job. */
export type LaborOrigin = "calculator" | "company" | "job";

export const JOB_SOURCE = "This job";

/**
 * The table this job counts with: the calculators' numbers, the company's changes, then the job's. `problems` are
 * the company file's, in words.
 */
export function jobLaborTable(company: unknown, labor?: JobLabor): { table: LaborTable; problems: string[] } {
  const base = laborTable(company);
  const crews = base.table.crews.map((crew) => (labor?.crews?.[crew.id] !== undefined ? { ...crew, dollarsPerHour: labor.crews[crew.id]!, source: JOB_SOURCE } : crew));
  const rates = base.table.rates.map((rate) => {
    const edit = labor?.rates?.[rate.id];
    if (!edit) return rate;
    return rate.hours !== undefined && edit.hours !== undefined ? { ...rate, hours: edit.hours, source: JOB_SOURCE } : rate.dollars !== undefined && edit.dollars !== undefined ? { ...rate, dollars: edit.dollars, source: JOB_SOURCE } : rate;
  });
  return { table: { crews, rates }, problems: base.problems };
}

/** The calculator's own number for a rate (hours, or dollars for a dollars-only line) and for a crew. */
export function calculatorRate(id: string): number | null {
  const rate = LABOR_RATES.find((item) => item.id === id);
  return rate ? (rate.hours ?? rate.dollars ?? null) : null;
}

export function calculatorCrew(id: string): number | null {
  return LABOR_CREWS.find((crew) => crew.id === id)?.dollarsPerHour ?? null;
}

/** The company's changes merged with the job's, for "Save for later jobs". */
export function mergedCompanyTable(company: unknown, labor?: JobLabor): { rates: Record<string, RateEdit>; crews: Record<string, number> } {
  const raw = (company && typeof company === "object" ? company : {}) as { rates?: Record<string, RateEdit>; crews?: Record<string, number> };
  return { rates: { ...(raw.rates ?? {}), ...(labor?.rates ?? {}) }, crews: { ...(raw.crews ?? {}), ...(labor?.crews ?? {}) } };
}
