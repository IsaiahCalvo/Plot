import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../src/styles/typicals.css", import.meta.url), "utf8");

describe("KAL-972: the New Typical window", () => {
  it("draws one box for its search field, not a field inside a field", () => {
    const rule = css.match(/\.dialog-backdrop \.dialog \.tn-search input\[data-tn-text\] \{([^}]*)\}/)?.[1] ?? "";
    expect(rule).toMatch(/border: 0;/);
    expect(rule).toMatch(/min-height: 0;/);
    expect(rule).toMatch(/background: transparent;/);
  });

  it("keeps one height for every Kind, so a chip stays under the pointer", () => {
    expect(css).toMatch(/@media \(min-width: 721px\) \{\s*\.dialog-backdrop \.dialog\.tn-dialog \{\s*height: \d+px;/);
  });
});
