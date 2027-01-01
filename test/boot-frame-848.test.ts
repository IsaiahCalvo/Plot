import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Issue 848, suite rule "Show the frame at once": before Plot's code runs, the page shows Home's frame
 * (the side column and the card), not a bare ground. The app's first paint replaces #app, and the frame with it.
 * Checked with the scripts blocked at 1280 and 390, light and dark: the frame sits where Home paints.
 */
// KAL-907 round 5 (decision 12): the frame is the skeleton Home: tab strip, rail, head and the card's rows.
const FRAME = '<div class="boot-frame" aria-hidden="true"><div class="boot-tabs"><span class="boot-tab"></span></div><div class="boot-frame-side">';

describe("Home's frame on the first paint", () => {
  for (const page of ["index.html", "site.html"]) {
    it(`${page} draws it inside #app, with its styles linked before any script that could fail`, () => {
      const html = readFileSync(page, "utf8");
      const app = html.slice(html.indexOf('<div id="app">'), html.indexOf("</body>"));
      expect(app).toContain(FRAME);
      expect(html.indexOf('<link rel="stylesheet" href="/boot-frame.css" />')).toBeGreaterThan(-1);
      expect(html.indexOf('<link rel="stylesheet" href="/boot-frame.css" />')).toBeLessThan(html.indexOf('<script type="module"'));
    });
  }

  it("keeps the test site's loading note over it", () => {
    expect(readFileSync("site.html", "utf8")).toContain(".boot-note.is-quiet { z-index: 1;");
  });

  it("matches Home's places and the suite greys in both modes", () => {
    const css = readFileSync("public/boot-frame.css", "utf8");
    const home = readFileSync("src/styles/home.css", "utf8");
    // Home's side column is 168 wide.
    expect(home).toContain("grid-template-columns: 168px minmax(0, 1fr);");
    expect(css).toContain("grid-template-columns: 168px minmax(0, 1fr);");
    // Dark by default, as Survey; a saved Light paints the suite's light greys from the first paint.
    expect(css).toMatch(/\.boot-frame \{[^}]*background: #131315;/);
    expect(css).toMatch(/\.boot-frame-card \{[^}]*background: #1c1c1e;/);
    expect(css).toMatch(/html\[data-theme="light"\] \.boot-frame \{ background: #f4f4f6; \}/);
    expect(css).toMatch(/html\[data-theme="light"\] \.boot-frame-card \{[^}]*background: #ffffff; \}/);
    expect(css).toContain("@media (max-device-width: 599px) and (pointer: coarse), (max-device-height: 599px) and (pointer: coarse)");
  });
});
