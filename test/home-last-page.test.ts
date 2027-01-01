import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { keepLastPage, LAST_PAGE_KEY, readLastPage } from "../src/shell/home-last-page.ts";

const box = (start?: string) => {
  const kept = new Map<string, string>(start === undefined ? [] : [[LAST_PAGE_KEY, start]]);
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
};

it("opens Home on the page you left, and on Documents the first time", () => {
  const store = box();
  expect(readLastPage(store)).toBe("documents");
  for (const page of ["projects", "templates", "blocks", "typicals", "library", "archive", "documents"] as const) {
    keepLastPage(page, store);
    expect(readLastPage(store)).toBe(page);
  }
});

it("opens on Documents when what is kept is no page, or storage is blocked", () => {
  for (const bad of ["", "settings", "toString", "{"]) expect(readLastPage(box(bad)), bad).toBe("documents");
  const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
  expect(readLastPage(blocked)).toBe("documents");
  expect(() => keepLastPage("projects", blocked)).not.toThrow();
});

it("keeps the page on every Home paint, and reads its lists at boot as on a click", () => {
  const main = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");
  expect(main).toContain("if (!state.document) keepLastPage(landingView.destination);");
  expect(main).toContain(': readLastPage(), projectId:');
  expect(main.match(/^ +readHomePageLists\(\);$/gm)).toHaveLength(2);
});
