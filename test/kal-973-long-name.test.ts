import { describe, expect, it } from "vitest";
import { assertSafeRelativeName, plotFileName } from "../src/document/jobs-root.ts";
import { draftPdfName, issuedPdfName } from "../src/document/print.ts";
import { copyName } from "../src/shell/save-guard.ts";

/** KAL-973: a Project named with all 80 letters Plot allows was written once, then every later save was refused. */
describe("a job with the longest name Plot allows", () => {
  const longest = "W".repeat(80);

  it("saves again under the file name Plot gave it, and so do its PDFs", () => {
    for (const file of [plotFileName(longest), issuedPdfName(longest, "12"), issuedPdfName(longest, null), draftPdfName(longest, "B1")]) {
      expect(assertSafeRelativeName(file, "File name")).toBe(file);
    }
  });

  it("still holds the job's own name to 80 letters, and refuses what Windows refuses", () => {
    expect(() => plotFileName(`${longest}W`)).toThrow(/Keep it to 80 characters/);
    expect(() => assertSafeRelativeName(`${longest}W`, "Job folder")).toThrow(/Keep it to 80 characters/);
    expect(() => assertSafeRelativeName(`${longest}${longest}.plt`, "File name")).toThrow(/too long/);
    expect(() => assertSafeRelativeName("../x.plt", "File name")).toThrow(/can.t use/);
    expect(() => assertSafeRelativeName("con.plt", "File name")).toThrow(/CON/);
  });

  it("keeps my copy under a name that saves", () => {
    const at = new Date(2026, 11, 22, 5, 1);
    expect(copyName("Lincoln MS.plt", at)).toBe("Lincoln MS (my copy 2026-12-22 05.01).plt");
    const long = copyName(`${longest}.plt`, at);
    expect(long).toMatch(/W \(my copy 2026-12-22 05\.01\)\.plt$/);
    expect(assertSafeRelativeName(long, "File name")).toBe(long);
  });
});
