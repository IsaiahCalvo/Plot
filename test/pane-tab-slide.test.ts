import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tabDirection } from "../src/vendor/survey-feel/mobile/tabSlide.js";

const source = (file: string): string => readFileSync(new URL(file, import.meta.url), "utf8");

describe("the tabs in a left panel's head (KAL-1064)", () => {
  it("bring their content in from the side of the pressed tab", () => {
    const tabs = ["blocks", "libraries", "typicals"];
    expect(tabDirection(tabs, "blocks", "typicals")).toBe(1);
    expect(tabDirection(tabs, "typicals", "libraries")).toBe(-1);
    expect(tabDirection(tabs, "blocks", "blocks")).toBe(0);
  });

  it("all go through the slide", () => {
    expect(source("../src/shell/bind-chrome.ts")).toMatch(/if \(paneTab\) \{[\s\S]{0,200}slidePaneTab\(/);
    expect(source("../src/sheet/library-bind.ts")).toMatch(/slidePaneTab\(\(\) => showTab\(/);
  });
});
