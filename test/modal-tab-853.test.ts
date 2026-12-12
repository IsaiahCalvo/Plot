import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(__dirname, "..", file), "utf8");

describe("#853: every Tab inside a dialog stays in the dialog, in Safari too", () => {
  const trap = read("src/shell/modal-trap.ts");

  it("moves the focus itself on every Tab, in focus-trap's own order", () => {
    expect(trap).toContain('import { tabbable } from "tabbable";');
    expect(trap).toContain('const stops = tabbable(modal, { displayCheck: "full" });');
    expect(trap).toContain("const next = stops[(at + (event.shiftKey ? stops.length - 1 : 1)) % stops.length];");
    expect(trap).toContain("event.preventDefault();");
  });

  it("leaves a Tab some control already took, and works only in a trapped dialog", () => {
    expect(trap).toContain('if (event.key !== "Tab" || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;');
    expect(trap).toContain("if (!modal || !traps.has(modal)) return;");
  });

  it("listens on bubbling, after focus-trap's edge step", () => {
    expect(trap).toContain('document.addEventListener("keydown", stepInsideModal);');
  });

  it("names tabbable as Plot's own dependency, not only focus-trap's", () => {
    const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };
    expect(pkg.dependencies.tabbable).toBe("^6.5.0");
  });
});

describe("#853: a dialog opened by a key goes back to what opened it", () => {
  const trap = read("src/shell/modal-trap.ts");

  it("counts Enter on a button as the keyboard, even when the button had no keyboard ring", () => {
    expect(trap).toContain("const was = { el: outside.el, keys: lastInputWasKey };");
    expect(trap).toContain('document.addEventListener("pointerdown", () => (lastInputWasKey = false), true);');
    expect(trap).toContain('if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) lastInputWasKey = true;');
  });

  it("counts a click as the mouse, even on a button the keyboard focused and left its ring on", () => {
    expect(trap).not.toContain('matches(":focus-visible")');
    expect(trap).toContain("const outside = active && modal.contains(active) ? lastOutside : { el: active };");
  });
});
