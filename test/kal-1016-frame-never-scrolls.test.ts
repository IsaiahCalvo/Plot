import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { inFrame } from "../src/sheet/device-keys.ts";

const css = (name: string) => readFileSync(`src/styles/${name}.css`, "utf8");
const rules = (text: string, selector: string) =>
  [...text.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => m[1]!.replace(/\/\*[\s\S]*?\*\//g, "").trim() === selector).map((m) => m[2]!).join("\n");

/** One Tab on a zoomed plan scrolled the hidden box round it, and every click landed off by that much (KAL-1016). */
describe("the plan's frame crops and never scrolls", () => {
  it.each([["desk", ".viewport-hit"], ["desk", ".paper"], ["enlarged-plans", ".enlarged-plan-clip,\n.enlarged-plan-devices"]])("%s.css %s", (file, selector) => {
    expect(rules(css(file), selector)).toMatch(/overflow: hidden;\s+overflow: clip;/);
  });
  it("Tab stops only on a Device inside the frame", () => {
    const mark = (left: number, top: number) => ({ getBoundingClientRect: () => ({ left, top, width: 10, height: 10 }) as DOMRect });
    const frame = { left: 100, top: 100, right: 500, bottom: 400 };
    expect(inFrame(mark(200, 200), frame)).toBe(true);
    expect(inFrame(mark(700, 200), frame)).toBe(false);
    expect(inFrame(mark(200, 20), frame)).toBe(false);
    expect(inFrame(mark(700, 200), undefined)).toBe(true);
  });
});
