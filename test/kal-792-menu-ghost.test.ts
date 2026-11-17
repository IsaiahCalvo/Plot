import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * A menu's fading copy (leave-fade.ts) keeps every data hook some style rule
 * reads. A rule on [data-canvas-item] kept the hook on the copy, so a second,
 * dying "Door Schedule" row answered to it beside the live one (KAL-792).
 */
describe("the canvas menu's rows", () => {
  it("are never styled by their data hook, so a fading copy drops it", () => {
    for (const file of readdirSync("src/styles").filter((name) => name.endsWith(".css"))) {
      expect(readFileSync(`src/styles/${file}`, "utf8"), file).not.toMatch(/\[data-canvas-item/);
    }
  });
});
