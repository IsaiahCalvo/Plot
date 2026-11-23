import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { laborEstimate, rateRows } from "../document/labor/estimate.ts";
import { laborDelimited, laborFileName, laborXlsx } from "../document/labor/export.ts";
import { LABOR_RATES_FILE, laborTable } from "../document/labor/rates.ts";
import { ArgsError, arg, bool, flag } from "./args.ts";
import { read, type Command, type Ctx } from "./command-types.ts";
import { openJob } from "./session.ts";

/**
 * `plot labor show|export|rates`: the labor estimate from EDC's own calculators (docs/research/labor-rates.md).
 * The rates are one table (src/document/labor/rates.ts); a `plot-labor-rates.json` in the jobs root changes any of
 * them for the company. Labor never prints on a drawing Sheet: it is an export, beside the Bill of Materials.
 */

function tableOf(ctx: Ctx) {
  const file = path.join(ctx.root, LABOR_RATES_FILE);
  if (!existsSync(file)) return { ...laborTable(), file: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new ArgsError(`${LABOR_RATES_FILE} is not JSON Plot can read: ${error instanceof Error ? error.message : String(error)}`);
  }
  return { ...laborTable(parsed), file };
}

/** What the company file changed, and what it could not use. */
function fileNote(made: ReturnType<typeof tableOf>) {
  if (!made.file) return {};
  return { ratesFile: made.file, ratesChanged: made.changed, ...(made.problems.length ? { ratesProblems: made.problems } : {}) };
}

export const LABOR_COMMANDS: Command[] = [
  {
    name: "labor show",
    usage: "plot labor show <job> [--devices]",
    summary: "The job's labor estimate from EDC's own calculators: hours and dollars for each task, with the Devices and head-end boxes it counts, by system and in all. Items no calculator covers are listed under noRate, never guessed. --devices adds the hours for each Device. Nothing prints on a Sheet.",
    run: (ctx, args) => {
      const made = tableOf(ctx);
      return read(ctx, args, (doc) => {
        const { byDevice, ...estimate } = laborEstimate(doc, made.table);
        return { ...estimate, ...(bool(args, "devices") ? { byDevice } : {}), ...fileNote(made) };
      });
    },
  },
  {
    name: "labor export",
    usage: "plot labor export <job> [--out labor.xlsx|labor.csv|labor.tsv]",
    summary: "Write the labor estimate to a file, named like the schedule exports (\"<job> Labor Estimate.xlsx\"): an Excel book with the Labor lines, the hours by Device and the rates used, or the Labor lines alone as .csv or .tsv.",
    run: (ctx, args) => {
      const made = tableOf(ctx);
      const job = openJob(ctx.root, arg(args, 0, "the job: a job folder or Folder/File.plt"));
      const out = path.resolve(flag(args, "out") ?? laborFileName(job.document.project.name));
      const estimate = laborEstimate(job.document, made.table);
      if (/\.csv$/i.test(out)) writeFileSync(out, laborDelimited(estimate, ","));
      else if (/\.(tsv|txt)$/i.test(out)) writeFileSync(out, laborDelimited(estimate, "\t"));
      else if (/\.xlsx$/i.test(out)) writeFileSync(out, laborXlsx(estimate, made.table));
      else throw new ArgsError("Plot writes the labor estimate as .xlsx, .csv or .tsv.");
      return { file: out, hours: estimate.hours, dollars: estimate.dollars, lines: estimate.lines.length, noRate: estimate.noRate.length, ...fileNote(made) };
    },
  },
  {
    name: "labor rates",
    usage: "plot labor rates [<job>]",
    summary: `Every labor rate Plot counts: its task, hours or dollars, crew and dollars an hour, and the calculator sheet and cell it comes from. A ${LABOR_RATES_FILE} in the jobs root changes them: {"rates": {"ipro.indoor": {"hours": 1.5}}, "crews": {"ipro": 160}}.`,
    run: (ctx) => {
      const made = tableOf(ctx);
      return { rates: rateRows(made.table), ...fileNote(made) };
    },
  },
];
