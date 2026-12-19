import { describe, expect, it } from "vitest";
import { LOCK_NOTE, lockOutHtml, lockWords } from "../src/sheet/print-ui.ts";

// Polish lane 5 (2026-11-16): the Issue dialog's Lock row said "Lock the 3 pages Plot draws that go out".
// A new user could not tell which pages, or what ticking does. Rewritten by docs/ui/writing-rules.md.

describe("the Issue dialog's Lock row says what ticking it does", () => {
  it("names the pages by their card's name and says where they are", () => {
    expect(lockWords(3)).toBe("Lock the 3 pages made by Plot in this PDF");
    expect(lockWords(1)).toBe("Lock the page made by Plot in this PDF");
  });

  it("keeps what UI audit 39 asked for: the count shown is the count locked, and one page reads as one", () => {
    expect(lockWords(1)).not.toMatch(/\d|pages/);
    for (const n of [2, 3, 22]) expect(lockWords(n)).toContain(`${n} pages`);
    const html = lockOutHtml({ lockOut: false, lockable: 22, kind: "range", from: "2", to: "3", pageCount: 4, lockableAt: [false, true, true, true] });
    expect(html).toContain(`<span data-print-lock-words>${lockWords(2)}</span>`);
  });

  it("drops the old words", () => {
    for (const n of [1, 3]) expect(`${lockWords(n)} ${LOCK_NOTE}`).not.toMatch(/Plot draws|go out|goes out|went out/);
  });

  it("says under the box what a locked page does, to you, in the present tense", () => {
    const html = lockOutHtml({ lockOut: false, lockable: 3 });
    expect(html).toContain(`<p class="p-note">${LOCK_NOTE}</p>`);
    expect(LOCK_NOTE).toMatch(/^A locked page prints as it is now/);
    expect(LOCK_NOTE).toContain("Update redraws it");
    expect(LOCK_NOTE).toContain("Pages you drew don't lock");
    expect(LOCK_NOTE).not.toMatch(/\bwill\b|\bis kept\b|\bare locked\b/);
  });

  it("still starts unticked, and hides when the range has no page to lock", () => {
    expect(lockOutHtml({ lockOut: false, lockable: 3 })).not.toContain("checked");
    expect(lockOutHtml({ lockOut: false, lockable: 3, kind: "range", from: "1", to: "1", pageCount: 2, lockableAt: [false, true] })).toMatch(/class="print-lock-out" hidden/);
    expect(lockOutHtml({ lockOut: false, lockable: 0 })).toBe("");
  });
});
