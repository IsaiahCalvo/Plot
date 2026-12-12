import { companyLabor, setCompanyLabor } from "../document/labor/table.ts";
import { mergedCompanyTable, type JobLabor } from "../document/labor/job.ts";

/**
 * Plot Nightly: the company labor rates as the desk sees them. Loaded once from the local server
 * (`/api/labor-rates`, `plot-labor-rates.json` in the jobs root, or the demo's browser store); saved when you press
 * Save for later jobs on the Labor card.
 */

let loaded: Promise<void> | null = null;

export function loadCompanyLabor(): Promise<void> {
  loaded ??= (async () => {
    try {
      const response = await fetch("/api/labor-rates");
      if (!response.ok) return;
      const body = (await response.json()) as { rates?: unknown };
      setCompanyLabor(body.rates);
    } catch {
      // No server: the calculators' own numbers stand for this session.
    }
  })();
  return loaded;
}

/** Copy the job's changed rates into the company table. Returns what to tell him. */
export async function saveCompanyLabor(labor: JobLabor | undefined): Promise<{ ok: boolean; message: string }> {
  const merged = mergedCompanyTable(companyLabor(), labor);
  try {
    const response = await fetch("/api/labor-rates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rates: merged }) });
    if (!response.ok) return { ok: false, message: "Plot can't save the company rates" };
    setCompanyLabor(merged);
    const count = Object.keys(labor?.rates ?? {}).length + Object.keys(labor?.crews ?? {}).length;
    return { ok: true, message: `Saved ${count} ${count === 1 ? "rate" : "rates"} for later jobs` };
  } catch {
    return { ok: false, message: "Plot can't reach its server, so it can't save the company rates" };
  }
}
