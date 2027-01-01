import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { pageWordsOf, wordsInOps } from "../src/document/page-words.ts";
import { allSheets } from "../src/document/sheet.ts";
import { findInProject } from "../src/sheet/find-search.ts";
import { clearFoundWords, markFoundWords, renderFindMarkHtml, renderPaperFindMarkHtml } from "../src/sheet/find-mark.ts";

/** Search finds the words Plot itself prints on a page, as Survey finds any printed word (KAL-1001). */

function job() {
  return applyAction({ document: createProject({ name: "Maple Grove School" }), action: { type: "createSheet", section: "B", buildingFloor: 1 } });
}

describe("Search over the words Plot prints", () => {
  it("lists a keynote as it prints, and finds it by its printed and its typed words", () => {
    const document = job();
    const note = (words: string) => findInProject(document, words).find((hit) => hit.kind === "note" && hit.text.includes("backbones"));
    const typed = allSheets(document).flatMap((sheet) => sheet.notes?.notes ?? []).find((one) => one.text.includes("{sheet:riser}"));
    expect(typed).toBeDefined();
    const hit = note("backbones");
    expect(hit?.kind === "note" && hit.text).toMatch(/^See (?!\{)/);
    expect(note("sheet:riser")).toEqual(note("backbones"));
  });

  it("finds the job's name in the title block of every page, and rings it inside the paper", async () => {
    const document = job();
    const words = await pageWordsOf(document as never);
    const hits = findInProject(document, "maple grove", 300, new Map(), new Map(), 300, words);
    const pages = new Set(hits.map((hit) => (hit.kind === "page" ? hit.sheetId : "")));
    for (const sheet of allSheets(document)) expect(pages.has(sheet.id), sheet.id).toBe(true);
    const first = hits[0]!;
    if (first.kind !== "page") throw new Error("no page hit");
    expect(first.box.x0).toBeGreaterThan(30);
    expect(first.box.x1).toBeLessThanOrEqual(36);
    expect(first.box.y0).toBeGreaterThanOrEqual(0);
    expect(first.box.y1).toBeLessThanOrEqual(24);
    // The title block reads bottom to top, so its words stand tall.
    expect(first.box.y1 - first.box.y0).toBeGreaterThan(first.box.x1 - first.box.x0);
  });

  it("lists printed words after Devices, and not at all before they are read", async () => {
    const document = applyAction({ document: job(), action: { type: "dropDevice", sheetId: "B1", blockId: "block-c", xIn: 3, yIn: 3 } });
    const tag = document.devices[0]!.name;
    expect(findInProject(document, tag).map((hit) => hit.kind)).toEqual(["device"]);
    const hits = findInProject(document, tag, 300, new Map(), new Map(), 300, await pageWordsOf(document as never));
    expect(hits[0]!.kind).toBe("device");
  });

  it("reads moved, turned and escaped words where they print", () => {
    const words = wordsInOps(["q", "1 0 0 1 72 72 cm", "BT", "/F1 10 Tf", "100 Tz", "0 0 Td", "(Rack \\(IDF\\)) Tj", "ET", "Q", "BT", "/F2 10 Tf", "144 144 Td", "(A\\225B) Tj", "ET"].join("\n"));
    expect(words.map((word) => word.text)).toEqual(["Rack (IDF)", "A•B"]);
    expect(words[0]!.x0).toBeCloseTo(1, 3);
    expect(words[0]!.y1).toBeCloseTo(23 + 2.2 / 72, 3);
    expect(words[1]!.x0).toBeCloseTo(2, 3);
  });

  it("draws one ring: on the paper for printed words, on the plan for plan words", () => {
    const sheet = allSheets(job())[0]!;
    const box = { x0: 34, y0: 2, x1: 34.2, y1: 4 };
    markFoundWords(sheet.id, box, true);
    expect(renderPaperFindMarkHtml({ sheet, pxPerIn: 96 })).toContain("data-find-mark");
    expect(renderFindMarkHtml({ sheet, pxPerIn: 96 })).toBe("");
    markFoundWords(sheet.id, box);
    expect(renderPaperFindMarkHtml({ sheet, pxPerIn: 96 })).toBe("");
    expect(renderFindMarkHtml({ sheet, pxPerIn: 96 })).toContain("data-find-mark");
    clearFoundWords();
  });
});
