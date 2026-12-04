import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { plotTools } from "../src/agent/mcp-tools.ts";
import { renderAboutDialogHtml } from "../src/shell/about.ts";
import { NO_LOCAL_APP } from "../src/shell/map-fetch.ts";

it("publishes placement guidance and the fields needed for wiring", () => {
  for (const mode of ["stdio", "browser"] as const) {
    const tools = plotTools(mode);
    for (const name of ["plot_create_typical", "plot_update_typical"]) {
      const input = tools.find((tool) => tool.name === name)!.inputSchema.properties!;
      expect(input.pin?.type).toBe("boolean");
      expect(input.force?.type).toBe("boolean");
      const part = input.wiring?.properties?.parts?.items?.properties;
      expect(Object.keys(part ?? {})).toEqual(expect.arrayContaining(["productId", "size", "mount", "slot", "face"]));
      expect(part?.terminals?.items?.properties?.role?.enum).toContain("power+");
    }
    expect(tools.find((tool) => tool.name === "plot_place_typical")?.description).toMatch(/Section B.*Section L or O/);
  }
});

it("links to Privacy, Terms and Docs from About and uses the hosted map message", () => {
  const html = renderAboutDialogHtml();
  for (const [path, label] of [["privacy", "Privacy"], ["terms", "Terms"], ["docs/plot", "Docs"]]) {
    expect(html).toContain(`<a href="https://kalvoe.com/${path}" target="_blank" rel="noopener noreferrer">${label}</a>`);
  }
  expect(NO_LOCAL_APP).toBe("Maps need the Plot app on your computer.");
});

it("sizes phone controls to 44px and puts the place bar above the drawer", () => {
  const css = readFileSync("src/styles/chrome.css", "utf8");
  expect(css).toMatch(/\.is-phone \.region-tool-bar \{\s*z-index: calc\(var\(--z-drawer\) \+ 2\)/);
  expect(css).toMatch(/\[data-place-stack\] :is\(\.command-card, \.command-bar\) \{\s*height: auto/);
  expect(css).toMatch(/\[data-place-stack\] :is\(\[data-place-repeat\], \.command-done\) \{\s*min-height: 44px/);
  for (const selector of [".phone-chip", ".phone-pane-tabs .seg-item", ".scale-btn"]) {
    const rule = css.slice(css.indexOf(".is-phone " + selector + " {"));
    expect(rule.slice(0, rule.indexOf("}"))).toContain("height: 44px");
  }
});
