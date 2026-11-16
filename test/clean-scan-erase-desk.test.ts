// The desk's Erase colors box reads colors as the command line's --erase-color does.
import { describe, expect, it } from "vitest";
import { eraseFromWords } from "../src/sheet/clean-scan-erase.ts";

describe("Erase colors on the desk", () => {
  it("reads hex colors split by commas or spaces, with or without #", () => {
    expect(eraseFromWords("ff0000, #00A0FF f00", "")).toEqual({ erase: { colors: ["#ff0000", "#00a0ff"], tolerance: 60 } });
    expect(eraseFromWords("ff0000", "90")).toEqual({ erase: { colors: ["#ff0000"], tolerance: 90 } });
  });

  it("takes erasing off when blank or none", () => {
    expect(eraseFromWords("", "60")).toEqual({ erase: null });
    expect(eraseFromWords(" none ", "60")).toEqual({ erase: null });
  });

  it("names a word that is not a color, and a tolerance out of range", () => {
    expect(eraseFromWords("red, 00a0ff", "")).toEqual({ error: '"red" is not a color. Type hex colors, like ff0000, 00a0ff.' });
    expect(eraseFromWords("ff0000", "300")).toEqual({ error: "Type a tolerance from 0 to 255." });
    expect(eraseFromWords("ff0000", "lots")).toEqual({ error: "Type a tolerance from 0 to 255." });
  });
});
