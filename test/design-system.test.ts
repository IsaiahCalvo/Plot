/**
 * The design system's guard (docs/ui/design-system.md). Plot's colors, fonts
 * and scrollbars come from one place each, so a component styled on its own
 * cannot drift from Rayon's measurements:
 *
 * - a color is a token from src/styles/tokens.css, never a raw hex, rgb() or hsl();
 * - a font family is a `--font-*` token, never a family name;
 * - a scrollbar is src/styles/scroll.css, and nowhere else.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(import.meta.dirname, "..", "src");
const TOKENS = "styles/tokens.css";
const SUITE_TOKENS = "vendor/survey-feel/suite-tokens.css";
/** Copied byte for byte: at phone width its row of places slides with no bar under it. */
const FILE_WINDOW = "vendor/survey-feel/fileBrowser.css";
/** Copied byte for byte: Settings' page keeps the room of its scrollbar, so nothing moves from one section to the next. */
const SETTINGS_WINDOW = "vendor/survey-feel/home/settingsWindow.css";
const SCROLL = "styles/scroll.css";

function cssFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return cssFiles(full);
    return name.endsWith(".css") ? [full] : [];
  });
}

const sheets = cssFiles(SRC).map((file) => ({
  name: path.relative(SRC, file).split(path.sep).join("/"),
  text: readFileSync(file, "utf8"),
}));

/** Comments out; quoted strings emptied (so `[stroke="#1f4e79"]` is a selector, not a color). */
function clean(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/"[^"\n]*"|'[^'\n]*'/g, '""');
}

type Hit = { sheet: string; line: number; text: string };

function hits(test: (line: string, all: string) => boolean, only: (name: string) => boolean): Hit[] {
  const out: Hit[] = [];
  for (const sheet of sheets.filter((s) => only(s.name))) {
    const lines = clean(sheet.text).split("\n");
    const raw = sheet.text.split("\n");
    lines.forEach((line, i) => {
      if (test(line, sheet.text)) out.push({ sheet: sheet.name, line: i + 1, text: raw[i]!.trim() });
    });
  }
  return out;
}

const report = (list: Hit[]): string[] => list.map((h) => `${h.sheet}:${h.line}  ${h.text}`);

describe("design system guard", () => {
  it("finds the stylesheets", () => {
    expect(sheets.map((s) => s.name)).toEqual(expect.arrayContaining([TOKENS, SCROLL, "styles/components.css", "styles/chrome.css"]));
  });

  it("takes every color from tokens.css", () => {
    const raw = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;
    // The suite's one colour file (KAL-966), Survey's copy, is a colour source too.
    // Survey's New / Import window draws small sheets of paper: white, with ruled lines, in both modes (KAL-1067).
    const paper = /^\.new-import__sheet .*\.is-(?:paper|rule|margin|dot) \{/;
    expect(report(hits((line) => raw.test(line) && !paper.test(line), (name) => name !== TOKENS && name !== SUITE_TOKENS))).toEqual([]);
  });

  it("takes every font family from a --font token", () => {
    const family = /\bfont-family\s*:\s*([^;}]*)/i;
    const shorthand = /(?:^|[;{\s])font\s*:\s*([^;}]*)/i;
    const allowed = /^(?:var\(--font-[\w-]+\)|inherit|initial|unset)$/i;
    const named = /""|,|\b(?:serif|sans-serif|monospace|system-ui|cursive|fantasy|arial|helvetica|times|geist)\b/i;
    /** Drop every (...) group, innermost first, so clamp() and calc() commas do not count. */
    const flat = (value: string): string => {
      let out = value;
      for (let prev = ""; prev !== out; ) {
        prev = out;
        out = out.replace(/[\w-]*\([^()]*\)/g, "");
      }
      return out;
    };
    const test = (line: string): boolean => {
      const own = family.exec(line);
      if (own && !allowed.test(own[1]!.trim())) return true;
      const short = shorthand.exec(line);
      return Boolean(short && named.test(flat(short[1]!)));
    };
    expect(report(hits(test, (name) => name !== TOKENS))).toEqual([]);
  });

  it("styles scrollbars only in the scroll component", () => {
    const scrollbar = /scrollbar|\.scroll-(?:rail|rails|thumb)\b/i;
    expect(report(hits((line) => scrollbar.test(line), (name) => name !== SCROLL && name !== TOKENS && name !== FILE_WINDOW && name !== SETTINGS_WINDOW))).toEqual([]);
  });

  it("keeps the scroll component on Rayon's measured numbers", () => {
    const tokens = sheets.find((s) => s.name === TOKENS)!.text;
    for (const [token, value] of [
      ["--scroll-rail", "8px"],
      ["--scroll-thumb-rest", "4px"],
      ["--scroll-thumb-min", "18px"],
      ["--scroll-inset", "2px"],
      ["--scroll-hit", "22px"],
      ["--scroll-thumb", "#d4d4d4"],
      ["--scroll-track-hover", "rgba(0, 0, 0, 0.1)"],
      ["--dur-scroll-track", "var(--motion-state)"],
    ] as const) {
      expect(tokens, token).toContain(`${token}: ${value};`);
    }
  });

  // A selector with :has() that ends in a bare * makes the browser work the look of the whole page out again on
  // every change to it: 18 ms a time, four times for each tool picked (rail-foot.css, 2026-12-29). Name what it styles.
  // A bare tag or .ic is nearly as dear: Chrome keeps one list of all that follows any :has(), so one such rule for a
  // dialog restyled every button and icon in the app on each change on the page (2026-12-30).
  it("ends no :has() rule in a bare *, a bare tag or a class everything wears", () => {
    const found: string[] = [];
    for (const { name, text } of sheets) {
      const plain = text.replace(/\/\*[\s\S]*?\*\//g, "");
      for (const [, head] of plain.matchAll(/([^{};]+)\{/g)) {
        if (head!.trim().startsWith("@")) continue;
        // Commas and spaces inside brackets belong to one step of the selector.
        let flat = head!;
        while (/\([^()]*\)/.test(flat)) flat = flat.replace(/\([^()]*\)/g, "");
        if (flat.split(",").some((one) => /:has\b.*[\s>+~](?:\*|[a-z][\w-]*|\.(?:ic|p-btn|menu-item|rail-btn|dock-btn|sheet-tab|device-mark|device-label)(?![\w-])[^\s>+~]*)(?::[\w-]+)*$/.test(one.trim()))) found.push(`${name}: ${head!.trim()}`);
      }
    }
    expect(found).toEqual([]);
  });
});
