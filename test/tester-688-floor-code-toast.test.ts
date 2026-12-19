import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { floorChangeMessage, parseFloor } from "../src/document/floor-label.ts";

// #688: "Mezzanine" typed into Floor became M1 with no note. The note was built
// (floorChangeMessage) but main.ts's toastWorthy kept every "Saved ..." quiet.
const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
const start = main.indexOf("function toastWorthy(");
const body = main.slice(start, main.indexOf("\nfunction ", start + 1));
// The function is plain JavaScript once its two type notes are gone.
const toastWorthy = new Function(
  `${body.replace("(message: string, kind: \"ok\" | \"error\"): boolean", "(message, kind)")}; return toastWorthy;`,
)() as (message: string, kind: "ok" | "error") => boolean;

describe("#688 floor code note shows", () => {
  it("toasts a floor word saved under a code", () => {
    for (const word of ["Mezzanine", "Roof", "Basement"]) {
      expect(toastWorthy(floorChangeMessage(word, parseFloor(word)!), "ok")).toBe(true);
    }
  });

  it("keeps the routine Saved and Floor changed words quiet", () => {
    expect(toastWorthy("Saved", "ok")).toBe(false);
    expect(toastWorthy(floorChangeMessage("M1", parseFloor("M1")!), "ok")).toBe(false);
    expect(toastWorthy("Saved the job", "ok")).toBe(false);
  });
});
