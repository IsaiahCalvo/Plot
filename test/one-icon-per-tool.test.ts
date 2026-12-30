import { describe, expect, it } from "vitest";
import { TOOL_FACTS } from "../src/shell/tool-labels.ts";
import { icon } from "../src/shell/icons.ts";

/** SUITE-RULES, "One icon for one thing": two tools in the same menus never wear the same picture (KAL-1065). */
describe("one icon for one tool", () => {
  it("gives every tool a picture of its own", () => {
    const wearers = new Map<string, string[]>();
    for (const { label, icon: name } of Object.values(TOOL_FACTS)) {
      const labels = wearers.get(name) ?? [];
      if (!labels.includes(label)) labels.push(label);
      wearers.set(name, labels);
    }
    expect([...wearers.values()].filter((labels) => labels.length > 1)).toEqual([]);
  });

  it("draws each of them", () => {
    for (const { icon: name } of Object.values(TOOL_FACTS)) expect(icon(name)).toContain("<svg");
  });
});
