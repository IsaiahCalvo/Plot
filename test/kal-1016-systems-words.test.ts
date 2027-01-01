import { describe, expect, it } from "vitest";
import { RISER_SYSTEMS } from "../src/document/closets.ts";
import { wordsForSystems } from "../src/document/systems-words.ts";
import { titleFieldFit } from "../src/document/title-block-fit.ts";

/** A job with seven systems printed its Systems Description over Sheet in Set and Drawing Size. */
describe("the Systems Description Plot writes", () => {
  it("fits its box whatever systems the job has", () => {
    const over: string[] = [];
    for (let mask = 1; mask < 1 << RISER_SYSTEMS.length; mask += 1) {
      const words = wordsForSystems(RISER_SYSTEMS.filter((_, at) => mask & (1 << at)));
      if (titleFieldFit("systemsDescription", words).overflows) over.push(words);
    }
    expect([...new Set(over)]).toEqual([]);
  });

  it("keeps the full names while they fit, then shortens them", () => {
    expect(wordsForSystems(["access", "video", "intercom", "paging"])).toBe("Access Control, Video Surveillance, Intercom and Paging");
    expect(wordsForSystems(["access", "video", "intercom", "paging", "clock", "intrusion"])).toBe("Access Control, Video, Intercom, Paging, Clocks and Intrusion");
    expect(wordsForSystems(["access", "video", "intercom", "paging", "lens", "clock", "intrusion", "cellular"])).toBe("Access Control, Video, Intercom, Paging and Other Systems");
  });
});
