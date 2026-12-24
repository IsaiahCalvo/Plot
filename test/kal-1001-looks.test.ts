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
    // ".home-show-visual" names its press on its resting rule: its hover rule steps aside while pressed.
    const state = /:hover|aria-(?:selected|pressed|current|checked|expanded)|\.is-(?:on|picked|open|active|filtered)/;
    const same = sheets.flatMap(([name, css]) =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, selector, body]) => state.test(selector!) && !selector!.includes(":not(:active)") && !/:disabled$/.test(selector!.trim()) && /background(?:-color)?: var\(--(?:fill-2|hover-ground)\)/.test(body!) && !body!.includes("--press-fill"))
        .map(([, selector]) => `${name}: ${selector!.trim()}`),
    );
    expect(same).toEqual([]);
    expect(sheets.find(([name]) => name === "home.css")![1]).toMatch(/\n\.home-show-visual \{[^}]*--press-fill: var\(--pressed-ground\);/);
  });
});

describe("dialogs, menus and words", () => {
  it("draws no ring in a dialog's shadow: the card has the one line, Survey's (E105)", () => {
    expect(light).toMatch(/--shadow-dialog: 0 24px 60px rgba\(0, 0, 0, 0\.16\);/);
    expect(dark).toMatch(/--shadow-dialog: 0 24px 60px rgba\(0, 0, 0, 0\.55\);/);
    const rules = sheets.flatMap(([name, css]) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ at: `${name}: ${selector!.trim()}`, body: body! })));
    const bare = rules.filter(({ body }) => /box-shadow: var\(--shadow-dialog\)/.test(body) && !body.includes("border: var(--bd-hairline)")).map(({ at }) => at);
    expect(bare).toEqual([]);
    // The line is a border or the float's ring, never both.
    const twice = rules.filter(({ body }) => /box-shadow: var\(--shadow-(?:float|popover)\)/.test(body) && /\bborder: (?:var\(--bd|1px)/.test(body)).map(({ at }) => at);
    expect(twice).toEqual([]);
  });

  it("writes the chrome's words at 13px (E107)", () => {
    expect(tokens).toMatch(/--text-sm: 13px;/);
    expect(tokens).toMatch(/--text-md: 13px;/);
    expect(readFileSync("DESIGN.md", "utf8")).toContain("Geist 13/16 for chrome text");
  });
});
