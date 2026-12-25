import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import { applyAction, type PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { lockCount, lockOutHtml, printPromptFrom, renderPrintDialogHtml, typedRange, type PrintPrompt } from "../src/sheet/print-ui.ts";

// UI audit 39 (docs/ui/audit-ui/ROUND-39.md).
let school: PlotDocument;
let prompt: PrintPrompt;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
  prompt = printPromptFrom(school);
}, 120_000);

/** The words under the dialog's body, beside Cancel and Issue PDF. */
function preview(patch: Partial<PrintPrompt>): string {
  const html = renderPrintDialogHtml({ ...prompt, ...patch });
  return /data-print-preview>([^<]*)</.exec(html)?.[1] ?? "";
}

describe("the phone's File drawer closes when a dialog opens from it (UI audit 39)", () => {
  const main = readFileSync("src/main.ts", "utf8");
  const body = (name: string): string => {
    const at = main.indexOf(`function ${name}(`);
    return main.slice(at, main.indexOf("\n}\n", at));
  };
  it("Issue, New Project and Open another job each close it, as About already did", () => {
    for (const name of ["openPrintPrompt", "openCreateDialog", "openPlotsDialog"]) expect(body(name)).toContain("closePhoneDrawer()");
    expect(readFileSync("src/shell/about.ts", "utf8")).toContain("closePhoneDrawer()");
  });
});

describe("a page range names its Sheets (UI audit 39)", () => {
  it("carries each page's drawing number in set order", () => {
    expect(prompt.numbers?.length).toBe(prompt.pageCount);
    expect(prompt.numbers?.[0]).toBe("A01");
    expect(prompt.numbers?.[2]).toBe("A03");
  });

  it("names one page, or the first and last, ahead of the count", () => {
    expect(preview({ kind: "range", from: "3", to: "3" })).toBe("A03: 1 Page on 11x17.");
    const last = prompt.numbers![prompt.pageCount - 1];
    expect(preview({ kind: "range", from: "1", to: String(prompt.pageCount) })).toBe(`A01 to ${last}: ${prompt.pageCount} Pages on 11x17.`);
    expect(preview({ kind: "all" })).toBe(`${prompt.pageCount} Pages on 11x17 in one PDF.`);
  });

  it("says what to type when Issue would refuse the range", () => {
    const n = prompt.pageCount;
    expect(preview({ kind: "range", from: "", to: "3" })).toBe(`Type pages from 1 to ${n}.`);
    expect(preview({ kind: "range", from: "40", to: "40" })).toBe(`Type pages from 1 to ${n}.`);
    expect(preview({ kind: "range", from: "1", to: String(n + 1) })).toBe(`Type pages from 1 to ${n}.`);
    expect(preview({ kind: "range", from: "5", to: "2" })).toBe("Type the lower page first.");
    expect(typedRange({ from: "2", to: "4", pageCount: n })).toEqual({ from: 2, to: 4 });
  });

  it("puts the numbers and lockable pages on the dialog for the live preview", () => {
    const html = renderPrintDialogHtml(prompt);
    expect(html).toContain(`data-page-numbers="${prompt.numbers!.join(" ")}"`);
    expect(/data-lockable-at="([01]+)"/.exec(html)?.[1]?.length).toBe(prompt.pageCount);
  });
});

describe("Lock counts only the pages in the range (UI audit 39)", () => {
  it("counts the range's own lockable pages, and the whole set's otherwise", () => {
    const at = prompt.lockableAt!;
    const page = at.findIndex(Boolean) + 1;
    expect(lockCount({ ...prompt, kind: "range", from: String(page), to: String(page) })).toBe(1);
    expect(lockCount({ ...prompt, kind: "all" })).toBe(prompt.lockable);
    expect(lockCount({ ...prompt, kind: "range", from: "5", to: "2" })).toBe(prompt.lockable);
  });

  it("says one page goes out, and hides the row when the range has none to lock", () => {
    const page = prompt.lockableAt!.findIndex(Boolean) + 1;
    // Reworded in polish 5 (test/polish-5-issue-words.test.ts). What this audit asked for stays pinned:
    // one page reads as one page with no count, and many carry the range's own count.
    expect(lockOutHtml({ ...prompt, kind: "range", from: String(page), to: String(page) })).toContain("Lock the page made by Plot in this PDF");
    expect(lockOutHtml({ ...prompt, kind: "all" })).toContain(`Lock the ${prompt.lockable} pages made by Plot in this PDF`);
    const none = prompt.lockableAt!.findIndex((on) => !on) + 1;
    if (none > 0) expect(lockOutHtml({ ...prompt, kind: "range", from: String(none), to: String(none) })).toMatch(/class="print-lock-out" hidden/);
  });

  it("leaves the row out when no page in the set can lock", () => {
    const empty = printPromptFrom(applyAction({ document: school, action: { type: "setSheetInSet", sheetId: "B2", inSet: false } }));
    expect(lockOutHtml({ ...empty, lockable: 0 })).toBe("");
  });
});
