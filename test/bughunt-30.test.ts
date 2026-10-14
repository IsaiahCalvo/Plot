// Bughunt 30: bughunt 29's left list, then a fresh workflow (docs/ui/build-v4/BUGHUNT-30.md).
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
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
