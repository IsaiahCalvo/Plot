import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const { plugins } = createRequire(import.meta.url)("../postcss.config.cjs");
const built = (css: string) => postcss(plugins).process(css, { from: undefined }).css.replace(/\s+/g, "");

/** A finger's tap leaves a button hovered until the next one, so it would stay lit (KAL-1053, KAL-1016). */
describe("the build keeps hover looks for a mouse", () => {
  it("puts a hover fill behind the mouse question", () => {
    expect(built(".a:hover { background: red }")).toBe("@media(hover:hover){.a:hover{background:red}}");
  });
  it("splits a rule that is not all hover", () => {
    const css = built(".a:hover, .a.is-on { background: red }");
    expect(css).toContain("@media(hover:hover){.a:hover{background:red}}");
    expect(css.replace(/@media\(hover:hover\)\{.*?\}\}/, "")).toBe(".a.is-on{background:red}");
  });
  it("leaves a rule that shows a hidden button, which a finger needs too", () => {
    const css = ".row:hover .more { opacity: 1 }";
    expect(built(css)).toBe(css.replace(/\s+/g, ""));
  });
  it("runs in every build", () => {
    for (const file of ["vite.config.ts", "vite.site.config.ts", "vite.demo.config.ts"]) expect(readFileSync(file, "utf8")).not.toMatch(/postcss/);
  });
});
