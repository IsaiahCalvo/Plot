import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { appearanceRowHtml, APPEARANCE_KEY, readAppearance, themeFor } from "../src/shell/appearance.ts";

// Appearance (KAL-663, docs/suite/SUITE-RULES.md "Light and dark"): Light, Dark or Match system,
// saved on the device, set before the first paint, and light until he picks.

const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("the Appearance choice", () => {
  it("opens light until he picks, and for a word it does not know", () => {
    expect(readAppearance(null)).toBe("light");
    expect(readAppearance(undefined)).toBe("light");
    expect(readAppearance("")).toBe("light");
    expect(readAppearance("sepia")).toBe("light");
    expect(readAppearance("dark")).toBe("dark");
    expect(readAppearance("system")).toBe("system");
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
  for (const page of ["index.html", "site.html", "demo.html"]) {
    it(`${page} sets data-theme in the head, from the same saved word`, () => {
      const html = read(page);
      const script = html.indexOf(`localStorage.getItem("${APPEARANCE_KEY}")`);
      expect(script).toBeGreaterThan(-1);
      expect(html).toContain('document.documentElement.setAttribute("data-theme", theme)');
      expect(html).toContain('var theme = "light"');
      // Before the stylesheet and the app, so no frame is drawn in the wrong mode.
      expect(script).toBeLessThan(html.indexOf("</head>"));
      const firstModule = html.indexOf('type="module"');
      if (firstModule > -1) expect(script).toBeLessThan(firstModule);
    });
  }
});

describe("the colours take their values from data-theme", () => {
  const tokens = read("src/styles/tokens.css");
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

  it("wears the suite's coral, never Plot's old blue", () => {
    expect(value(light, "--accent")).toBe("#ba4f2c");
    expect(value(light, "--accent-hover")).toBe("#a64525");
    expect(value(light, "--accent-pressed")).toBe("#8f3a1e");
    expect(value(light, "--ink-inverse")).toBe("#ffffff");
    expect(value(dark, "--accent")).toBe("#e07a5e");
    expect(value(dark, "--accent-hover")).toBe("#e89179");
    expect(value(dark, "--accent-pressed")).toBe("#c7634a");
    // White words on the bright coral measure 2.9:1: a dark coral button has dark words.
    expect(value(dark, "--ink-inverse")).toBe("#131315");
    expect(tokens.toLowerCase()).not.toContain("0066ff");
    expect(tokens.toLowerCase()).not.toContain("0a50ba");
  });

  it("gives every light colour a dark one", () => {
    const names = (block: string): string[] => [...block.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1] ?? "");
    const darkNames = new Set(names(dark.slice(0, dark.indexOf("\n}"))));
    const missing = names(light.slice(0, light.indexOf("\n}"))).filter((name) => !darkNames.has(name));
    expect(missing).toEqual([]);
  });

  it("keeps the paper light in dark mode, and selection blue in both", () => {
    expect(tokens).toMatch(/html\[data-theme="dark"\] :is\(\.paper,/);
    expect(tokens).toContain("--select: #3b82f6;");
    expect(tokens).toContain("--paper: #ffffff;");
  });

  it("leaves no blue baked into a picture in the styles", () => {
    for (const sheet of ["panels.css", "workflow.css", "components.css", "chrome.css"]) {
      expect(read(`src/styles/${sheet}`).toLowerCase(), sheet).not.toContain("%230066ff");
    }
  });
});
