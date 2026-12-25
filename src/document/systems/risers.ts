import type { Sheet } from "../sheet.ts";
import type { SystemHost } from "./host.ts";
import { lensRiser } from "./lens-riser.ts";
import { pagingRiser } from "./paging-riser.ts";
import { clockRiser } from "./clock-riser.ts";
import { seedSystemRiser, type SystemRiser } from "./riser-seed.ts";
import type { SystemName } from "./products.ts";

/** The school systems that seed their own riser Sheet. */
export const RISER_SYSTEM_NAMES: readonly SystemName[] = ["lens", "paging", "clock"];

export function isRiserSystem(value: unknown): value is SystemName {
  return typeof value === "string" && (RISER_SYSTEM_NAMES as readonly string[]).includes(value);
}

export function systemRiserOf(host: SystemHost, system: SystemName): SystemRiser {
  switch (system) {
    case "paging":
      return pagingRiser(host);
    case "clock":
      return clockRiser(host);
    case "lens":
    default:
      return lensRiser(host);
  }
}

type SectionLike = { readonly letter: string; readonly sheets: readonly Sheet[] };

/** The job with a system riser drawn on Sheet `sheetId` (a new, empty Sheet). */
export function withSystemRiser<D extends SystemHost & { readonly sections: readonly SectionLike[] }>(document: D, sheetId: string, system: SystemName): D {
  const riser = systemRiserOf(document, system);
  const sections = document.sections.map((section) =>
    section.sheets.some((sheet) => sheet.id === sheetId)
      ? { ...section, sheets: section.sheets.map((sheet) => (sheet.id === sheetId ? seedSystemRiser(sheet, riser) : sheet)) }
      : section,
  );
  return { ...document, sections } as D;
}
