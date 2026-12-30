import { describe, expect, it } from "vitest";
import { JOB_PAGE_KEY, JOB_VIEW_KEY, keepJobPage, keepJobView, lastJobPage, lastJobView } from "../src/shell/last-job-page.ts";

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

describe("and at the zoom and the spot he left it (KAL-1016)", () => {
  const view = { sheetId: "B2", zoom: 0.9, xIn: 19.0065, yIn: 13.1 };

  it("keeps one view for each document, and none at Fit", () => {
    const at = store();
    keepJobView("a.plt", view, at);
    keepJobView("b.plt", { ...view, sheetId: "A1", board: true }, at);
    expect(lastJobView("a.plt", at)).toEqual(view);
    expect(lastJobView("b.plt", at)?.board).toBe(true);
    keepJobView("a.plt", null, at);
    expect(lastJobView("a.plt", at)).toBeNull();
    expect(lastJobView("b.plt", at)?.sheetId).toBe("A1");
  });

  it("opens at Fit when the store is damaged or holds no real view", () => {
    const at = store();
    for (const bad of ["{oops", "7", '[["a.plt",null]]', '[["a.plt",{"sheetId":"B2","zoom":0,"xIn":1,"yIn":1}]]', '[["a.plt",{"sheetId":"B2","zoom":1,"xIn":null,"yIn":1}]]']) {
      at.setItem(JOB_VIEW_KEY, bad);
      expect(lastJobView("a.plt", at)).toBeNull();
    }
  });

  it("drops the oldest past 200", () => {
    const at = store();
    for (let i = 0; i < 205; i += 1) keepJobView(`${i}.plt`, view, at);
    expect(lastJobView("4.plt", at)).toBeNull();
    expect(lastJobView("5.plt", at)).toEqual(view);
  });
});
