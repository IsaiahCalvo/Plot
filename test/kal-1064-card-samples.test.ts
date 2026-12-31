import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { sampleRim } from "../src/shell/color-popover.ts";

const css = (file: string): string => readFileSync(`src/styles/${file}`, "utf8");
const rule = (text: string, selector: string): string => text.slice(text.indexOf(`${selector} {`)).split("}")[0]!;

describe("small drawings on cards (KAL-1064)", () => {
  it("stand on the card itself, with no white paper behind them", () => {
    expect(rule(css("place-marks.css"), ".pm-stamp")).toContain("background: transparent");
    expect(rule(css("color-picker.css"), ".fs-color-pop .cp-sample svg")).not.toContain("background");
  });

  it("get a thin line round an ink the card would hide, and no other", () => {
    expect(sampleRim("#000000")).toBe("dark");
    expect(sampleRim("#ffffff")).toBe("light");
    expect(sampleRim("#ff0000")).toBeNull();
    expect(sampleRim("#ffd400")).toBeNull();
    expect(sampleRim("mixed")).toBeNull();
  });
});
