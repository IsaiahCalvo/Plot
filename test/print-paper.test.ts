import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, createProject, inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { halfSizeTransform, parsePrintPaper, readPrintPaper } from "../src/document/print-paper.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

/** Riser decision 11: one paper per set. 2026-10-04: 11x17 is the layout size; Arch D prints the same page scaled up. */

/** A two-Sheet job on Arch D: a new Project prints on 11x17, so these tests pick Arch D to compare the two. */
function twoSheetJob() {
  let document = applyAction({ document: createProject({ name: "Half Size" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
  return applyAction({ document, action: { type: "setPrintPaper", paper: "archD" } });
}

/** The same job with the Project's Paper pick on 11x17. */
const onHalf = (document: ReturnType<typeof twoSheetJob>) => applyAction({ document, action: { type: "setPrintPaper", paper: "ansiB" } });

async function firstContent(bytes: Uint8Array): Promise<{ text: string; box: number[] }> {
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  const page = pdf.getPage(0);
  const stream = pdf.context.lookup(page.node.get(PDFName.of("Contents"))) as PDFRawStream;
  const box = page.getMediaBox();
  return { text: new TextDecoder("latin1").decode(stream.getContents()), box: [box.x, box.y, box.width, box.height] };
}

describe("half-size print (11x17)", () => {
  it("fits Arch D on 11x17 landscape with one uniform scale, centered", () => {
    const { scale, tx, ty } = halfSizeTransform();
    expect(scale).toBeCloseTo(792 / 1728, 6);
    expect(2592 * scale + 2 * tx).toBeCloseTo(1224, 6);
    expect(1728 * scale + 2 * ty).toBeCloseTo(792, 6);
    expect(tx).toBeCloseTo(18, 6);
    expect(ty).toBeCloseTo(0, 6);
  });

  it("prints every page at 1224 x 792 pt with the Arch D drawing scaled inside", async () => {
    const document = twoSheetJob();
    const full = await renderIssuePdf(document, { kind: "all" });
    const half = await renderIssuePdf(onHalf(document), { kind: "all" });
    const fullInspect = inspectIssuePdf(full);
    const halfInspect = inspectIssuePdf(half);
    expect(fullInspect.mediaBoxes.every((box) => box.widthIn === 36 && box.heightIn === 24)).toBe(true);
    expect(halfInspect.pageCount).toBe(fullInspect.pageCount);
    expect(halfInspect.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
    // Same words on each page, but the title block's Drawing Size reads 11x17: only the frame changed.
    expect(halfInspect.text).toEqual(fullInspect.text.map((t) => t.replace("Drawing Size Arch D", "Drawing Size 11x17")));
    const a = await firstContent(full);
    const b = await firstContent(half);
    expect(b.box).toEqual([0, 0, 1224, 792]);
    expect(b.text.startsWith("q 0.458333 0 0 0.458333 18 0 cm\n")).toBe(true);
    expect(b.text.trimEnd().endsWith("Q")).toBe(true);
    expect(b.text.length).toBeGreaterThan(a.text.length * 0.9);
  });

  it("does not carry the full-size page twice", async () => {
    const document = twoSheetJob();
    const full = await renderIssuePdf(document, { kind: "all" });
    const half = await renderIssuePdf(onHalf(document), { kind: "all" });
    expect(half.length).toBeLessThan(full.length * 1.1);
  });

  it("makes 11x17 the default for a new Project (2026-10-04)", async () => {
    const fresh = applyAction({ document: createProject({ name: "New" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
    const bytes = await renderIssuePdf(fresh, { kind: "all" });
    expect(inspectIssuePdf(bytes).mediaBoxes[0]).toEqual({ widthIn: 17, heightIn: 11 });
    expect(parsePrintPaper(undefined)).toBe("half");
    expect(parsePrintPaper("nonsense")).toBe("half");
    expect(parsePrintPaper("11x17")).toBe("half");
    expect(readPrintPaper("Letter")).toBeNull();
  });
});

describe("Issue dialog paper", () => {
  it("shows the set's paper and offers no pick of its own (Isaiah, 2026-10-02)", () => {
    const prompt = printPromptFrom(twoSheetJob());
    const archD = renderPrintDialogHtml(prompt);
    expect(archD).toContain('data-print-paper="arch-d"');
    expect(archD).toContain("Arch D, 11x17 scaled up, from the Project panel");
    expect(archD).not.toContain('name="print-paper"');
    expect(archD).toContain("Arch D prints each 11x17 Sheet larger. The title block gives each plan's true scale on Arch D.");
    expect(archD).toContain("2 Sheets on Arch D in one PDF.");
    const half = renderPrintDialogHtml(printPromptFrom(onHalf(twoSheetJob())));
    expect(half).toContain("11x17, from the Project panel");
    expect(half).not.toContain('type="radio" name="print-paper"');
    expect(half).not.toContain("data-print-paper-note");
    expect(half).toContain("2 Sheets on 11x17 in one PDF.");
  });
});

describe("plot job issue --paper", () => {
  it("sets the Project's paper for the whole set, prints on it, and refuses a size Plot does not print", async () => {
    const root = mkdtempSync(path.join(tmpdir(), "plot-paper-"));
    try {
      const run = (...argv: string[]) => runCommand(root, argv);
      expect((await run("job", "new", "Maple", "--name", "Maple School")).ok).toBe(true);
      expect((await run("sheet", "add", "Maple", "--section", "B", "--floor", "1")).ok).toBe(true);
      const reply = await run("job", "issue", "Maple", "--paper", "11x17", "--out", "half.pdf");
      if (!reply.ok) throw new Error(reply.error);
      expect((reply.result as { paper: string }).paper).toBe("11x17");
      const pdf = inspectIssuePdf(readFileSync(path.join(root, (reply.result as { pdf: string }).pdf)));
      expect(pdf.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
      // The pick stays with the job: the next Issue, with no --paper, prints 11x17 too.
      const again = await run("job", "issue", "Maple", "--out", "again.pdf");
      if (!again.ok) throw new Error(again.error);
      expect((again.result as { paper: string }).paper).toBe("11x17");
      const bad = await run("job", "issue", "Maple", "--paper", "letter");
      expect(bad.ok).toBe(false);
      if (!bad.ok) expect(bad.error).toContain("Arch D or 11x17");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("one paper size for the whole set, picked on the Project (Isaiah, 2026-10-02)", () => {
  it("prints every Sheet on the set's paper when the Issue names none, and starts the dialog on it", async () => {
    const doc = applyAction({ document: twoSheetJob(), action: { type: "setPrintPaper", paper: "ansiB" } });
    expect(doc.printPaper).toBe("ansiB");
    expect(inspectIssuePdf(await renderIssuePdf(doc)).mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
    expect(printPromptFrom(doc).paper).toBe("half");
    const back = applyAction({ document: doc, action: { type: "setPrintPaper", paper: "archD" } });
    expect(back).not.toHaveProperty("printPaper");
    expect(printPromptFrom(back).paper).toBe("arch-d");
  });
});
