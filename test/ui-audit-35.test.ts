import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";

// UI audit 35 (docs/ui/audit-ui/ROUND-35.md).
describe("pressing a damaged job on the Projects page (UI audit 35)", () => {
  const tooltip = readFileSync("src/shell/tooltip.ts", "utf8");
  const banner = readFileSync("src/shell/save-banner.ts", "utf8");
  const css = readFileSync("src/styles/save-guard.css", "utf8");

  it("keeps a tip quiet when the file banner already says its words", () => {
    expect(tooltip).toContain("saidAlready(label)) {");
    const said = tooltip.slice(tooltip.indexOf("export function saidAlready("));
    expect(said).toContain('".save-banner:not([hidden]) .save-banner-text"');
    expect(said).toContain("said.includes(tip)");
  });

  it("makes room for the banner under the Projects bar instead of covering the head", () => {
    expect(banner).toContain('setProperty("--save-banner-h"');
    const landing = css.slice(css.indexOf("@media (min-width: 601px)"));
    expect(landing).toContain("body:has(.desk-stack.is-landing) .save-banner {");
    expect(landing).toContain("top: calc(48px + var(--sp-3));");
    expect(landing).toContain("width: min(688px, calc(100vw - 2 * var(--sp-4)));");
    expect(landing).toContain("padding-top: calc(var(--sp-3) + var(--save-banner-h, 0px) + var(--sp-4));");
  });
});

describe("the Layers panel (UI audit 35)", () => {
  const main = readFileSync("src/main.ts", "utf8");
  const panel = readFileSync("src/sheet/layers-panel.ts", "utf8");
  const panelsCss = readFileSync("src/styles/panels.css", "utf8");

  it("says a taken Layer name the way round 34 says a taken Project name", () => {
    let doc = createProject({ name: "Layers" });
    doc = applyAction({ document: doc, action: { type: "addLayer", id: "layer-a", name: "Risers" } });
    doc = applyAction({ document: doc, action: { type: "addLayer", id: "layer-b", name: "Closets" } });
    expect(() => applyAction({ document: doc, action: { type: "renameLayer", layerId: "layer-b", name: "risers" } })).toThrow(
      "A Layer named risers already exists. Pick another name.",
    );
    expect(() => applyAction({ document: doc, action: { type: "addLayer", id: "layer-c", name: "Risers" } })).toThrow(
      "A Layer named Risers already exists. Pick another name.",
    );
  });

  it("clears that error once a rename lands", () => {
    const rename = main.slice(main.indexOf("onLayerRename: (layerId, name) => {"));
    expect(rename.slice(0, 500)).toContain('if (state.statusKind === "error") setStatus("");');
  });

  it("names the Sheet the eye and lock act on, not one Device on the Layer", () => {
    // UI audit 36 made the four presses one sentence shape (and all quiet).
    expect(main).toContain("setStatus(`${step} ${name} on ${where}`);");
    expect(main).not.toContain("unchanged` : \"\"}");
  });

  it("adds a Layer without a toast: its name opens for typing", () => {
    expect(main).toContain('if (message === "Added a Layer") {');
  });

  it("cuts a long name with an ellipsis and shows it whole on hover", () => {
    expect(panelsCss).toMatch(/\.layer-row \.layer-name \{\n {2}display: block;/);
    expect(panel).toContain("if (name.scrollWidth > name.clientWidth + 1) name.dataset.tip = name.textContent");
  });
});
