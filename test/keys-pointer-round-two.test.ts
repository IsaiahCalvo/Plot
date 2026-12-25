import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { platformKeys } from "../src/shell/keymap.ts";

/** Keyboard and pointer audit, round two (2026-11-10): the left items, a Mac's keys, fingers and the walk. */
const src = (path: string): string => readFileSync(path, "utf8");

describe("a Mac's keys", () => {
  it("says the Windows key words as they are off a Mac", () => {
    expect(platformKeys("Copied it. Ctrl+Z takes it off.", false)).toBe("Copied it. Ctrl+Z takes it off.");
  });

  it("says Ctrl as the command key on a Mac, and leaves Alt a word as Survey does", () => {
    expect(platformKeys("Copied it. Ctrl+Z takes it off.", true)).toBe("Copied it. ⌘Z takes it off.");
    expect(platformKeys("View · pinch or Ctrl + wheel zooms the plan", true)).toBe("View · pinch or ⌘ wheel zooms the plan");
    expect(platformKeys("Alt+drag copies. Ctrl+click adds.", true)).toBe("Alt+drag copies. ⌘ click adds.");
    expect(platformKeys("Ctrl Z brings it all back.", true)).toBe("⌘Z brings it all back.");
    expect(platformKeys("F2 to edit, Alt+Down opens a list.", true)).toBe("F2 to edit, Alt+Down opens a list.");
    expect(platformKeys("pinch or Ctrl + wheel zooms the plan", true)).toBe("pinch or ⌘ wheel zooms the plan");
    expect(platformKeys("C or Ctrl to copy", true)).toBe("C or ⌘ to copy");
  });

  it("leaves other words alone", () => {
    expect(platformKeys("Alternate route, Controller 2", true)).toBe("Alternate route, Controller 2");
  });

  it("passes every toast, hint and prompt through it", () => {
    expect(src("src/shell/status-strip.ts")).toMatch(/platformKeys\(note\.text\)/);
    expect(src("src/sheet/edit-bar.ts")).toMatch(/platformKeys\(promptNow\(picked\)\)/);
    expect(src("src/sheet/schedule-ui.ts")).toMatch(/platformKeys\(hint\)/);
    expect(src("src/shell/title-bar.ts")).toMatch(/platformKeys\("Your changes save to the job file in a moment. Press Ctrl\+S/);
  });

  it("writes the Control-only keys Ctrl on a Mac too, beside ⌘ for the command key", () => {
    expect(src("src/shell/keymap.ts")).toMatch(/mods\.has\("Control"\)\) words\.push\("Ctrl"\)/);
  });
});

describe("the left items", () => {
  it("gives the title block a menu: edit it, or open Project settings", () => {
    const ui = src("src/sheet/manage-ui.ts");
    const at = ui.indexOf('target.closest<HTMLElement>("[data-title-block]")');
    expect(at).toBeGreaterThan(0);
    expect(ui.slice(at, at + 700)).toMatch(/Edit the title block[\s\S]*Project settings…/);
  });

  it("sends a double-click on a Device in the plan to its Location", () => {
    const desk = src("src/sheet/desk.ts");
    expect(desk).toMatch(/input\.onSelectItems\?\.\(\[\{ kind: "device", id: device \}\]\);\s*focusPanel\('\[data-pp-edit="device-location"\]'\);/);
  });

  it("sends the second press on a picked dimension to its card", () => {
    const tools = src("src/sheet/desk-tools.ts");
    expect(tools).toMatch(/pressCount\(event\) === 2 && already && kind === "dimension"\) \{[\s\S]{0,160}focusPanel\('\[data-dim-style="textPt"\]'\);/);
  });
});

describe("fingers and the walk", () => {
  it("keeps the pick when a finger starts a pan outside the plan image", () => {
    expect(src("src/sheet/desk-tools.ts")).toMatch(/if \(!isTouchPress\(event\) && \(!\(event\.target instanceof Element\) \|\| !event\.target\.closest\("\[data-device-id\], \[data-marker-id\], \[data-underlay\]"\)\)\) \{\s*input\.onSelectDevice\?\.\(null\);/);
  });

  it("picks an added View from anywhere on it in Sheet mode", () => {
    expect(src("src/sheet/manage-ui.ts")).toMatch(/const whole = frame !== null && !frame\.classList\.contains\("is-live"\)/);
  });

  it("shows the move cursor on an added View, a picked Device and a picked riser group", () => {
    const draw = src("src/styles/draw.css");
    expect(draw).toMatch(/\[data-focus="sheet"\] \.sheet-view:not\(\.is-live\) \{[^}]*cursor: move;/);
    expect(draw).toMatch(/\.device-mark\.is-selected \{\s*cursor: move;/);
    expect(src("src/styles/desk.css")).toMatch(/\[data-riser-group\]\.is-traced \{\s*cursor: move;/);
  });
});
