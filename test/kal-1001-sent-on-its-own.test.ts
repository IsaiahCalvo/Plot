import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { renderLandingDeskHtml } from "../src/sheet/chrome-ui.ts";

const pdf = async () => {
  const made = await PDFDocument.create();
  made.addPage([612, 792]);
  return made.save();
};

async function names(jobs: ReadonlyArray<{ suiteJobId: string; name: string } | undefined>): Promise<string[]> {
  const file = await pdf();
  const pages = jobs.map((job, index) => ({ pageId: `P${index}`, file: `pages/${index}.pdf`, title: "Floor 1", ...(job ? { job } : {}) }));
  const bytes = zipSync({
    "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", sourceApp: "walkthru", job: { suiteJobId: "all", name: "Harbor" }, pages, items: [], annotations: [] })),
    ...Object.fromEntries(pages.map((page) => [page.file, file])),
  });
  const plan = await planWalkImport(newProjectDocument({ name: "Harbor" }), readWalkFile(bytes));
  return plan.pages.map((page) => page.title);
}

describe("a file sent on its own, or with its whole project (KAL-1001)", () => {
  it("names each page after its document only when several came together", async () => {
    expect(await names([{ suiteJobId: "a", name: "East wing" }, { suiteJobId: "b", name: "West wing" }])).toEqual(["East wing, Floor 1", "West wing, Floor 1"]);
    expect(await names([{ suiteJobId: "a", name: "East wing" }])).toEqual(["Floor 1"]);
    expect(await names([undefined])).toEqual(["Floor 1"]);
  });

  it("says over the documents that a file is waiting, or that you need to sign in", () => {
    const desk = (more: object) => renderLandingDeskHtml({ plots: [], loading: false, destination: "documents", ...more } as unknown as Parameters<typeof renderLandingDeskHtml>[0]);
    expect(desk({ transferToReview: true })).toMatch(/A file sent to Plot is ready to open\.<\/span><button[^>]*data-review-suite-transfer/);
    expect(desk({ transferSignIn: true })).toMatch(/Sign in to open the file you sent to Plot\.<\/span><button[^>]*data-suite-sign-in/);
    expect(desk({})).not.toContain("data-review-suite-transfer");
  });

  it("puts a Plot job that comes back on the job it came from, not in a second copy", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toMatch(/if \(!sent \|\| sent\.transfer\.projectId === null\) \{[\s\S]{0,140}if \(await openPlotReturn\([\s\S]{0,260}if \(await openSameWalk\(walk, isCurrent, finish\)\) return;/);
    // A walk that was canceled, or not saved, is still waiting (KAL-1005).
    expect(main).toMatch(/if \(await landWalk\(plan, source, before, match\.path, replan\)\) finish\(\);/);
  });
});
