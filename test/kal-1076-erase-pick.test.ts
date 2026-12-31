// Erase colors takes a color off the plan with the eyedropper: nobody can read a hex code off a scan (KAL-1076).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const panel = readFileSync("src/shell/underlay-panel.ts", "utf8");
const desk = readFileSync("src/styles/desk.css", "utf8");

describe("a color picked off the plan", () => {
  it("has its button beside the typed colors, only where the browser can pick", () => {
    expect(panel).toMatch(/hasEyeDropper\(\) \? `<button[^`]*data-underlay-erase-pick aria-label="Pick a color off the plan"/);
    expect(panel).toContain("${swatches}${dropper}</div>");
  });

  it("shows the plan in its own colors while he picks, and always puts the fade back", () => {
    expect(panel).toMatch(/classList\.add\("is-picking"\)[\s\S]{0,200}finally\(\(\) => plan\?\.classList\.remove\("is-picking"\)\)/);
    expect(desk).toMatch(/\.underlay-host\.is-picking \.underlay-graphic \{\s*opacity: 1 !important;\s*filter: none;/);
  });
});
