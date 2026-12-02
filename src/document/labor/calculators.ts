import type { PlotDocument } from "../model.ts";

/**
 * Which of EDC's calculators a job's labor comes from (docs/research/labor-rates.md). A job picks them; until it
 * does, Plot turns on the ones its Devices use and the ones its Systems name. A calculator that is off counts no
 * hours: its items show under "No rate", so nothing drops out unseen.
 */

export const LABOR_CALCULATORS = [
  { id: "access", name: "Access Control Labor Calculator", words: /\baccess\b|card reader/i },
  { id: "intercom", name: "Intercom (Access Control Quote Tool)", words: /intercom/i },
  { id: "verkada", name: "Verkada Calculator", words: /verkada/i },
  { id: "ipro", name: "i-PRO Video Calculator", words: /\bi-?pro\b/i },
  // Cameras of any other maker that record to a recorder or VMS (Axis, Hanwha, a generic dome): the same Video
  // Surveillance Calculator's CORP PRICE rows, under their own name so a job can turn them off (blind test set 6).
  { id: "video", name: "Video Calculator, other makers", words: /\b(axis|hanwha|avigilon|bosch|hikvision|vivotek)\b/i },
  { id: "nyquist", name: "Nyquist Calculator", words: /nyquist/i },
  { id: "lens", name: "LENS Paging Calculator", words: /\blens\b/i },
  // EDC's Fiber Optic Calculator, with its book's Copper Calculator for racks (Trenton McKnight, 2026).
  { id: "cabling", name: "Fiber Optic Calculator", words: /\b(fiber|fibre|backbone|cabling)\b/i },
  // No EDC calculator prices taking old gear out (rule-evidence-audit.md, "Owner's calls (fixes 144)"), so demolition is
  // its own entry, on by default once the job has a Demolition List, and a job can turn it off.
  { id: "demolition", name: "Demolition (no EDC calculator)", words: /\bdemolition\b/i },
] as const;

export type LaborCalculatorId = (typeof LABOR_CALCULATORS)[number]["id"];

export const CALCULATOR_IDS: readonly LaborCalculatorId[] = LABOR_CALCULATORS.map((item) => item.id);

export function isCalculatorId(value: unknown): value is LaborCalculatorId {
  return typeof value === "string" && (CALCULATOR_IDS as readonly string[]).includes(value);
}

export function calculatorName(id: LaborCalculatorId): string {
  return LABOR_CALCULATORS.find((item) => item.id === id)!.name;
}

/** The calculator a rate belongs to. An intercom door's rows are the intercom tool's (the estimate says so as it counts). */
export function calculatorOfRate(rateId: string): LaborCalculatorId {
  if (rateId === "ac.type.intercom") return "intercom";
  if (rateId.startsWith("ipro.")) return "ipro";
  if (rateId.startsWith("cam.")) return "video";
  if (rateId.startsWith("vk.") || rateId.startsWith("radio.")) return "verkada";
  if (rateId.startsWith("nq.")) return "nyquist";
  if (rateId.startsWith("lens.")) return "lens";
  if (rateId.startsWith("fiber.") || rateId.startsWith("cabling.")) return "cabling";
  if (rateId.startsWith("demo.")) return "demolition";
  return "access";
}

/** The Systems the title blocks name, as one line of words. */
export function systemsWords(doc: PlotDocument): string {
  return doc.sections.flatMap((section) => section.sheets.map((sheet) => sheet.titleBlock?.systemsDescription ?? "")).join(" ");
}

/** The job's default: the calculators its own Devices use, and any its Systems name. */
export function defaultCalculators(used: ReadonlySet<LaborCalculatorId>, systems: string): LaborCalculatorId[] {
  return LABOR_CALCULATORS.filter((item) => used.has(item.id) || item.words.test(systems)).map((item) => item.id);
}
