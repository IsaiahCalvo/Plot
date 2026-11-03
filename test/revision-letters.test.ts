import { describe, expect, it } from "vitest";
import { nextIssueNumber, nextLetter } from "../src/document/revision-actions.ts";

/** Editing walk (2026-11-03): a job issued as Rev A goes on to B, not 0 (ASME Y14.35 letters). */

const issued = (...numbers: string[]) => ({ issues: numbers.map((number, i) => ({ id: `i${i}`, number, date: "", description: "", sheetIds: [] })) as never });

describe("the next revision", () => {
  it("counts numbers as before", () => {
    expect(nextIssueNumber({})).toBe("0");
    expect(nextIssueNumber(issued("0", "1"))).toBe("2");
  });
  it("goes on in letters after a lettered issue", () => {
    expect(nextIssueNumber(issued("A"))).toBe("B");
    expect(nextIssueNumber(issued("0", "A"))).toBe("B");
    expect(nextIssueNumber(issued("A", "0"))).toBe("1");
  });
  it("skips I, O, Q, S, X and Z, and runs on to AA", () => {
    expect(nextLetter("H")).toBe("J");
    expect(nextLetter("N")).toBe("P");
    expect(nextLetter("R")).toBe("T");
    expect(nextLetter("W")).toBe("Y");
    expect(nextLetter("Y")).toBe("AA");
    expect(nextLetter("AY")).toBe("BA");
    expect(nextLetter("I")).toBe("J");
  });
});
