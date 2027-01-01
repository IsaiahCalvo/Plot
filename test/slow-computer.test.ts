import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { heldOwed, holdLate, setHoldLate } from "../src/shell/hold-late.ts";
import { renderZoomControlHtml } from "../src/shell/zoom-control.ts";
import { provideViewLock } from "../src/sheet/edit-mode.ts";

const read = (file: string): string => readFileSync(new URL(`../src/${file}`, import.meta.url), "utf8");
const job = (id: string, words: string): PlotDocument => ({ project: { id }, words }) as unknown as PlotDocument;
const wordsOf = (document: PlotDocument): string => (document as unknown as { words: string }).words;

/** What the "slow" eval area found (scripts/eval/slow.mjs): a computer four times slower, KAL-1016. */
describe("words read from the whole job wait for a quick edit's pages", () => {
  afterEach(() => setHoldLate(() => false));

  it("keeps the last answer while late, and is asked again with the settled job", () => {
    let late = false;
    setHoldLate(() => late);
    expect(holdLate("row", job("a", "MDF"), [1], wordsOf)).toBe("MDF");
    late = true;
    expect(holdLate("row", job("a", "half moved"), [1], wordsOf)).toBe("MDF");
    late = false;
    expect(heldOwed(job("a", "IDF 1"))).toBe(true);
    expect(holdLate("row", job("a", "IDF 1"), [1], wordsOf)).toBe("IDF 1");
    expect(heldOwed(job("a", "IDF 1"))).toBe(false);
  });

  it("asks for no paint when the answer came out the same", () => {
    holdLate("same", job("a", "MDF"), [], wordsOf);
    setHoldLate(() => true);
    holdLate("same", job("a", "MDF"), [], wordsOf);
    expect(heldOwed(job("a", "MDF"))).toBe(false);
  });

  it("never shows another pick's words, or another job's", () => {
    holdLate("pick", job("a", "camera"), ["c1"], wordsOf);
    setHoldLate(() => true);
    expect(holdLate("pick", job("a", "door"), ["d1"], wordsOf)).toBe("door");
    expect(holdLate("pick", job("b", "other job"), ["d1"], wordsOf)).toBe("other job");
  });
});

describe("one paint, one part of the page", () => {
  it("keeps the view lock's button on every Page, hidden where there is no plan to lock", () => {
    provideViewLock(() => null);
    const drawn = renderZoomControlHtml({});
    provideViewLock(() => ({ sheetId: "B1", locked: false }));
    const plan = renderZoomControlHtml({});
    provideViewLock(() => null);
    expect(/<button[^>]*data-view-lock[^>]*>/.exec(drawn)?.[0]).toMatch(/ hidden>$/);
    expect(/<button[^>]*data-view-lock[^>]*>/.exec(plan)?.[0]).not.toContain("hidden");
    // The same tags in the same order: a page turn writes the few that differ (sheet-paint.ts).
    const tags = (html: string): string[] => [...html.matchAll(/<([a-z]+)/g)].map((match) => match[1]!);
    expect(tags(drawn)).toEqual(tags(plan));
  });

  it("writes what the bars are placed by on the tool bar, never on the frame over the whole page", () => {
    const bind = read("shell/bind-chrome.ts");
    for (const name of ["--strip-w", "--dock-shift", "--dock-lift", "--row-room"]) {
      expect(bind).not.toContain(`frame.style.setProperty("${name}"`);
      expect(bind).toContain(`bar.style.setProperty("${name}"`);
    }
  });
});
