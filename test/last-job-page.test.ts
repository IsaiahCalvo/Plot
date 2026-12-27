import { describe, expect, it } from "vitest";
import { JOB_PAGE_KEY, keepJobPage, lastJobPage } from "../src/shell/last-job-page.ts";

function store(): Pick<Storage, "getItem" | "setItem"> {
  const kept = new Map<string, string>();
  return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) };
}

describe("a document opens on the page you last looked at (KAL-1016)", () => {
  it("keeps one page for each document", () => {
    const at = store();
    keepJobPage("a.plt", "B2", at);
    keepJobPage("b.plt", "A1", at);
    keepJobPage("a.plt", "G4", at);
    expect(lastJobPage("a.plt", at)).toBe("G4");
    expect(lastJobPage("b.plt", at)).toBe("A1");
    expect(lastJobPage("c.plt", at)).toBeNull();
  });

  it("drops the oldest past 200, and reads a damaged store as empty", () => {
    const at = store();
    for (let i = 0; i < 205; i += 1) keepJobPage(`${i}.plt`, "A1", at);
    expect(lastJobPage("4.plt", at)).toBeNull();
    expect(lastJobPage("5.plt", at)).toBe("A1");
    at.setItem(JOB_PAGE_KEY, "{oops");
    expect(lastJobPage("5.plt", at)).toBeNull();
  });
});
