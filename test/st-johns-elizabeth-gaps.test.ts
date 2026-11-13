// St John's Tenafly (hub job 38) gaps 3 and 4, Elizabeth gym AV (job 39) gap 5, Nov 13.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { lintSpec } from "../src/agent/lint.ts";
import { parseTypicalText } from "../src/document/device-links.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";

const base = () => JSON.parse(readFileSync("test/fixtures/c1-engage-standalone.json", "utf8"));

describe("wiring notes as a plain list", () => {
  it("reads a list or one line as the notes' paragraphs", () => {
    expect(parseWiring({ ...base(), notes: ["One.", "Two."] })?.notes).toEqual({ heading: "Notes", paragraphs: ["One.", "Two."] });
    expect(parseWiring({ ...base(), notes: "Just one." })?.notes).toEqual({ heading: "Notes", paragraphs: ["Just one."] });
    expect(parseWiring(base())?.notes?.heading).toBe("Door Operation");
  });
});

describe("a cable that lands nowhere", () => {
  it("is a wiring error, not a drawing at width NaN", () => {
    const spec = parseWiring({ ...base(), cables: [{ id: "L1", code: "L1", home: "To Panel", conductors: [{ color: "Red", to: [] }, { color: "Black", to: [] }] }] })!;
    expect(lintSpec(spec).errors).toContain('L1 lands nowhere: every conductor\'s "to" list is empty. Land each conductor on a terminal, or give the cable plugTo for a jack');
  });
});

describe("--typical none", () => {
  it("means no Typical, as blank does", () => {
    for (const words of ["none", "None", "--", "-", "N/A", ""]) expect(parseTypicalText(words, [])).toEqual({ kind: "blank" });
  });
});
