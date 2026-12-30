import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { HELD_MS, holdsForMenu } from "../src/shell/held-row.ts";

const at = (...inside: string[]) => ({ closest: (sel: string) => (inside.some((one) => sel.includes(one)) ? ({ in: inside } as unknown as Element) : null) }) as Pick<Element, "closest">;

// An iPad never sends a right-click for a held finger, so a Block, an annotation and a page tab had no menu there (KAL-1016).
describe("a finger held on a row", () => {
  it("opens the menu of a row, but not where a hold has another job", () => {
    expect(holdsForMenu(at(), null)).toBe(true);
    for (const own of ["[data-desk]", "[data-app-tabs-lane]", ".canvas-menu", ".sl-grip"]) expect(holdsForMenu(at(own), null)).toBe(false);
  });

  it("leaves a field being typed in to the system", () => {
    const field = {} as Element;
    const inField = { closest: (sel: string) => (sel.startsWith("input") ? field : null) } as Pick<Element, "closest">;
    expect(holdsForMenu(inField, field)).toBe(false);
    expect(holdsForMenu(inField, null)).toBe(true);
  });

  it("holds as long as in Survey, and is bound before the guard that takes every other right-click", () => {
    expect(HELD_MS).toBe(380);
    const own = readFileSync(new URL("../src/shell/own-menu.ts", import.meta.url), "utf8");
    expect(own.indexOf("  bindHeldRows();")).toBeGreaterThan(0);
    expect(own.indexOf("  bindHeldRows();")).toBeLessThan(own.indexOf("  installNativeContextMenuGuard("));
  });
});
