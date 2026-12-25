// KAL-915: Plot's tab and touch icons come from the suite's one icon source
// (Survey brand/icons), pulled into public/ by scripts/sync-brand-icons.mjs.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("brand icons", () => {
  it("every page links the synced icons, not an inline one", () => {
    for (const page of ["index.html", "site.html", "demo.html"]) {
      const html = readFileSync(page, "utf8");
      expect(html, page).toContain('href="/favicon.svg"');
      expect(html, page).toContain('href="/favicon.ico"');
      expect(html, page).toContain('rel="apple-touch-icon" href="/apple-touch-icon.png"');
      expect(html, page).not.toMatch(/rel="icon" href="data:/);
    }
  });

  it("the synced files are in public/", () => {
    for (const f of ["favicon.svg", "favicon.ico", "apple-touch-icon.png"]) {
      expect(existsSync(`public/${f}`), f).toBe(true);
    }
    expect(readFileSync("public/favicon.svg", "utf8")).toContain("prefers-color-scheme:dark");
  });
});
