import { describe, expect, it } from "vitest";
import { bubbleWordsOf, tapBubbleText, zoneBubbleText } from "../src/document/tag-bubble.ts";
import type { Device } from "../src/document/device.ts";

const speaker = (fields: Record<string, string>, status = "existing"): Device =>
  ({ id: "s1", name: "SPK-1-01", blockId: "block-spk", status, fields, placement: { kind: "unplaced" } }) as unknown as Device;

describe("an existing paging Device's bubble (Watchung S29-1)", () => {
  it("prints its zone and tap, not -- | --", () => {
    expect(bubbleWordsOf({ devices: [] }, speaker({ zone: "7 Pink" }))).toEqual({ name: "SPK-1-01", cable: "ZN7", typical: "--" });
    expect(bubbleWordsOf({ devices: [] }, speaker({ zone: "12 Outdoor North", tap: "1/2" }))).toEqual({ name: "SPK-1-01", cable: "ZN12", typical: "1/2W" });
  });
  it("reads an amplifier's zones and words with no number", () => {
    expect(zoneBubbleText(speaker({ zone: "1, 2" }))).toBe("ZN1,2");
    expect(zoneBubbleText(speaker({ zone: "Gym" }))).toBe("Gym");
    expect(tapBubbleText(speaker({ tap: "4 W" }))).toBe("4W");
  });
  it("keeps a removed Device and an existing one with no zone name-only", () => {
    expect(bubbleWordsOf({ devices: [] }, speaker({ zone: "3" }, "remove")).nameOnly).toBe(true);
    expect(bubbleWordsOf({ devices: [] }, speaker({}))).toEqual({ name: "SPK-1-01", cable: "", typical: "", nameOnly: true });
  });
});
