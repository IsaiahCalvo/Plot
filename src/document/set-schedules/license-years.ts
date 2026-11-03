/**
 * The Verkada license terms a job can buy (Camden gap 5: its calculator bought LIC-CAM-5Y-CAP).
 * EDC's default is three years; Verkada sells 1, 3, 5 and 10 year licenses.
 */
export const LICENSE_YEARS = [1, 3, 5, 10] as const;
export type LicenseYears = (typeof LICENSE_YEARS)[number];

/** The job's term: its own pick, else 3 years. */
export function licenseYearsOf(host: { readonly licenseYears?: LicenseYears }): LicenseYears {
  return host.licenseYears ?? 3;
}
