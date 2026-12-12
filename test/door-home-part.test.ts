import { describe, expect, it } from "vitest";
import { DOOR_VERKADA_INTERCOM } from "../src/document/typical-gen/index.ts";
import { keyNumbers } from "../src/document/typical-gen/parts.ts";
import { homePartIds } from "../src/document/typical-gen/home-part.ts";

/**
 * A2, the Verkada main-entrance intercom door: L2 and L3 run home to the
 * intercom, which hangs at the door. It used to count as head-end gear, so the
 * entry elevation lost it and every key after it moved onto the wrong part.
 */
describe("a home part that hangs at the door", () => {
  it("keeps its key number and stays off the head-end list", () => {
    const spec = DOOR_VERKADA_INTERCOM as Parameters<typeof keyNumbers>[0];
    expect(homePartIds(spec).has("IC")).toBe(false);
    const keys = keyNumbers(spec);
    expect(keys.get("IC")).toBe(2);
    expect(keys.get("DC")).toBe(1);
  });
});
