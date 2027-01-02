import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { iconNames, renderIconSpriteHtml } from "../src/shell/icons.ts";
import { SUITE_ICONS } from "../src/shell/suite-icons.ts";
import { TOOL_FACTS } from "../src/shell/tool-labels.ts";
import { iconPan, iconSelectGroup } from "../src/vendor/survey-feel/suiteIcons.js";

const css = (name: string): string => readFileSync(new URL(`../src/styles/${name}`, import.meta.url), "utf8");

describe("the parts Plot shares with Survey and Walkthru (KAL-1023)", () => {
  it("draws every shared icon from Survey's file, once", () => {
    const sprite = renderIconSpriteHtml();
    for (const [name, { box, body }] of Object.entries(SUITE_ICONS)) {
      expect(sprite.split(`id="ic-${name}"`), name).toHaveLength(2);
      expect(sprite, name).toContain(`<symbol id="ic-${name}" viewBox="${box}" stroke="none">${body}</symbol>`); // no line of Plot's own on a filled part
    }
    expect(new Set(iconNames()).size).toBe(iconNames().length);
  });

  it("has Survey's hand for Pan and Survey's round arrow for Rectangle Select", () => {
    expect(SUITE_ICONS[TOOL_FACTS.pan.icon as "hand"]).toBe(iconPan);
    expect(SUITE_ICONS[TOOL_FACTS.select.icon as "select"]).toBe(iconSelectGroup);
  });

  it("takes the sizes of its tab strip, bar and rails from the shared list", () => {
    const listed = new Set([...readFileSync(new URL("../src/vendor/survey-feel/suite-tokens.css", import.meta.url), "utf8").matchAll(/--kv-size-[\w-]+(?=:)/g)].map(([name]) => name));
    expect(listed.size).toBeGreaterThan(15);
    const used = ["chrome.css", "rail-foot.css", "view-card.css", "tokens.css"].flatMap((name) => [...css(name).matchAll(/var\((--kv-size-[\w-]+)/g)].map(([, size]) => size!));
    expect(used.filter((size) => !listed.has(size))).toEqual([]);
    for (const size of ["tab-strip", "tab-text", "corner", "rail", "rail-pad", "rail-item", "rail-gap", "rail-icon", "rail-foot-button", "rail-foot-gap", "rail-picture", "rail-small"]) {
      expect(used, size).toContain(`--kv-size-${size}`);
    }
  });
});
