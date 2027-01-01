import { expect, it } from "vitest";
import { HOME_SORT_KEY, readHomeSort, writeHomeSort } from "../src/shell/home-ledger.ts";
import { landingSortKey } from "../src/sheet/chrome-ui.ts";

const box = () => {
  const kept = new Map<string, string>();
  return { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
};

it("keeps the picked order of Home's list on this device", () => {
  const store = box();
  expect(readHomeSort(store)).toEqual({ key: "edited", dir: "desc" });
  writeHomeSort({ key: "name", dir: "desc" }, store);
  expect(readHomeSort(store)).toEqual({ key: "name", dir: "desc" });
  for (const bad of ["{", "null", '{"key":"colour","dir":"asc"}', '{"key":"name","dir":"up"}']) {
    store.setItem(HOME_SORT_KEY, bad);
    expect(readHomeSort(store), bad).toEqual({ key: "edited", dir: "desc" });
  }
});

it("reads Last edited, the shared word, as Plot's own saved order", () => {
  expect(landingSortKey("edited")).toBe("saved");
  expect(landingSortKey("opened")).toBe("opened");
});
