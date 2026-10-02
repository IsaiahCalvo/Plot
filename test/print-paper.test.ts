import { describe, expect, it } from "vitest";
import { applyAction, createProject, parsePlot, serializePlot, type PlotDocument } from "../src/document/model.ts";
import { inspectIssuePdf, paperFit, paperName } from "../src/document/pdf-write.ts";
import { renderIssuePdf } from "../src/document/print.ts";

type Action = Parameters<typeof applyAction>[0]["action"];
const act = (document: PlotDocument, action: Action) => applyAction({ document, action });
const job = () => act(act(createProject({ name: "Paper" }), { type: "createSheet", section: "B" }), { type: "createSheet", section: "C" });

describe("one paper size for the whole set (Isaiah, 2026-10-02)", () => {
  it("prints Arch D by default", async () => {
    const pdf = inspectIssuePdf(await renderIssuePdf(job()));
    expect(pdf.mediaBoxes.every((box) => box.widthIn === 36 && box.heightIn === 24)).toBe(true);
    expect(paperName()).toBe("Arch D");
  });

  it("prints every Sheet on 11 x 17, scaled to fit and centered, once the set is set to it", async () => {
    const doc = act(job(), { type: "setPrintPaper", paper: "ansiB" });
    expect(doc.printPaper).toBe("ansiB");
    const pdf = inspectIssuePdf(await renderIssuePdf(doc));
    expect(pdf.pageCount).toBeGreaterThanOrEqual(2);
    expect(pdf.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
    const fit = paperFit("ansiB");
    expect(fit.scale).toBeCloseTo(11 / 24, 6);
    expect(fit.dxPt).toBeCloseTo(18, 6);
    expect(fit.dyPt).toBeCloseTo(0, 6);
    expect(paperName("ansiB")).toBe("11 x 17");
  });

  it("saves, and goes back to Arch D", () => {
    const doc = act(job(), { type: "setPrintPaper", paper: "ansiB" });
    expect(parsePlot(serializePlot(doc)).printPaper).toBe("ansiB");
    const back = act(doc, { type: "setPrintPaper", paper: "archD" });
    expect(back).not.toHaveProperty("printPaper");
    expect(parsePlot(serializePlot(back))).not.toHaveProperty("printPaper");
  });
});
