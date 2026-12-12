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

type TermHost = { readonly licenseYears?: LicenseYears; readonly project?: { readonly createdAt?: string } };

/** The term a job buys when it names none: 3 years for a job made before the change, else 5. */
export function defaultLicenseYears(host: TermHost): LicenseYears {
  const made = Date.parse(host.project?.createdAt ?? "");
  return Number.isFinite(made) && made < Date.parse(FIVE_YEAR_DEFAULT_FROM) ? 3 : DEFAULT_LICENSE_YEARS;
}

/** The job's term: its own pick, else its default (defaultLicenseYears). */
export function licenseYearsOf(host: TermHost): LicenseYears {
  return host.licenseYears ?? defaultLicenseYears(host);
}

/** The term a saved file carries, as saved: an older file reads the same after open and save. */
export function savedLicenseYears(raw: unknown): LicenseYears | undefined {
  return LICENSE_YEARS.includes(raw as LicenseYears) ? (raw as LicenseYears) : undefined;
}

/**
 * A system on its own term (Paterson, hub job 164 gap 3: the calculator buys LIC-TD-5Y-CAP beside 3-year camera
 * licenses; Precision Textiles, job 91 gap 6: 3-year doors on a 5-year job). Verkada sells every Command license in
 * "1, 3, 5, and 10-year terms" and each kind has its own SKU at each term: LIC-CAM-, LIC-AC-, LIC-TD-, LIC-TX- with
 * -1Y-, -3Y-, -5Y-, -10Y- (help.verkada.com/command/licensing/manage-your-licenses; Verkada price list LIC-TD-1Y to
 * LIC-TD-10Y; read 2026-11-16). The org's licenses then co-term to one date, "the weighted average of all the
 * individual licenses", so a mix is a normal order. Missing: the job's term, so an older job buys what it did.
 */
export type LicenseSystem = "door" | "intercom";
export const LICENSE_SYSTEMS: readonly LicenseSystem[] = ["door", "intercom"];

type SystemTermHost = TermHost & { readonly doorLicenseYears?: LicenseYears; readonly intercomLicenseYears?: LicenseYears };

/** Each system's term: the door licenses (LIC-AC), the intercom and desk station licenses (LIC-TD, LIC-TX), the rest. */
export function licenseTermsOf(host: SystemTermHost): { readonly job: LicenseYears; readonly door: LicenseYears; readonly intercom: LicenseYears } {
  const job = licenseYearsOf(host);
  return { job, door: host.doorLicenseYears ?? job, intercom: host.intercomLicenseYears ?? job };
}
