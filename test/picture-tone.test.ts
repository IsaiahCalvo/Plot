import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PICTURE_TONE_CLASS, pictureToneKey } from "../src/sheet/picture-tone.ts";

const css = readFileSync(path.join(import.meta.dirname, "../src/styles/desk.css"), "utf8");

describe("a picture plan's toned copy (picture-tone.ts)", () => {
  it("keys each picture and each look apart", () => {
    const a = `data:image/jpeg;base64,${"A".repeat(500)}xyz`;
    const b = `data:image/jpeg;base64,${"A".repeat(500)}xyw`;
    expect(pictureToneKey(a, "faded", 0)).toBe(pictureToneKey(a, "faded", 0));
    expect(pictureToneKey(a, "faded", 0)).not.toBe(pictureToneKey(b, "faded", 0));
    expect(pictureToneKey(a, "faded", 0)).not.toBe(pictureToneKey(a, "photo", 0));
    expect(pictureToneKey(a, "faded", 0)).not.toBe(pictureToneKey(a, "faded", 0.2));
  });

  it("hides the picture only while its copy sits right before it, so a lost copy falls back to the filter", () => {
    expect(css).toMatch(new RegExp(`\\.${PICTURE_TONE_CLASS} \\+ \\.underlay-graphic \\{[^}]*opacity: 0 !important;[^}]*filter: none;`));
    // The copy only shows: presses reach the picture on top of it.
    expect(css).toMatch(new RegExp(`\\.${PICTURE_TONE_CLASS} \\{[^}]*pointer-events: none;`));
  });
});
