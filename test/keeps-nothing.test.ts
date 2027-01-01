import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";

// Chrome's "Don't allow sites to save data on your device": every read of localStorage throws, and Plot never started.
const boot = readFileSync(new URL("../public/keep-boot.js", import.meta.url), "utf8");

function start(blocked: boolean) {
  const real = { getItem: () => null };
  const dataset: Record<string, string> = {};
  const window: Record<string, unknown> = { navigator: { locks: {} } };
  for (const name of ["localStorage", "sessionStorage"]) {
    Object.defineProperty(window, name, { configurable: true, get: () => { if (blocked) throw new Error("Access is denied"); return real; } });
  }
  runInNewContext(boot, { window, document: { documentElement: { dataset } } });
  return { window: window as { localStorage: Storage; sessionStorage: Storage; navigator: { locks?: unknown } }, dataset, real };
}

describe("a browser that saves nothing for the site", () => {
  it("keeps the storages in memory for the page and says so on the root", () => {
    const { window, dataset } = start(true);
    window.localStorage.setItem("a", "1");
    expect(window.localStorage.getItem("a")).toBe("1");
    expect(window.localStorage.length).toBe(1);
    expect(window.localStorage.key(0)).toBe("a");
    expect(window.sessionStorage.getItem("a")).toBeNull();
    window.localStorage.removeItem("a");
    expect(window.localStorage.getItem("a")).toBeNull();
    // The browser refuses its locks as well: with them, each job looked open in another tab.
    expect(window.navigator.locks).toBeUndefined();
    expect(dataset.keepsNothing).toBe("");
  });

  it("leaves a browser that saves alone", () => {
    const { window, dataset, real } = start(false);
    expect(window.localStorage).toBe(real);
    expect(window.navigator.locks).toBeDefined();
    expect(dataset.keepsNothing).toBeUndefined();
  });

  it("runs before every script that reads the storages", () => {
    const html = readFileSync(new URL("../site.html", import.meta.url), "utf8");
    for (const later of ["/appearance-boot.js", "/site-load-boot.js", "/boot-page.js", 'type="module"']) expect(html.indexOf("/keep-boot.js")).toBeLessThan(html.indexOf(later));
  });
});
