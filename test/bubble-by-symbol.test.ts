import { describe, expect, it } from "vitest";
import { bubbleLeader } from "../src/document/bubble-place.ts";
import { bubbleSvg } from "../src/document/tag-bubble.ts";

/**
 * Isaiah, Nov 3: a tag that sits right by its symbol carries no leader, even
 * when the symbol's ink is thinner than its box; and the bubble's words read
 * clean on screen, with no second outline round each letter.
 */
describe("a bubble by its symbol", () => {
  // A reader: a 0.3 in box whose ink is a thin cross, 0.05 in from its middle.
  const thin = () => 0.05;
  const r = 0.25;
  it("stays bare when its ring stands against the symbol's box", () => {
    // Center 0.15 (half box) + 0.25 (ring) + 0.03 of air.
    expect(bubbleLeader(0.3, 0.3, 0.43, 0, r, thin)).toBeUndefined();
  });
  it("still takes a leader when it stands well off the symbol", () => {
    const leader = bubbleLeader(0.3, 0.3, 0.9, 0, r, thin);
    expect(leader).toBeDefined();
    expect(leader!.x1).toBeCloseTo(0.05, 6);
    expect(leader!.x2).toBeCloseTo(0.65, 6);
  });
});

describe("a bubble's words on screen", () => {
  it("are filled only, so a letter has one edge", () => {
    const { svg } = bubbleSvg({ name: "CR-1-03", cable: "L", typical: "A1" }, 0.6, 9);
    const words = svg.match(/<text[^>]*>/g)!;
    expect(words.length).toBe(3);
    for (const word of words) expect(word).not.toMatch(/stroke/);
  });
});
