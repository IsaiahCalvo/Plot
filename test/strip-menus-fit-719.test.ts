import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");

/** #719: at 1279 x 712 the Snap menu's last marks and the zoom menu's last scales sat under the bar. */
describe("the Snap and zoom menus fit a 1279 x 712 window", () => {
  const zoom = read("src/shell/zoom-control.ts");
  const css = read("src/styles/chrome.css");

  it("moves the Snap menu's help paragraphs onto the rows they explain", () => {
    expect(zoom).not.toContain('<p class="menu-note">Lock to 45° pulls a line');
    expect(zoom).toContain('data-polar-toggle aria-checked="${polar}" data-tip="Pulls a line onto the diagonals as well as square."');
    expect(zoom).toContain('data-ortho-toggle aria-checked="${track.ortho}" data-tip="Holds lines and moves square. Hold Shift to flip it."');
    expect(zoom).toContain('data-tip="Rest on a snap point, or press Shift on it, to track from it. On a guide, type a length."');
    expect(zoom).toContain(`extension: "Rest on a line's end."`);
    expect(zoom).toContain('parallel: "Rest on a line after the first point."');
  });

  it("puts the plain scales two to a row", () => {
    expect(zoom).toContain('<div class="plain-scales" role="group" aria-label="Drawing Scale">');
    expect(zoom).toContain('class="polar-step plain-scale" role="menuitemradio" data-plain-scale=');
    expect(css).toMatch(/\.plain-scales \{\s*display: grid;\s*grid-template-columns: 1fr 1fr;/);
  });

  it("puts the set zoom levels three to a row, smallest first", async () => {
    const { renderZoomControlHtml } = await import("../src/shell/zoom-control.ts");
    const html = renderZoomControlHtml({ scaleLabel: `1/8" = 1'-0"` });
    const steps = /<div class="zoom-steps" role="group" aria-label="Zoom to">([^]*?)<\/div>/.exec(html)?.[1] ?? "";
    expect([...steps.matchAll(/data-zoom-choice="([^"]+)"/g)].map((m) => m[1])).toEqual(["0.5", "0.75", "actual", "1.5", "2", "4"]);
    expect(steps).toContain('aria-label="Zoom to 100%">100%</button>');
    expect(css).toMatch(/\.zoom-steps \{\s*display: grid;\s*grid-template-columns: repeat\(3, 1fr\);/);
  });

  it("lays the marks to snap to in two columns, in a menu that never passes the window", () => {
    expect(zoom).toContain('<div class="snap-legends" role="group" aria-label="Marks to snap to">');
    expect(css).toMatch(/\.snap-legends \{\s*display: grid;\s*grid-template-columns: 1fr 1fr;/);
    expect(css).toMatch(/\.popover\.strip-menu\.snap-menu \{\s*width: min\(400px, calc\(100vw - 16px\)\);/);
  });
});
