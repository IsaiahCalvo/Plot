import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");

describe("#854: the dock moves in one glide with the left panel", () => {
  const chrome = read("src/shell/bind-chrome.ts");
  const slide = read("src/shell/pane-slide.ts");

  it("works out the dock's shift once, for where the slide ends, not on its frames", () => {
    expect(chrome).toContain('if (!atEnd && frame.classList.contains("is-left-sliding")) return;');
    expect(chrome).toContain('frame.classList.add("is-left-sliding");');
    expect(chrome).toContain("writeBars?.(true);");
    expect(read("src/shell/dock-fit.ts")).toContain('if (!now && dock.closest(".is-left-sliding")) return;');
  });

  it("rides the dock from the shift on screen to the new one on the slide's own time", () => {
    expect(chrome).toContain("const was = shiftShown ?? shiftNow();");
    expect(chrome).toContain("bar.animate([{ transform: `translateX(${by}px)` }, { transform: \"translateX(0)\" }], timing)");
    expect(chrome).toContain("if (bar && endWidth > 0) bar.style.width = `${endWidth}px`;");
  });

  it("holds before the panel is put back for the slide, and lets go when the slide ends", () => {
    const hold = slide.indexOf("holdBarsForPanelSlide(frame, opening, timing)");
    expect(hold).toBeGreaterThan(0);
    expect(hold).toBeLessThan(slide.indexOf('host.style.setProperty("display", "flex", "important");'));
    expect(slide).toContain("  release();\n  window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));");
  });
});
