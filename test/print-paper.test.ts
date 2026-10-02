import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { applyAction, createProject, inspectIssuePdf, renderIssuePdf } from "../src/document/index.ts";
import { halfSizeTransform, parsePrintPaper, readPrintPaper } from "../src/document/print-paper.ts";
import { printPromptFrom, renderPrintDialogHtml } from "../src/sheet/print-ui.ts";

/** Riser decision 11: Arch D full size, 11x17 half size, one paper per set. */

function twoSheetJob() {
  let document = applyAction({ document: createProject({ name: "Half Size" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
  document = applyAction({ document, action: { type: "createSheet", section: "B", buildingFloor: 2 } });
  return document;
}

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
    const half = await renderIssuePdf(document, { kind: "all" }, "half");
    const fullInspect = inspectIssuePdf(full);
    const halfInspect = inspectIssuePdf(half);
    expect(fullInspect.mediaBoxes.every((box) => box.widthIn === 36 && box.heightIn === 24)).toBe(true);
    expect(halfInspect.pageCount).toBe(fullInspect.pageCount);
    expect(halfInspect.mediaBoxes.every((box) => box.widthIn === 17 && box.heightIn === 11)).toBe(true);
    // Same words on each page: only the frame changed.
    expect(halfInspect.text).toEqual(fullInspect.text);
    const a = await firstContent(full);
    const b = await firstContent(half);
    expect(b.box).toEqual([0, 0, 1224, 792]);
    expect(b.text.startsWith("q 0.458333 0 0 0.458333 18 0 cm\n")).toBe(true);
    expect(b.text.trimEnd().endsWith("Q")).toBe(true);
    expect(b.text).toContain(a.text);
  });

  it("does not carry the full-size page twice", async () => {
    const document = twoSheetJob();
    const full = await renderIssuePdf(document, { kind: "all" });
    const half = await renderIssuePdf(document, { kind: "all" }, "half");
    expect(half.length).toBeLessThan(full.length * 1.1);
  });

  it("keeps Arch D as the default", async () => {
    const bytes = await renderIssuePdf(twoSheetJob(), { kind: "all" }, "arch-d");
    expect(inspectIssuePdf(bytes).mediaBoxes[0]).toEqual({ widthIn: 36, heightIn: 24 });
    expect(parsePrintPaper(undefined)).toBe("arch-d");
    expect(parsePrintPaper("nonsense")).toBe("arch-d");
    expect(parsePrintPaper("11x17")).toBe("half");
    expect(readPrintPaper("Letter")).toBeNull();
  });
});

describe("Issue dialog paper choice", () => {
  it("starts on Arch D and says what half size does only when picked", () => {
    const prompt = printPromptFrom(twoSheetJob());
    const archD = renderPrintDialogHtml(prompt);
    expect(archD).toMatch(/data-print-paper="arch-d"[^>]*checked/);
    expect(archD).not.toContain("data-print-paper-note");
    expect(archD).toContain("2 Arch D Sheets in one PDF.");
    const half = renderPrintDialogHtml({ ...prompt, paper: "half" });
    expect(half).toMatch(/data-print-paper="half"[^>]*checked/);
    expect(half).toContain("Half size scales each Sheet to fit 11x17. Scales on the drawings no longer read true.");
    expect(half).toContain("2 Sheets at 11x17 half size in one PDF.");
  });
});

describe("plot job issue --paper", () => {
  it("prints the set at 11x17 and refuses a size Plot does not print", async () => {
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
