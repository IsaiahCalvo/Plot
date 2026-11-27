import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { PlotDocument } from "../document/model.ts";
import { jobCalculators, laborEstimate, rateRows } from "../document/labor/estimate.ts";
import { laborDelimited, laborFileName, laborXlsx } from "../document/labor/export.ts";
import { LABOR_RATES_FILE, laborTable } from "../document/labor/rates.ts";
import { jobLaborTable, mergedCompanyTable } from "../document/labor/job.ts";
import { CALCULATOR_IDS, LABOR_CALCULATORS, isCalculatorId } from "../document/labor/calculators.ts";
import { ArgsError, arg, bool, flag, num } from "./args.ts";
import { read, write, type Command, type Ctx } from "./command-types.ts";
import { openJob } from "./session.ts";

/**
 * `plot labor ...`, Plot Nightly only (docs/suite/plot-nightly.md): the labor estimate from EDC's own calculators
 * (docs/research/labor-rates.md). The calculators' numbers sit under the company table (`plot-labor-rates.json` in
 * the jobs root), which sits under the job's own changes. Labor never prints on a drawing Sheet: it is an export.
 */

function companyRaw(ctx: Ctx): { raw: unknown; file: string | null } {
  const file = path.join(ctx.root, LABOR_RATES_FILE);
  if (!existsSync(file)) return { raw: {}, file: null };
  try {
    return { raw: JSON.parse(readFileSync(file, "utf8")), file };
  } catch (error) {
    throw new ArgsError(`${LABOR_RATES_FILE} is not JSON Plot can read: ${error instanceof Error ? error.message : String(error)}`);
  }
}

/** The table a job counts with, and what the company file changed or could not use. */
function tableFor(ctx: Ctx, doc?: PlotDocument) {
  const company = companyRaw(ctx);
  const made = jobLaborTable(company.raw, doc?.labor);
  const changed = laborTable(company.raw).changed;
  const note = company.file ? { ratesFile: company.file, ratesChanged: changed, ...(made.problems.length ? { ratesProblems: made.problems } : {}) } : {};
  return { table: made.table, note };
}

function calculatorRows(doc: PlotDocument) {
  const on = new Set(jobCalculators(doc));
  return { calculators: LABOR_CALCULATORS.map((item) => ({ id: item.id, name: item.name, on: on.has(item.id) })), picked: Boolean(doc.labor?.calculators) };
}

const JOB = "the job: a job folder or Folder/File.plt";

export const LABOR_COMMANDS: Command[] = [
  {
    name: "labor show",
    usage: "plot labor show <job> [--devices]",
    summary: "Plot Nightly. The job's labor estimate from EDC's own calculators: hours and dollars for each task, with the Devices and head-end boxes it counts, by system and in all. Items no calculator covers, or whose calculator is off, are listed under noRate, never guessed. --devices adds the hours for each Device. Nothing prints on a Sheet.",
    run: (ctx, args) =>
      read(ctx, args, (doc) => {
        const made = tableFor(ctx, doc);
        const { byDevice, ...estimate } = laborEstimate(doc, made.table);
        return { calculators: jobCalculators(doc), ...estimate, ...(bool(args, "devices") ? { byDevice } : {}), ...made.note };
      }),
  },
  {
    name: "labor export",
    usage: "plot labor export <job> [--out labor.xlsx|labor.csv|labor.tsv]",
    summary: "Plot Nightly. Write the labor estimate to a file, named like the schedule exports (\"<job> Labor Estimate.xlsx\") and put beside the job's PLT unless --out names another place: an Excel book with the Labor lines, the hours by Device and the rates used, or the Labor lines alone as .csv or .tsv.",
    run: (ctx, args) => {
      const job = openJob(ctx.root, arg(args, 0, JOB));
      const made = tableFor(ctx, job.document);
      // With no --out it goes beside the PLT, where the job's Patching Schedule and Issue's PDF go (blind test 2
      // round 2: it landed in whatever folder the shell was in).
      const named = flag(args, "out");
      const out = named ? path.resolve(named) : path.join(path.dirname(job.path), laborFileName(job.document.project.name));
      const estimate = laborEstimate(job.document, made.table);
      if (/\.csv$/i.test(out)) writeFileSync(out, laborDelimited(estimate, ","));
      else if (/\.(tsv|txt)$/i.test(out)) writeFileSync(out, laborDelimited(estimate, "\t"));
      else if (/\.xlsx$/i.test(out)) writeFileSync(out, laborXlsx(estimate, made.table));
      else throw new ArgsError("Plot writes the labor estimate as .xlsx, .csv or .tsv.");
      return { file: out, hours: estimate.hours, dollars: estimate.dollars, lines: estimate.lines.length, noRate: estimate.noRate.length, ...made.note };
    },
  },
  {
    name: "labor rates",
    usage: "plot labor rates [<job>]",
    summary: `Plot Nightly. Every labor rate Plot counts: its task, hours or dollars, crew and dollars an hour, and the calculator sheet and cell it comes from. Name a job to see its own rates. A ${LABOR_RATES_FILE} in the jobs root changes them for the company: {"rates": {"ipro.indoor": {"hours": 1.5}}, "crews": {"ipro": 160}}.`,
    run: (ctx, args) => {
      const doc = args.positional[0] ? openJob(ctx.root, args.positional[0]).document : undefined;
      const made = tableFor(ctx, doc);
      return { rates: rateRows(made.table), ...made.note };
    },
  },
  {
    name: "labor calculators",
    usage: "plot labor calculators <job> [--use access,intercom,verkada,ipro,video,nyquist,lens,cabling] [--default]",
    summary: "Plot Nightly. Which EDC calculators the job's labor comes from. Until you pick, Plot turns on the ones the job's Devices use and the ones its Systems name. --use picks them (comma list); --default goes back to Plot's pick. An item whose calculator is off shows under noRate.",
    run: (ctx, args) => {
      const use = flag(args, "use");
      if (use === undefined && !bool(args, "default")) return read(ctx, args, calculatorRows);
      const ids = use === undefined ? null : use.split(",").map((word) => word.trim().toLowerCase()).filter(Boolean);
      const wrong = ids?.filter((id) => !isCalculatorId(id)) ?? [];
      if (wrong.length) throw new ArgsError(`Plot has no calculator "${wrong[0]}". Use: ${CALCULATOR_IDS.join(", ")}.`);
      const calculators = ids ? ids.filter(isCalculatorId) : null;
      return write(ctx, args, [{ type: "setLabor", calculators }], "Pick the labor calculators");
    },
  },
  {
    name: "labor set",
    usage: "plot labor set <job> [--rate ipro.indoor] [--hours 1.5] [--dollars 120] [--crew ipro] [--perHour 160] [--clear]",
    summary: "Plot Nightly. Change one rate or crew for this job only: --rate with --hours (or --dollars for a dollars-only line), or --crew with --perHour (dollars an hour). --clear puts it back to the company table's. plot labor rates lists the ids.",
    run: (ctx, args) => {
      const rate = flag(args, "rate");
      const crew = flag(args, "crew");
      if (!rate && !crew) throw new ArgsError("Name a --rate or a --crew to change.");
      const clear = bool(args, "clear");
      const hours = num(args, "hours");
      const dollars = num(args, "dollars");
      const perHour = num(args, "perHour");
      if (rate && !clear && hours === undefined && dollars === undefined) throw new ArgsError("Give the rate --hours, or --dollars for a dollars-only line.");
      if (crew && !clear && perHour === undefined) throw new ArgsError("Give the crew --perHour: its dollars an hour.");
      const rates = rate ? { [rate]: clear ? null : { ...(hours !== undefined ? { hours } : {}), ...(dollars !== undefined ? { dollars } : {}) } } : undefined;
      const crews = crew ? { [crew]: clear ? null : perHour! } : undefined;
      return write(ctx, args, [{ type: "setLabor", ...(rates ? { rates } : {}), ...(crews ? { crews } : {}) }], "Change the labor");
    },
  },
  {
    name: "labor save",
    usage: "plot labor save <job>",
    summary: `Plot Nightly. Save this job's changed rates and crews to the company table (${LABOR_RATES_FILE} in the jobs root), so later jobs start from them. The job keeps its own values.`,
    run: (ctx, args) => {
      const doc = openJob(ctx.root, arg(args, 0, JOB)).document;
      const merged = mergedCompanyTable(companyRaw(ctx).raw, doc.labor);
      const file = path.join(ctx.root, LABOR_RATES_FILE);
      writeFileSync(file, `${JSON.stringify(merged, null, 2)}\n`);
      return { file, rates: Object.keys(merged.rates).length, crews: Object.keys(merged.crews).length };
    },
  },
];
