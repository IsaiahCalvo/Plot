import { inflateSync } from "node:zlib";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderIssuePdf } from "../src/document/index.ts";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";

/**
 * An issued page is the customer's drawing. It never names the tool that made it ("Plot lands
 * each door's contact…", Calvary page 14, 2026-11-09). Words for the designer (tips, warnings,
 * the Issue box) may; words that print may not.
 */

const TOOL_TALK = /\bPlot(?:'s)?\b/;

/** The files whose strings print as notes on a Sheet. A new file of printed notes goes on this list. */
const PRINTED_NOTE_FILES = ["src/document/panel-layout/notes.ts", "src/document/general-notes.ts", "src/document/print-notes.ts"];

/** The string literals of a source file, comments left out. */
function literals(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  return [...code.matchAll(/"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g)].map((match) => match[0]);
}

/** The page content streams of a PDF (the ones that show text), inflated. */
function contentStreams(bytes: Uint8Array): string[] {
  const text = Buffer.from(bytes).toString("latin1");
  return [...text.matchAll(/stream\r?\n([\s\S]*?)endstream/g)].flatMap((match) => {
    const raw = Buffer.from(match[1]!, "latin1");
    let out: string;
    try {
      out = inflateSync(raw).toString("latin1");
    } catch {
      out = raw.toString("latin1");
    }
    return /\bT[jJ]\b/.test(out) && /\bBT\b/.test(out) ? [out] : [];
  });
}

/** The words a page content stream shows: the strings of its Tj and TJ operators. */
function shownWords(stream: string): string {
  return [...stream.matchAll(/\((?:[^()\\]|\\.)*\)/g)].map((match) => match[0].slice(1, -1)).join("");
}

describe("printed pages never name the tool", () => {
  it("keeps the tool's name out of every note that prints", () => {
    for (const file of PRINTED_NOTE_FILES) {
      const hits = literals(readFileSync(file, "utf8")).filter((text) => TOOL_TALK.test(text));
      expect(hits, `${file} prints words that name the tool`).toEqual([]);
    }
  });

  it("issues the Sample School with no page that says Plot", async () => {
    const school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    // The demo floor plan is the architect's page, placed under the Sheet; its own caption is not Plot's words.
    const words = contentStreams(await renderIssuePdf(school)).map(shownWords).join("\n").replaceAll("Sample drawing for trying Plot.", "");
    expect(words).toContain("Drawing List");
    const at = words.search(TOOL_TALK);
    expect(at < 0 ? "" : words.slice(Math.max(0, at - 60), at + 60)).toBe("");
    // Section letters are how the designer finds a page; the customer reads its name ("the Panel Layouts").
    const sheets = words.search(/\b[A-Z] Sheets?\b/);
    expect(sheets < 0 ? "" : words.slice(Math.max(0, sheets - 60), sheets + 60)).toBe("");
  }, 120000);
});
