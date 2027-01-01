import { afterEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { FILE, JOB, useJob } from "./agent-cli-kit.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { renderSchedulesListHtml } from "../src/sheet/schedule-ui.ts";
import { tableData } from "../src/document/tables/index.ts";
import { parseScheduleView } from "../src/document/schedule.ts";
import { helpText, runCommand } from "../src/agent/commands.ts";
import { isNightly, setNightlyForRun } from "../src/document/nightly.ts";
import { applyLaborAction, parseJobLabor } from "../src/document/labor/job.ts";
import { defaultCalculators } from "../src/document/labor/calculators.ts";

/**
 * Plot Nightly (docs/suite/plot-nightly.md): labor is built for Eastern DataComm, so it shows only with Nightly on.
 * Off, Plot has no labor command and no labor word. On, a job picks its calculators and keeps its own rates.
 */

const { ok, fails, root } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "i-PRO WV-S22500-V3L", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,5");
});

afterEach(() => void setNightlyForRun(null));

type Line = { rate: string; hours: number | null; dollars: number; calculator: string };
const byRate = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("Plot Nightly off", () => {
  it("has no labor command and no labor word in help", async () => {
    setNightlyForRun(false);
    expect(isNightly()).toBe(false);
    expect((await fails("labor", "show", JOB)).error).toMatch(/Plot has no command "labor show"/);
    expect(helpText()).not.toMatch(/labor/i);
    expect((await fails("act", JOB, "--action", '{"type":"setLabor","calculators":["access"]}')).error).toMatch(/only in Plot Nightly/);
  });

  it("turns on for one command with --nightly, and back off after", async () => {
    setNightlyForRun(false);
    const reply = await runCommand(root(), ["labor", "show", JOB, "--nightly"]);
    expect(reply.ok).toBe(true);
    expect(isNightly()).toBe(false);
    expect(helpText(undefined, true)).toMatch(/plot labor show/);
  });
});

describe("Plot Nightly on: calculators and the job's own rates", () => {
  it("starts with the calculators the job uses, and an off calculator's items show under noRate", async () => {
    setNightlyForRun(true);
    const listed = await ok("labor", "calculators", JOB);
    expect(listed.picked).toBe(false);
    expect(listed.calculators.filter((item: { on: boolean }) => item.on).map((item: { id: string }) => item.id)).toEqual(["access", "ipro"]);
    await ok("labor", "calculators", JOB, "--use", "access");
    const result = await ok("labor", "show", JOB);
    expect(result.calculators).toEqual(["access"]);
    expect(byRate(result)["ipro.indoor"]).toBeUndefined();
    expect(result.noRate).toContainEqual(expect.objectContaining({ item: "Indoor camera, mount and focus", devices: ["C-1-01"], why: "The i-PRO Video Calculator is off for this job." }));
    await ok("labor", "calculators", JOB, "--default");
    expect((await ok("labor", "show", JOB)).calculators).toEqual(["access", "ipro"]);
    expect((await fails("labor", "calculators", JOB, "--use", "bogen")).error).toMatch(/no calculator "bogen"/);
  });

  it("keeps a rate changed for the job in the job file, and saves it to the company table", async () => {
    setNightlyForRun(true);
    await ok("labor", "set", JOB, "--rate", "ipro.indoor", "--hours", "1.5");
    await ok("labor", "set", JOB, "--crew", "ipro", "--perHour", "160");
    const line = byRate(await ok("labor", "show", JOB))["ipro.indoor"]!;
    expect(line).toMatchObject({ hours: 1.5, dollars: 240 });
    const saved = await ok("labor", "save", JOB);
    expect(JSON.parse(readFileSync(path.join(root(), "plot-labor-rates.json"), "utf8"))).toEqual({ rates: { "ipro.indoor": { hours: 1.5 } }, crews: { ipro: 160 } });
    expect(saved.rates).toBe(1);
    await ok("labor", "set", JOB, "--rate", "ipro.indoor", "--clear");
    expect(byRate(await ok("labor", "show", JOB))["ipro.indoor"]?.hours).toBe(1.5);
    expect((await fails("labor", "set", JOB, "--rate", "ipro.nope", "--hours", "1")).error).toMatch(/No rate is "ipro.nope"/);
  });
});

describe("the job's labor in the file", () => {
  it("drops what Plot can't use and keeps dollars-only lines in dollars", () => {
    expect(parseJobLabor({ calculators: ["lens", "x"], rates: { "ac.pm.verkada": { hours: 2 }, "ac.closet": { hours: 2 } }, crews: { ipro: -1 } })).toEqual({ calculators: ["lens"], rates: { "ac.closet": { hours: 2 } } });
    expect(parseJobLabor({})).toBeUndefined();
    expect(applyLaborAction({ rates: { "ac.closet": { hours: 2 } } }, { type: "setLabor", rates: { "ac.closet": null } })).toBeUndefined();
  });

  it("defaults to the calculators the Systems name", () => {
    expect(defaultCalculators(new Set(), "Access Control, Nyquist Paging")).toEqual(["access", "nyquist"]);
  });
});

describe("the Labor card in the desk", () => {
  it("is in the Schedules list only with Nightly on, and a saved Labor view opens closed with it off", () => {
    const doc = readPlot(path.join(root(), FILE)).document;
    setNightlyForRun(false);
    expect(renderSchedulesListHtml({ document: doc, open: null })).not.toMatch(/labor/i);
    expect(parseScheduleView("labor")).toBeNull();
    setNightlyForRun(true);
    expect(renderSchedulesListHtml({ document: doc, open: null })).toMatch(/data-open-schedule="labor"/);
    expect(parseScheduleView("labor")).toBe("labor");
  });

  it("marks a value the job changed from the calculator's, and only takes typing where it can", async () => {
    setNightlyForRun(true);
    await ok("labor", "set", JOB, "--rate", "ipro.indoor", "--hours", "1.25");
    const data = tableData(readPlot(path.join(root(), FILE)).document, "labor");
    const row = data.rows.find((item) => item.key === "ipro|ipro.indoor")!;
    expect(row.cells[data.columns.findIndex((column) => column.key === "hoursEach")]).toBe("1.25");
    expect(row.overridden).toEqual(["hoursEach"]);
    expect(row.locked).toEqual(["dollarsEach"]);
    expect(data.rows.find((item) => item.key === "access|ac.door.new")?.overridden).toBeUndefined();
    expect(data.total?.[0]).toBe("Total");
  });
});
