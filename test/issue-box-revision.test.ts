import { describe, expect, it } from "vitest";
import { noRevisionFact, setWarningText } from "../src/document/issue-checks.ts";

describe("Sheets on no recorded revision", () => {
  it("gives the desk the fact alone, and the CLI the command", () => {
    expect(noRevisionFact(["C01", "G02"])).toBe("C01, G02 are on no recorded revision, so the Drawing List prints no X for them.");
    expect(noRevisionFact(["C01"])).toBe("C01 is on no recorded revision, so the Drawing List prints no X for it.");
    const cli = setWarningText({ kind: "noRevision", revision: "0", numbers: ["C01", "G02"] });
    expect(cli).toContain("plot front revision <job> --edit 0 --put-in C01,G02");
    expect(noRevisionFact(["C01", "G02"])).not.toContain("plot ");
  });
});
