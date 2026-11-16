/**
 * The Verkada license terms a job can buy (Camden gap 5: its calculator bought LIC-CAM-5Y-CAP).
 * Verkada sells 1, 3, 5 and 10 year licenses.
 */
export const LICENSE_YEARS = [1, 3, 5, 10] as const;
export type LicenseYears = (typeof LICENSE_YEARS)[number];

/**
 * EDC's term when the job names none: 5 years. About 57 rebuilt ClickUp jobs sell 5-year licences (Varisco, Cape May,
 * Avon, Somerset, Kent Place, Hardyston, Union Catholic, Haledon...) against about 8 that sell 3 (Davion, St Leo's,
 * Norwood...); docs/research/rule-evidence-audit.md. It was 3 years.
 */
export const DEFAULT_LICENSE_YEARS: LicenseYears = 5;

/**
 * A job made before 5 years became the default saved no term when it bought 3, so a file from before then with no
 * term keeps 3: a job someone set to 3 years never turns into 5 on its own.
 */
export const FIVE_YEAR_DEFAULT_FROM = "2026-11-16T03:30:00Z";

/** The job's term: its own pick, else 5 years. */
export function licenseYearsOf(host: { readonly licenseYears?: LicenseYears }): LicenseYears {
  return host.licenseYears ?? DEFAULT_LICENSE_YEARS;
}

/** The term a saved file carries: its own (kept unless it is the default), else 3 on a file made before the change. */
export function savedLicenseYears(raw: unknown, createdAt: unknown): LicenseYears | undefined {
  if (LICENSE_YEARS.includes(raw as LicenseYears)) return raw === DEFAULT_LICENSE_YEARS ? undefined : (raw as LicenseYears);
  const made = typeof createdAt === "string" ? Date.parse(createdAt) : NaN;
  return Number.isFinite(made) && made < Date.parse(FIVE_YEAR_DEFAULT_FROM) ? 3 : undefined;
}
