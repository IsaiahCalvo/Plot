import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sheets = readdirSync("src/styles").filter((name) => name.endsWith(".css")).map((name) => [name, readFileSync(`src/styles/${name}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")] as const);
const tokens = readFileSync("src/styles/tokens.css", "utf8");
const [light, dark] = [tokens.slice(0, tokens.indexOf('\nhtml[data-theme="dark"],')), tokens.slice(tokens.indexOf('\nhtml[data-theme="dark"],'))];

/** KAL-1001: Plot's looks where they missed Survey's. */
describe("a press in light mode (E103)", () => {
  it("is Survey's #ebebeb, with a darker step for a control already on that grey", () => {
    expect(light).toMatch(/--pressed: #ebebeb;/);
    expect(light).toMatch(/--pressed-2: #e0e0e0;/);
    expect(dark).toMatch(/--pressed: #131315;/);
    expect(dark).toMatch(/--pressed-2: #131315;/);
  });

  it("never matches the hover or the chosen fill under it", () => {
    const state = /:hover|aria-(?:selected|pressed|current|checked|expanded)|\.is-(?:on|picked|open|active|filtered)/;
    const same = sheets.flatMap(([name, css]) =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selector, body]) => state.test(selector!) && !/:disabled$/.test(selector!.trim()) && /background(?:-color)?: var\(--fill-2\)/.test(body!) && !body!.includes("--press-fill"))
        .map(([, selector]) => `${name}: ${selector!.trim()}`),
    );
    expect(same).toEqual([]);
  });
});
