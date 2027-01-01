import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleSchool } from "../scripts/demo/make-site-jobs.ts";
// One ACP, as these tests were written for (bughunt 36 hung a second in IDF 1).
import { onePanel } from "./sample-one-panel.ts";
import { abbreviationsFor } from "../src/document/front-data.ts";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";
import { singularWord } from "../src/document/riser/riser-words.ts";
import { patchingRowsOf } from "../src/document/patching.ts";
import { patchingPrintCell } from "../src/document/patching-print.ts";

const school = onePanel(sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png")));

describe("the printed set (UI audit 28)", () => {
  it("lists MDF and IDF in the Legend's Abbreviations, since every schedule names the closets", () => {
    const codes = abbreviationsFor(school).map((item) => item.code);
    expect(codes).toContain("MDF");
    expect(codes).toContain("IDF");
  });

  it("names one device in the singular on the riser, as Schneider's 'To AOR Intercom (Typ. of 1)'", () => {
    const heads = buildRiserModel(school).groups.map((group) => group.head);
    expect(heads).toContain("To Card Reader (Typ. of 1):");
    expect(heads).toContain("To Intercom (Typ. of 1):");
    expect(heads).toContain("To Card Readers (Typ. of 5):");
    expect(["Switches", "Doors with PIM", "Glass", "Wireless Access Points"].map(singularWord)).toEqual(["Switch", "Door with PIM", "Glass", "Wireless Access Point"]);
  });

  it("prints a typed closet Location on the Patching Schedule the way its heading does", () => {
    const row = { ...patchingRowsOf(school)[0]!, location: "MDF 120" };
    expect(patchingPrintCell(row, "location", school)).toBe("MDF (120)");
    expect(patchingPrintCell(row, "location")).toBe("MDF 120");
    expect(patchingPrintCell({ ...row, location: "Gymnasium" }, "location", school)).toBe("Gymnasium");
  });
});

describe("the desk (UI audit 28)", () => {
  const css = readFileSync("src/styles/panels.css", "utf8");

  it("draws a note's chip copy on the same line as its number on a phone", () => {
    expect(css).toMatch(/\.is-phone \.nl-text,\s*\.is-phone \.nl-mirror \{\s*padding-block: 14px;/);
  });

  it("sets Issue's lock note like the revision note, and Prints: under the note's words", () => {
    expect(css).toMatch(/\.print-record \.p-note,\s*\.print-lock-out \.p-note \{/);
    expect(css).toMatch(/\.nl-prints \{[^}]*margin: 0 0 var\(--sp-1\) var\(--sp-8\);/);
  });

  it("does not toast an Issue error the open dialog already shows", () => {
    const main = readFileSync("src/main.ts", "utf8");
    expect(main).toMatch(/state\.printPrompt = \{ \.\.\.state\.printPrompt, error: message \};\s*\} else \{\s*setStatus\(message, "error"\);/);
  });
});
