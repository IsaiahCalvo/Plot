import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
import { resolveRef } from "../src/document/note-refs.ts";
import { allSheets, drawingNumber } from "../src/document/sheet.ts";
import { runCommand } from "../src/agent/commands.ts";
import { saveNewPlot } from "../src/document/files.ts";

/** ClickUp rebuilds, Davion gap 23: {sheet:schedule:cable} names a schedule's first page, and a reference to nothing is said out loud. */

let school: PlotDocument;
beforeAll(() => {
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120_000);

describe("a note reference to a schedule", () => {
  // With no page number it names every page of a schedule that runs over ("K01 through K09", look pass 11: a note
  // that said "See K01" sent the reader to one ninth of the schedule). A one-page schedule still reads as its one number.
  it("finds the schedule's first page by its number, and all its pages with none", () => {
    const first = allSheets(school).find((sheet) => /^schedule:[a-z]+:1$/i.test(sheet.generated?.key ?? ""))!;
    const kind = first.generated!.key.replace(/:1$/, "");
    const number = drawingNumber(first.id);
    expect(resolveRef(school, "sheet", `${kind}:1`)).toMatchObject({ text: number, ok: true });
    const pages = allSheets(school).filter((sheet) => (sheet.generated?.key ?? "").startsWith(`${kind}:`));
    const all = pages.length > 1 ? `${number} through ${drawingNumber(pages.at(-1)!.id)}` : number;
    expect(resolveRef(school, "sheet", kind)).toMatchObject({ text: all, ok: true });
    expect(resolveRef(school, "sheet", "schedule:nothing")).toMatchObject({ text: "the nothing schedule", ok: false });
  });

  it("sheet notes --add replies with what it prints and warns on a reference to nothing", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-note-ref-"));
    try {
      mkdirSync(path.join(root, "School"));
      saveNewPlot({ document: school, path: path.join(root, "School", "School.plt") });
      const plan = allSheets(school).find((sheet) => sheet.kind === "plan")!;
      const reply = await runCommand(root, ["sheet", "notes", "School", drawingNumber(plan.id), "--add", "Zones per {sheet:schedule:nothing}."]);
      if (!reply.ok) throw new Error(reply.error);
      const result = reply.result as { prints?: string; warnings?: string[] };
      expect(result.prints).toBe("Zones per the nothing schedule.");
      expect(result.warnings?.[0]).toMatch(/finds no Sheet/);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }, 60_000);
});
