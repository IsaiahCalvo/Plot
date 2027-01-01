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

describe("#854 at 1280: a dock that changes rows fades into its new shape", () => {
  const chrome = read("src/shell/bind-chrome.ts");

  it("reads the dock where it stands before the panel's state changes", () => {
    expect(chrome).toContain('const turning = !phone && frame.classList.contains("is-left-open") !== leftShown;');
    expect(chrome).toContain("if (turning) noteDockShown(frame);");
    expect(chrome.indexOf("if (turning) noteDockShown(frame);")).toBeLessThan(chrome.indexOf('frame.classList.toggle("is-left-open", leftShown);'));
  });

  it("fades a still copy of the old rows out where they stood, and the new rows in as they ride", () => {
    expect(chrome).toContain("if (dock && dockWas && dockRows(dock) !== dockWas.rows) crossFadeDock(frame, dock, dockWas.rect, dockWas.copy, timing, dock.getBoundingClientRect().width);");
    expect(chrome).toContain('ghost.removeAttribute("data-dock");');
    // The new rows hold their end width, or the tools go from row to row as the room closes in.
    expect(chrome).toContain("dock.animate([{ opacity: 0, ...held }, { opacity: 1, ...held }], timing);");
  });

  it("copies the old rows before the dock refits, so the copy that fades out keeps them", () => {
    expect(chrome).toContain("dockShown = { rect: dock.getBoundingClientRect(), rows: dockRows(dock), copy: ghostOf(dock) };");
    expect(chrome).not.toContain("const ghost = ghostOf(dock);");
  });
});
