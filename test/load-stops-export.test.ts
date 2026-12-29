import { describe, expect, it } from "vitest";
import { stopIfUnloaded } from "../src/shell/load-failure.ts";

const NOT_LOADED = "Failed to fetch dynamically imported module: https://plot.kalvoe.com/assets/pdfjs-x.js";

// A set went out with its notes over the Blocks and its rooms blank, and no word, when the part that reads the plans
// didn't load. The rooms then stayed blank until a reload: the failed read was kept (KAL-1016).
describe("a part that didn't load", () => {
  it("stops a file from going out half right, and lets a plan with nothing to read pass", () => {
    expect(() => stopIfUnloaded(new Error(NOT_LOADED))).toThrow(NOT_LOADED);
    expect(stopIfUnloaded(new Error("Invalid PDF structure."))).toEqual([]);
  });
});
