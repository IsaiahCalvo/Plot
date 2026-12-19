import type { PlotDocument } from "../model.ts";
import type { TableData, TableRow, TableSpec } from "../tables/spec.ts";
import { calculatorName } from "./calculators.ts";
import { OWN_CALCULATOR, laborEstimate, tagNamer } from "./estimate.ts";
import { calculatorCrew, calculatorRate, jobLaborTable } from "./job.ts";
import { LABOR_RATES } from "./rates.ts";

/**
 * The Labor table (Plot Nightly): the labor estimate as a Schedules card, in the same grid as every other table.
 * Hours Each, Dollars Each and Rate take typing and write the job's own value; a cell that differs from the
 * calculator's number wears the changed mark. It never prints on a Sheet.
 */

let company: unknown = {};

/** The company table the desk loaded from the jobs root (`plot-labor-rates.json`). */
export function setCompanyLabor(raw: unknown): void {
  company = raw && typeof raw === "object" ? raw : {};
}

export function companyLabor(): unknown {
  return company;
}

/** Where a typed labor cell's row points: "labor:<rate id>". */
export const LABOR_ROW = "labor:";

const hours = (value: number): string => String(Math.round(value * 100) / 100);
export function money(value: number): string {
  const whole = Math.abs(value - Math.round(value)) < 0.005;
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

/** The job's estimate at its own table. */
export function jobEstimate(doc: PlotDocument) {
  return laborEstimate(doc, jobLaborTable(company, doc.labor).table);
}

function laborData(doc: PlotDocument): TableData {
  const { table } = jobLaborTable(company, doc.labor);
  const estimate = laborEstimate(doc, table);
  const label = tagNamer(doc);
  const idOf = new Map(doc.devices.map((device) => [label(device), device.id]));
  const rows: TableRow[] = estimate.lines.map((line) => {
    // A line the designer added (`labor line`) is changed with that command, not in the grid.
    if (line.calculator === OWN_CALCULATOR) {
      return {
        key: line.rate,
        refs: [],
        group: line.system,
        cells: [line.task, hours(line.qty), line.per, line.hoursEach === null ? "" : hours(line.hoursEach), line.hours === null ? "" : hours(line.hours), line.dollarsPerHour === null ? "" : money(line.dollarsPerHour), line.dollarsEach === null ? "" : money(line.dollarsEach), money(line.dollars), "", line.source],
        locked: ["hoursEach", "rate", "dollarsEach"],
      };
    }
    const calculator = line.calculator;
    const shipped = LABOR_RATES.find((rate) => rate.id === line.rate);
    const inHours = line.hoursEach !== null;
    const changed: string[] = [];
    if (inHours && line.hoursEach !== calculatorRate(line.rate)) changed.push("hoursEach");
    if (!inHours && line.dollarsEach !== calculatorRate(line.rate)) changed.push("dollarsEach");
    if (inHours && shipped?.crew && line.dollarsPerHour !== calculatorCrew(shipped.crew)) changed.push("rate");
    return {
      key: `${calculator}|${line.rate}`,
      refs: line.devices.flatMap((tag) => (idOf.has(tag) ? [idOf.get(tag)!] : [])),
      group: line.system,
      target: `${LABOR_ROW}${line.rate}`,
      cells: [line.task, hours(line.qty), line.per, inHours ? hours(line.hoursEach!) : "", line.hours === null ? "" : hours(line.hours), line.dollarsPerHour === null ? "" : money(line.dollarsPerHour), line.dollarsEach === null ? "" : money(line.dollarsEach), money(line.dollars), line.devices.join(", "), calculatorName(calculator)],
      locked: inHours ? ["dollarsEach"] : ["hoursEach", "rate"],
      ...(changed.length ? { overridden: changed } : {}),
    };
  });
  estimate.noRate.forEach((item, index) => {
    rows.push({
      key: `#none-${index + 1}`,
      refs: item.devices.flatMap((tag) => (idOf.has(tag) ? [idOf.get(tag)!] : [])),
      group: item.system,
      cells: [item.item, hours(item.qty), "", "", "No rate", "", "", "", item.devices.join(", "), item.why],
      locked: ["hoursEach", "rate", "dollarsEach"],
    });
  });
  return {
    groupHeader: "System",
    columns: [
      { key: "task", header: "Task", weight: 3, width: 260, why: "The task as the calculator names it." },
      { key: "qty", header: "Qty", weight: 0.6, width: 56, align: "center", why: "Plot counts this from the plan." },
      { key: "per", header: "Per", weight: 0.8, width: 80, why: "What one unit is." },
      { key: "hoursEach", header: "Hours Each", weight: 0.8, width: 88, align: "center", edit: { kind: "labor", field: "each" } },
      { key: "hours", header: "Hours", weight: 0.7, width: 64, align: "center", why: "Qty times Hours Each." },
      { key: "rate", header: "Rate ($/hr)", weight: 0.8, width: 88, align: "center", edit: { kind: "labor", field: "rate" } },
      { key: "dollarsEach", header: "Dollars Each", weight: 0.8, width: 96, align: "center", edit: { kind: "labor", field: "each" } },
      { key: "dollars", header: "Dollars", weight: 0.9, width: 88, align: "center", why: "Hours times Rate, or Qty times Dollars Each." },
      { key: "devices", header: "Devices", weight: 2.5, width: 220, why: "The Devices and boxes this line counts." },
      { key: "calculator", header: "Calculator", weight: 2, width: 220, why: "The EDC calculator this line comes from." },
    ],
    rows,
    total: ["Total", "", "", "", hours(estimate.hours), "", "", money(estimate.dollars), "", ""],
  };
}

export const laborSpec: TableSpec = {
  id: "labor",
  title: "Labor",
  unit: "line",
  section: "",
  source: "model",
  matchBy: "Task",
  sheetName: "Labor",
  data: laborData,
  count: (doc) => {
    const estimate = jobEstimate(doc);
    return `${hours(estimate.hours)} hours, ${money(estimate.dollars)}`;
  },
  empty: "No labor yet. Add Devices that an EDC calculator covers, or turn on a calculator.",
};
