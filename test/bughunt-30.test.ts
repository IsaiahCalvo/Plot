// Bughunt 30: bughunt 29's left list, then a fresh workflow (docs/ui/build-v4/BUGHUNT-30.md).
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { readXlsxSheet, writeXlsxSheet } from "../src/document/xlsx.ts";
import type { PlotAction, PlotDocument } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { act, planToSheet } from "../scripts/demo/site-job-kit.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { bindRecordToggle, recordHtml, type RecordFields } from "../src/sheet/print-issue-record.ts";

let school: PlotDocument | null = null;
const sample = (): PlotDocument => (school ??= sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

beforeAll(() => {
  sample();
}, 180000);

const warnings = (doc: PlotDocument): string[] => setWarnings(doc as never).map((w) => setWarningText(w as never));

describe("bughunt 30: bughunt 29's left list", { timeout: 60000 }, () => {
  /** IDF 1's tag, centered near a spot on the first floor plan (plan feet). */
  const tagAt = (xFt: number, yFt: number): PlotDocument => {
    const at = planToSheet(sample(), "B1")(xFt, yFt);
    return act(sample(), { type: "placeClosetSpot", closetId: "closet-idf1", sheetId: "B1", at: { xIn: at.xIn - 0.3, yIn: at.yIn - 0.1 } } as PlotAction);
  };

  it("warns when a closet's tag moves away from the end of its home run", () => {
    // The Sample School as it ships: every closet tag sits where its home runs end.
    expect(setWarnings(sample() as never).filter((w) => w.kind === "runEndAway")).toEqual([]);
    // In IDF 110, where the "TO IDF 1" home run ends: nothing to say.
    expect(warnings(tagAt(126, 50)).filter((w) => w.includes("home run to IDF 1"))).toEqual([]);
    // Moved to Classroom 102: the run still ends in IDF 110, and its cables measure to there.
    const moved = warnings(tagAt(45, 16)).filter((w) => w.includes("home run to IDF 1"));
    expect(moved).toHaveLength(1);
    expect(moved[0]).toMatch(/^The home run to IDF 1 on B01 ends \d+ ft from IDF 1's tag, so its cables measure to where the run ends\. Drag the run's end to the tag, or move the tag back\.$/);
  });

  it("gives the warning a Show me that opens the plan", () => {
    const warning = setWarnings(tagAt(45, 16) as never).find((w) => w.kind === "runEndAway");
    expect(warning).toMatchObject({ kind: "runEndAway", sheetId: "B1", closet: "IDF 1" });
  });
});

/** Just enough of the DOM for the Issue dialog's record fields: inputs by attribute, the hint by its text. */
function fakeDialog(html: string) {
  const make = (attr: string, value: string, more: readonly string[] = []) => {
    const attrs = new Set<string>([attr, ...more]);
    const listeners: ((event: { target: unknown }) => void)[] = [];
    const el = {
      value,
      textContent: value,
      hidden: false,
      checked: true,
      dataset: {} as Record<string, string>,
      hasAttribute: (name: string) => attrs.has(name),
      removeAttribute: (name: string) => void attrs.delete(name),
      addEventListener: (_type: string, fn: (event: { target: unknown }) => void) => void listeners.push(fn),
      type(text: string) {
        el.value = text;
        for (const fn of listeners) fn({ target: el });
      },
    };
    return el;
  };
  const valueOf = (attr: string): string => new RegExp(`${attr}[^>]*value="([^"]*)"`).exec(html)?.[1] ?? "";
  const number = make("data-print-rev-number", valueOf("data-print-rev-number"));
  const auto = /data-print-rev-description data-print-rev-auto/.test(html) ? ["data-print-rev-auto"] : [];
  const description = make("data-print-rev-description", valueOf("data-print-rev-description"), auto);
  const hintText = /data-print-rev-hint>([^<]*)</.exec(html)?.[1];
  const hint = hintText === undefined ? null : make("data-print-rev-hint", hintText);
  const byAttr: Record<string, unknown> = { "data-print-rev-number": number, "data-print-rev-description": description, "data-print-rev-hint": hint };
  const root = { querySelector: (selector: string) => byAttr[selector.replace(/^\[|\]$/g, "")] ?? null } as unknown as ParentNode;
  return { root, number, description, hint };
}

describe("bughunt 30: the Issue dialog follows a typed revision number", () => {
  const fields = (over: Partial<RecordFields>): RecordFields => ({ record: true, revNumber: "2", revDate: "10/14/26", revDescription: "Revision 2", revBasis: "", revBy: "", ...over });

  it("names the typed revision in the file name hint and the Description", () => {
    const dialog = fakeDialog(recordHtml(fields({}), ""));
    bindRecordToggle(dialog.root);
    dialog.number.type("3");
    expect(dialog.hint?.textContent).toBe("3");
    expect(dialog.description.value).toBe("Revision 3");
  });

  it("keeps a Description he typed", () => {
    const dialog = fakeDialog(recordHtml(fields({}), ""));
    bindRecordToggle(dialog.root);
    dialog.description.type("Addendum 2 changes");
    dialog.number.type("3");
    expect(dialog.description.value).toBe("Addendum 2 changes");
    expect(dialog.hint?.textContent).toBe("3");
    // A first issue's "Submittal" is his word for it, not a revision number's.
    const first = fakeDialog(recordHtml(fields({ revNumber: "0", revDescription: "Submittal" }), ""));
    bindRecordToggle(first.root);
    first.number.type("A");
    expect(first.description.value).toBe("Submittal");
    expect(first.hint?.textContent).toBe("A");
  });
});

describe("bughunt 30: the job's Excel after Plot renumbers tags", { timeout: 60000 }, () => {
  let root = "";
  beforeAll(() => {
    root = mkdtempSync(path.join(tmpdir(), "plot-bh30-"));
  });
  afterAll(() => rmSync(root, { recursive: true, force: true }));
  const ok = async (...argv: string[]): Promise<any> => {
    const reply = await runCommand(root, argv);
    if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
    return reply.result;
  };
  const docOf = (job: string): PlotDocument => parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
  /** He types an IP on a tag's row in Excel. */
  const typeIp = async (job: string, tag: string, ip: string) => {
    const file = path.join(root, job, `${job} Patching Schedule.xlsx`);
    const rows = await readXlsxSheet(readFileSync(file));
    const at = rows[0]!.indexOf("IP");
    const row = rows.find((cells) => cells[0] === tag)!;
    while (row.length <= at) row.push("");
    row[at] = ip;
    writeFileSync(file, writeXlsxSheet({ sheetName: "Patching Schedule", rows }));
  };

  it("puts an IP typed in Excel on the camera it was typed for after a delete closes the gap", async () => {
    const job = "Gap";
    await ok("job", "new", job, "--name", job);
    await ok("device", "add", job, "--block", "C", "--sheet", "B01", "--at", "4,8", "--at", "8,8", "--at", "12,8", "--at", "16,8");
    const third = docOf(job).devices.find((d) => d.name === "C-1-03")!.id;
    await typeIp(job, "C-1-03", "10.20.0.13");
    // Plot deletes C-1-02 and closes the gap: C-1-03 is now C-1-02. The Excel keeps his IP under C-1-03.
    await ok("device", "delete", job, "C-1-02");
    expect(docOf(job).devices.find((d) => d.id === third)!.name).toBe("C-1-02");
    const reply = await ok("patching", "apply", job);
    // The deleted camera's row is listed, not added back as an Unplaced Device.
    expect(reply.review).toEqual([{ tag: "C-1-02", why: "You deleted this Device in Plot after Plot wrote this file." }]);
    const doc = docOf(job);
    expect(doc.devices.find((d) => d.id === third)!.patch.ip).toBe("10.20.0.13");
    expect(doc.devices.map((d) => d.name).sort()).toEqual(["C-1-01", "C-1-02", "C-1-03"]);
    expect(doc.devices.filter((d) => d.patch.ip).map((d) => d.name)).toEqual(["C-1-02"]);
  });
});
