import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";
// @ts-expect-error plain .mjs reading rules, no types
import { readSet } from "../scripts/agent-rebuild/read-set.mjs";
// @ts-expect-error plain .mjs reading rules, no types
import { readFacts } from "../scripts/agent-rebuild/read-facts.mjs";

/**
 * The fast half of the slice 20 rebuild proof (`npm run test:rebuild` is the
 * whole one): the Sample School is issued, and the rebuild's reading rules
 * (scripts/agent-rebuild/) read every schedule back off set.pdf. Each fact
 * must agree with the job's own schedule. When a page's layout changes
 * (a centered header, a header that wraps) and the rules miss rows, this
 * fails here in seconds instead of the proof dropping pages (UI audit 13, Left 1).
 */

const JOB = "Sample School";
let root = "";
let facts: any;

type Row = Record<string, string>;

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

/** A schedule's rows as cells, whether it prints flat or in groups. */
async function rowsOf(table: string): Promise<Row[]> {
  const shown = await ok("schedule", "show", JOB, table);
  const rows = Array.isArray(shown.rows) ? shown.rows : (shown.groups ?? []).flatMap((group: { rows: unknown[] }) => group.rows);
  return rows.map((row: { cells?: Row }) => row.cells ?? (row as Row));
}

beforeAll(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-rebuild-read-"));
  const plan = path.join(root, "school-floor-1.pdf");
  execFileSync(process.execPath, ["scripts/demo/make-school-plan.mjs", plan, "ground"]);
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  const doc = sampleSchool(readFileSync(plan), readFileSync("scripts/demo/demo-aerial.png"));
  mkdirSync(path.join(root, JOB));
  saveNewPlot({ document: doc, path: path.join(root, JOB, `${JOB}.plt`) });
  const issued = await ok("job", "issue", JOB);
  const pdf = path.join(root, issued.pdf);
  // The reading rules call `plot` one page at a time and wait; hand them the pages read up front.
  const first = await ok("plan", "text", pdf, "--page", "1");
  const pages = new Map<number, unknown>([[1, first]]);
  for (let page = 2; page <= first.pages; page += 1) pages.set(page, await ok("plan", "text", pdf, "--page", String(page)));
  const plot = (...words: unknown[]) => pages.get(Number(words[words.indexOf("--page") + 1]));
  facts = readFacts(readSet(plot, pdf));
}, 300000);

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("the rebuild's reading rules read the issued set back", () => {
  it("reads every Sheet the job prints off the Drawing List", async () => {
    const printed = (await ok("page", "list", JOB)).pages.filter((page: { printed: boolean }) => page.printed);
    expect(facts.sheets.map((sheet: { number: string }) => sheet.number)).toEqual(printed.map((page: { sheet: string }) => page.sheet));
  });

  it("reads each Patching Schedule row's switch and port under its centered headers", async () => {
    const want = (await rowsOf("patching")).filter((row) => row.Switch || row["Switch port"]);
    expect(want.length).toBeGreaterThan(0);
    const got = new Map(facts.patching.map((row: Row) => [row.Tag, row]));
    for (const row of want) {
      expect(got.get(row.Tag), row.Tag).toMatchObject({ Switch: row.Switch, "Switch port": row["Switch port"], closet: (row.Closet ?? "").split(" (")[0] });
    }
  });

  it("reads each door's point name and Typical Wiring Detail, the header wrapped or not", async () => {
    const want = (await rowsOf("access")).map((row) => [row["Point Name"], row["Typical Wiring Detail"]]);
    expect(want.length).toBeGreaterThan(0);
    expect(facts.doors.map((row: Row) => [row["Point Name"], row["Wiring Detail"]])).toEqual(want);
  });

  it("reads every cable's tag, From, home closet and Pathway", async () => {
    // The rebuild homes a Device by its cable's termination closet and fills home runs by Pathway.
    // Backbone rows (BB-01) run closet to closet, not from a Device: the reader leaves them out.
    const want = (await rowsOf("cable")).filter((row) => !/^BB-\d+$/.test(row["Cable Tag"] ?? "")).map((row) => [row["Cable Tag"], row.From, row["Termination Location"], row.Pathway]);
    expect(facts.cables.map((row: Row) => [row["Cable Tag"], row.From, row["Location 2"] ?? "", row.Pathway ?? ""])).toEqual(want);
  });

  it("reads a row for every camera and every Typical in the Legend", async () => {
    expect(facts.cameras.length).toBe((await rowsOf("camera")).length);
    expect(facts.typicals.length).toBeGreaterThan(0);
    expect(facts.typicals.every((typical: { title: string }) => typical.title)).toBe(true);
  });
});
