import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appearanceRowHtml, APPEARANCE_KEY, LEGACY_APPEARANCE_KEY, migrateAppearance, readAppearance, themeFor } from "../src/shell/appearance.ts";
import { readTokensCss } from "./suite-tokens-helper";

// Appearance (KAL-663, docs/suite/SUITE-RULES.md "Light and dark"): Light, Dark or Match system,
// saved on the device under the suite's one key, set before the first paint, and dark until he picks.
// Owner 2026-12-17 (KAL-907 follow-up): the theme choices match across Survey, Walkthru and Plot; none is cut.

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("the Appearance choice", () => {
  it("opens dark until he picks, and for a word it does not know; a saved Light or Match system wins", () => {
    expect(readAppearance(null)).toBe("dark");
    expect(readAppearance(undefined)).toBe("dark");
    expect(readAppearance("")).toBe("dark");
    expect(readAppearance("sepia")).toBe("dark");
    expect(readAppearance("dark")).toBe("dark");
    expect(readAppearance("light")).toBe("light");
    expect(readAppearance("system")).toBe("system");
  });

  it("is saved under the suite's one key, kalvoe.appearance, as Survey and Walkthru", () => {
    expect(APPEARANCE_KEY).toBe("kalvoe.appearance");
    expect(LEGACY_APPEARANCE_KEY).toBe("plot.appearance");
  });

  it("moves Plot's old plot.appearance to the shared key once; a word already shared wins", () => {
    const store = (seed: Record<string, string>) => {
      const map = new Map(Object.entries(seed));
      return { map, getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => void map.set(k, v), removeItem: (k: string) => void map.delete(k) };
    };
    const old = store({ "plot.appearance": "light" });
    migrateAppearance(old);
    expect(old.map.get("kalvoe.appearance")).toBe("light");
    expect(old.map.has("plot.appearance")).toBe(false);
    const both = store({ "plot.appearance": "light", "kalvoe.appearance": "system" });
    migrateAppearance(both);
    expect(both.map.get("kalvoe.appearance")).toBe("system");
    expect(both.map.has("plot.appearance")).toBe(false);
    const junk = store({ "plot.appearance": "sepia" });
    migrateAppearance(junk);
    expect(junk.map.has("kalvoe.appearance")).toBe(false);
    expect(junk.map.has("plot.appearance")).toBe(false);
    const none = store({});
    migrateAppearance(none);
    expect(none.map.size).toBe(0);
  });

  it("paints light or dark, and Match system follows the system", () => {
    expect(themeFor("light", true)).toBe("light");
    expect(themeFor("dark", false)).toBe("dark");
    expect(themeFor("system", true)).toBe("dark");
    expect(themeFor("system", false)).toBe("light");
  });

  it("shows three named choices in one labelled group, with the saved one pressed", () => {
    const html = appearanceRowHtml("system");
    expect(html).toContain(">Appearance</span>");
    expect(html).toContain('role="group" aria-labelledby="appearance-label"');
    expect(html).toMatch(/data-appearance="light" aria-pressed="false">Light</);
    expect(html).toMatch(/data-appearance="dark" aria-pressed="false">Dark</);
    expect(html).toMatch(/data-appearance="system" aria-pressed="true">Match system</);
  });
});

describe("the mode is set before the first paint", () => {
  // index.html and site.html load the script from a file, so the site's Content-Security-Policy
  // needs no inline script (#703). It must stay a plain, blocking script in the head.
  const BOOT_TAG = '<script src="/appearance-boot.js"></script>';
  for (const [page, firstStyle] of [["index.html", '<link rel="stylesheet"'], ["site.html", "<style>"]] as const) {
    it(`${page} loads appearance-boot.js in the head, before the styles and the app`, () => {
      const html = read(page);
      const script = html.indexOf(BOOT_TAG);
      expect(script).toBeGreaterThan(-1);
      expect(script).toBeLessThan(html.indexOf("</head>"));
      expect(script).toBeLessThan(html.indexOf(firstStyle));
      const firstModule = html.indexOf('type="module"');
      if (firstModule > -1) expect(script).toBeLessThan(firstModule);
    });
  }

  it("appearance-boot.js sets data-theme from the shared word (then Plot's old one), dark until he picks", () => {
    const boot = read("public/appearance-boot.js");
    expect(boot).toContain(`localStorage.getItem("${APPEARANCE_KEY}")`);
    expect(boot).toContain(`if (choice === null) choice = localStorage.getItem("${LEGACY_APPEARANCE_KEY}")`);
    expect(boot).toContain('var theme = "dark"');
    expect(boot).toContain('choice === "light"');
    expect(boot).toContain('document.documentElement.setAttribute("data-theme", theme)');
  });

  for (const page of ["demo.html"]) {
    it(`${page} sets data-theme in the head, from the same saved word`, () => {
      const html = read(page);
      const script = html.indexOf(`localStorage.getItem("${APPEARANCE_KEY}")`);
      expect(script).toBeGreaterThan(-1);
      expect(html).toContain('document.documentElement.setAttribute("data-theme", theme)');
      expect(html).toContain('var theme = "dark"');
      // Before the stylesheet and the app, so no frame is drawn in the wrong mode.
      expect(script).toBeLessThan(html.indexOf("</head>"));
      const firstModule = html.indexOf('type="module"');
      if (firstModule > -1) expect(script).toBeLessThan(firstModule);
    });
  }
});

describe("the colours take their values from data-theme", () => {
  const tokens = readTokensCss();
  const lightStart = tokens.indexOf("color-scheme: light;");
  const darkStart = tokens.indexOf("color-scheme: dark;");
  const light = tokens.slice(lightStart, darkStart);
  const dark = tokens.slice(darkStart);
  const value = (block: string, name: string): string | undefined => new RegExp(`${name}:\\s*([^;]+);`).exec(block)?.[1];

  it("has a light set first and a dark set under html[data-theme=dark]", () => {
    expect(lightStart).toBeGreaterThan(-1);
    expect(darkStart).toBeGreaterThan(lightStart);
    expect(tokens).toMatch(/html\[data-theme="dark"\],\s*\n?\s*html\[data-theme="dark"\] :is\(/);
  });

  it("wears Plot's own blue accent on the suite's shared greys", () => {
    expect(value(light, "--accent")).toBe("#0062e6");
    expect(value(light, "--accent-hover")).toBe("#0054c7");
    expect(value(light, "--accent-press")).toBe("#0046a6");
    expect(value(light, "--ink-inverse")).toBe("#ffffff");
    expect(value(dark, "--accent")).toBe("#5b9cff");
    expect(value(dark, "--accent-hover")).toBe("#7aafff");
    expect(value(dark, "--accent-press")).toBe("#3f86f0");
    // The bright dark-mode blue takes dark words, as every suite accent does in dark mode.
    expect(value(dark, "--ink-inverse")).toBe("#131315");
    // Coral is Walkthru's accent now, not Plot's.
    expect(tokens.toLowerCase()).not.toContain("ba4f2c");
    expect(tokens.toLowerCase()).not.toContain("e07a5e");
  });

  it("gives every light colour a dark one", () => {
    const names = (block: string): string[] => [...block.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1] ?? "");
    const darkNames = new Set(names(dark.slice(0, dark.indexOf("\n}"))));
    const missing = names(light.slice(0, light.indexOf("\n}"))).filter((name) => !darkNames.has(name));
    expect(missing).toEqual([]);
  });

  it("keeps the paper light in dark mode, and selection blue in both", () => {
    expect(tokens).toMatch(/html\[data-theme="dark"\] :is\(\.paper,/);
    expect(tokens).toContain("--select: #4a90e2;");
    expect(tokens).toContain("--paper: #ffffff;");
  });

  it("leaves no accent baked into a picture in the styles", () => {
    for (const sheet of ["panels.css", "workflow.css", "components.css", "chrome.css"]) {
      const css = read(`src/styles/${sheet}`).toLowerCase();
      for (const hex of ["%230066ff", "%230062e6", "%235b9cff", "%23ba4f2c", "%23e07a5e"]) expect(css, sheet).not.toContain(hex);
    }
  });
});
