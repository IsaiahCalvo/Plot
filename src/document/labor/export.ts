import { writeXlsxBook, type XlsxTab } from "../xlsx.ts";
import type { LaborEstimate } from "./estimate.ts";
import type { LaborTable } from "./rates.ts";
import { rateRows } from "./estimate.ts";

/**
 * The labor estimate as a file beside the Bill of Materials export: an Excel book with the Labor lines, the hours by
 * Device and the rates it used, or the Labor lines alone as .csv or .tsv. Plot prints none of it on a Sheet.
 */

export const LABOR_HEADER = ["System", "Task", "Qty", "Per", "Hours Each", "Hours", "Rate ($/hr)", "Dollars Each", "Dollars", "Devices", "Source"] as const;

const num = (value: number | null): string => (value === null ? "" : String(Math.round(value * 100) / 100));

/** The Labor tab: a heading row per system, its lines, its no-rate items, a total for it, and the job's total. */
export function laborRows(estimate: LaborEstimate): { rows: string[][]; bold: number[] } {
  const rows: string[][] = [[...LABOR_HEADER]];
  const bold: number[] = [];
  const systems = [...new Set([...estimate.lines.map((line) => line.system), ...estimate.noRate.map((item) => item.system)])];
  for (const system of systems) {
    bold.push(rows.length);
    rows.push([system, "", "", "", "", "", "", "", "", "", ""]);
    for (const line of estimate.lines.filter((item) => item.system === system)) {
      rows.push([system, line.task, num(line.qty), line.per, num(line.hoursEach), num(line.hours), num(line.dollarsPerHour), num(line.dollarsEach), num(line.dollars), line.devices.join(", "), line.source]);
    }
    for (const item of estimate.noRate.filter((row) => row.system === system)) {
      rows.push([system, item.item, String(item.qty), "each", "No rate", "No rate", "", "", "", item.devices.join(", "), item.why]);
    }
    const total = estimate.systems.find((row) => row.system === system);
    if (total) {
      bold.push(rows.length);
      rows.push([system, `${system} total`, "", "", "", num(total.hours), "", "", num(total.dollars), "", ""]);
    }
  }
  bold.push(rows.length);
  const alternates = estimate.alternates ?? [];
  rows.push(["", alternates.length ? "Base bid total" : "Job total", "", "", "", num(estimate.hours), "", "", num(estimate.dollars), "", ""]);
  rows.push(["", "Man-days, 8 hours each", "", "", "", num(estimate.manDays), "", "", "", "", ""]);
  rows.push(["", "Crew-days, a crew of two", "", "", "", num(estimate.crewDays), "", "", "", "", ""]);
  // Each add alternate after the base bid, as the Bill of Materials lists it (labor/alternates.ts).
  for (const alternate of alternates) {
    bold.push(rows.length);
    rows.push([alternate.name, "", "", "", "", "", "", "", "", "", ""]);
    for (const line of alternate.lines) {
      rows.push([line.system, line.task, num(line.qty), line.per, num(line.hoursEach), num(line.hours), num(line.dollarsPerHour), num(line.dollarsEach), num(line.dollars), line.devices.join(", "), line.source]);
    }
    bold.push(rows.length);
    rows.push(["", `${alternate.name} total`, "", "", "", num(alternate.hours), "", "", num(alternate.dollars), "", ""]);
  }
  for (const note of estimate.notes) rows.push(["", note, "", "", "", "", "", "", "", "", ""]);
  return { rows, bold };
}

export function laborXlsx(estimate: LaborEstimate, table: LaborTable): Uint8Array {
  const labor = laborRows(estimate);
  const byDevice: XlsxTab = { sheetName: "By Device", rows: [["Device", "System", "Hours"], ...estimate.byDevice.map((row) => [row.device, row.system, num(row.hours)])], textColumns: [0] };
  const rates = rateRows(table);
  const rateTab: XlsxTab = {
    sheetName: "Rates",
    rows: [["Rate", "System", "Task", "Per", "Hours", "Dollars", "Crew", "Rate ($/hr)", "Source"], ...rates.map((rate) => [rate.rate, rate.system, rate.task, rate.per, num(rate.hours), num(rate.dollars), rate.crew ?? "", num(rate.dollarsPerHour), rate.source])],
  };
  return writeXlsxBook([{ sheetName: "Labor", rows: labor.rows, boldRows: labor.bold }, byDevice, rateTab]);
}

const csvCell = (value: string): string => (/[",\n\r]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

export function laborDelimited(estimate: LaborEstimate, delimiter: "," | "\t"): string {
  const clean = (value: string) => (delimiter === "," ? csvCell(value) : value.replace(/[\t\r\n]+/g, " "));
  // Excel reads a .csv file as Windows letters without this mark.
  return `${delimiter === "," ? "\uFEFF" : ""}${laborRows(estimate).rows.map((row) => row.map(clean).join(delimiter)).join("\n")}\n`;
}

/** "Sample School Labor Estimate.xlsx", named as the schedule exports are. */
export function laborFileName(projectName: string): string {
  const safe = projectName.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Plot";
  return `${safe} Labor Estimate.xlsx`;
}
