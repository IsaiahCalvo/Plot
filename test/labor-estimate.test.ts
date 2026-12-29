import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { lockRateOf } from "../src/document/labor/estimate.ts";
import { LABOR_RATES, laborTable } from "../src/document/labor/rates.ts";
import { setNightlyForRun } from "../src/document/nightly.ts";

/**
 * `plot labor show|export|rates`: hours from EDC's own calculators (docs/research/labor-rates.md), blind test set 2
 * (KAL-612): 02 OneKey and 04 Drinq Linq lost 20 points because Plot gave no labor.
 */

const { ok, fails, root, revision } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  await cli.ok("device", "add", JOB, "--block", "i-PRO WV-S22500-V3L", "--sheet", "B01", "--at", "5,5");
  await cli.ok("device", "add", JOB, "--block", "i-PRO WV-S25500-V3LN", "--sheet", "B01", "--at", "9,5");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "12,5");
  await cli.ok("device", "set", JOB, "CR-1-01", "--typical", "A6", "--cableLength", "85", "--location", "Exterior door");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "16,5");
  await cli.ok("device", "status", JOB, "CR-1-02", "replace", "--keep", "lock,contact,rex,cable");
  // A WAP now takes the Copper Calculator's drop and EDC's hang hours (Trenton McKnight book, fix 176); owner OK 2026-12-02.
  await cli.ok("device", "add", JOB, "--block", "VS", "--sheet", "B01", "--at", "14,5");
});

// Labor is Plot Nightly only (docs/suite/plot-nightly.md); test/labor-nightly.test.ts covers it off.
beforeAll(() => void setNightlyForRun(true));
afterAll(() => void setNightlyForRun(null));

type Line = { rate: string; qty: number; hours: number | null; dollars: number; devices: string[] };
const lines = (result: { lines: Line[] }) => Object.fromEntries(result.lines.map((line) => [line.rate, line]));

describe("plot labor show", () => {
  it("counts each i-PRO camera, cable run, the NVR and the VMS at the CORP PRICE sheet's hours", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ipro.indoor"]).toMatchObject({ qty: 1, hours: 1, devices: ["C-1-01"] });
    expect(by["ipro.outdoor"]).toMatchObject({ qty: 1, hours: 2, devices: ["C-1-02"] });
    expect(by["ipro.run"]).toMatchObject({ qty: 2, hours: 4 });
    expect(by["ipro.vms"]).toMatchObject({ qty: 1, hours: 8, dollars: 1200 });
  });

  it("sums a new door row by row as the access calculator does, and a retrofit door that keeps its lock and wiring", async () => {
    const by = lines(await ok("labor", "show", JOB));
    expect(by["ac.door.new"]?.devices).toEqual(["CR-1-01"]);
    expect(by["ac.reader.new"]?.devices).toEqual(["CR-1-01"]);
    expect(by["ac.reader.upgrade"]?.devices).toEqual(["CR-1-02"]);
    expect(by["ac.side.exterior"]?.devices).toEqual(["CR-1-01"]);
    expect(by["ac.side.interior"]?.devices).toEqual(["CR-1-02"]);
    // 85 ft of new cable is the calculator's "Normal <100FT"; the kept door pulls no new wire.
    expect(by["ac.wire.new"]?.devices).toEqual(["CR-1-01"]);
    expect(by["ac.wire.normal"]?.devices).toEqual(["CR-1-01"]);
    expect(by["ac.system.new"]).toMatchObject({ qty: 2, hours: 0.3 });
    expect(by["ac.training"]).toMatchObject({ qty: 1, hours: 6, dollars: 900 });
    // Set-up and project management are dollars in EDC's calculator: $112.50 a door plus $375, and $40 a door.
    expect(by["ac.setup.verkada.door"]).toMatchObject({ qty: 2, hours: null, dollars: 225 });
    expect(by["ac.setup.verkada.job"]?.dollars).toBe(375);
    expect(by["ac.pm.verkada"]?.dollars).toBe(80);
  });

  it("gives a lock by others no hours and says so; an EDC strike takes the recessed strike's 3 hours", async () => {
    const before = await ok("labor", "show", JOB);
    expect(lines(before)["ac.lock.recessed"]).toBeUndefined();
    expect(before.notes.join(" ")).toMatch(/lock is by others, so it adds no hours: CR-1-01/);
    await ok("typical", "edit", JOB, "A6", "--patch", '{"parts":[{"key":4,"byOthers":false}]}');
    expect(lines(await ok("labor", "show", JOB))["ac.lock.recessed"]).toMatchObject({ qty: 1, hours: 3, devices: ["CR-1-01"] });
  });

  it("lists what no calculator covers under noRate, never guessing hours", async () => {
    const result = await ok("labor", "show", JOB);
    expect(result.noRate).toEqual([expect.objectContaining({ item: "VS", qty: 1, devices: ["VS-1-01"] })]);
    expect(result.lines.some((line: Line) => line.devices.includes("VS-1-01"))).toBe(false);
  });

  it("adds each Device's hours with --devices, and the totals add up", async () => {
    const result = await ok("labor", "show", JOB, "--devices");
    expect(result.byDevice.find((row: { device: string }) => row.device === "C-1-02")).toEqual({ device: "C-1-02", system: "Video", hours: 4 });
    const sum = result.lines.reduce((total: number, line: Line) => total + (line.hours ?? 0), 0);
    expect(result.hours).toBeCloseTo(sum, 2);
    expect((await ok("labor", "show", JOB)).byDevice).toBeUndefined();
  });

  it("takes a company's plot-labor-rates.json, and names what it cannot use", async () => {
    writeFileSync(path.join(root(), "plot-labor-rates.json"), JSON.stringify({ rates: { "ipro.indoor": { hours: 1.5 }, "no.such": { hours: 1 } }, crews: { ipro: 160 } }));
    const result = await ok("labor", "show", JOB);
    expect(lines(result)["ipro.indoor"]).toMatchObject({ hours: 1.5, dollars: 240 });
    expect(result.ratesChanged).toEqual(["crew ipro", "ipro.indoor"]);
    expect(result.ratesProblems).toEqual(['No rate is "no.such". plot labor rates lists them.']);
    writeFileSync(path.join(root(), "plot-labor-rates.json"), "{ not json");
    expect((await fails("labor", "show", JOB)).error).toMatch(/plot-labor-rates.json is not JSON/);
  });
});

describe("plot labor export and rates", () => {
  it("writes .csv and .xlsx without changing the job, and refuses another kind of file", async () => {
    const was = revision();
    const csv = path.join(root(), "labor.csv");
    const reply = await ok("labor", "export", JOB, "--out", csv);
    expect(reply).toMatchObject({ file: csv, noRate: 1 });
    const text = readFileSync(csv, "utf8");
    // The mark tells Excel the letters are UTF-8.
    expect(text.split("\n")[0]).toBe("\uFEFFSystem,Task,Qty,Per,Hours Each,Hours,Rate ($/hr),Dollars Each,Dollars,Devices,Source");
    expect(text).toMatch(/VS,1,each,No rate,No rate/);
    expect(text).toMatch(/Job total/);
    const xlsx = path.join(root(), "labor.xlsx");
    await ok("labor", "export", JOB, "--out", xlsx);
    expect(readFileSync(xlsx).subarray(0, 2).toString()).toBe("PK");
    expect(revision()).toBe(was);
    expect((await fails("labor", "export", JOB, "--out", path.join(root(), "labor.pdf"))).error).toMatch(/\.xlsx, \.csv or \.tsv/);
  });

  it("lists every rate with its calculator cell", async () => {
    const { rates } = await ok("labor", "rates");
    expect(rates).toHaveLength(LABOR_RATES.length);
    expect(rates.find((rate: { rate: string }) => rate.rate === "ipro.vms")).toMatchObject({ hours: 8, dollarsPerHour: 150, source: expect.stringMatching(/CORP PRICE!C7$/) });
    expect(rates.every((rate: { source: string }) => /![A-Z]+\d/.test(rate.source))).toBe(true);
  });
});

describe("the rate table", () => {
  it("reads a lock's kind and words as the calculator's lock rows", () => {
    expect(lockRateOf({ kind: "maglock", label: "Maglock", productId: "" })).toBe("ac.lock.maglock");
    expect(lockRateOf({ kind: "exitDevice", label: "Electrified Exit Device", productId: "" })).toBe("ac.lock.exit");
    expect(lockRateOf({ kind: "strike", label: "Electric Strike", productId: "HES, 9600" })).toBe("ac.lock.rim");
    expect(lockRateOf({ kind: "strike", label: "Electric Strike", productId: "HES, 1006" })).toBe("ac.lock.recessed");
    expect(lockRateOf({ kind: "lock", label: "Electrified Mortise Lock", productId: "" })).toBe("ac.lock.mortise");
    expect(lockRateOf({ kind: "doorOperator", label: "Door Operator", productId: "" })).toBeNull();
  });

  it("keeps hours as hours and dollars as dollars when a company changes them", () => {
    const { table, problems } = laborTable({ rates: { "ac.pm.verkada": { hours: 2 }, "ac.closet": { hours: "3" } } });
    expect(problems).toEqual(['Rate "ac.closet" takes hours as a number.', 'Rate "ac.pm.verkada" takes dollars as a number.']);
    expect(table.rates.find((rate) => rate.id === "ac.closet")?.hours).toBe(1.75);
  });
});
