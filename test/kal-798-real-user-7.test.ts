import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { createProject } from "../src/document/index.ts";
import { renderCreateProjectDialogHtml } from "../src/sheet/chrome-ui.ts";
import { newBlockDialogHtml } from "../src/sheet/block-new.ts";
import { symbolSizeText, tagSizeText } from "../src/shell/project-window.ts";
import { renderZoomControlHtml } from "../src/shell/zoom-control.ts";

/** KAL-798 batch 7: the Blocks panel and chrome findings (tester A and B). */
const src = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

describe("every dialog closes by an X (A#17)", () => {
  it("the modal watcher adds an X that presses the dialog's own Cancel", () => {
    const close = src("src/shell/dialog-close.ts");
    expect(close).toMatch(/DISMISS_WORDS = \["cancel", "close", "not now", "done", "ok"\]/);
    expect(close).toMatch(/now\.click\(\)/);
    expect(src("src/shell/modal-trap.ts")).toMatch(/ensureDialogX\(modal\);\s*trap\(modal\);/);
  });
});

describe("New Project stops a name at 80 characters (A#21)", () => {
  it("both name fields carry maxlength 80", () => {
    const html = renderCreateProjectDialogHtml({ jobFolder: "", projectName: "", jobFolders: [], jobError: "", nameError: "", busy: false });
    expect(html).toMatch(/id="job-folder"[^>]*maxlength="80"/);
    expect(html).toMatch(/id="project-name"[^>]*maxlength="80"/);
  });
});

describe("the zoom menu lines up (A#24)", () => {
  it("Calibrate has no lone icon, and headings start with the words", () => {
    const html = renderZoomControlHtml({ hasUnderlay: true });
    expect(html).toMatch(/data-forward="\[data-calibrate-start\]"[^>]*><span>Calibrate Drawing Scale…/);
    expect(src("src/styles/chrome.css")).toMatch(/#app \.zoom-menu \.menu-group,\s*#app \.zoom-menu \.menu-note \{\s*padding-left: 25px;/);
  });

  it("says View before the percent inside a Viewport (B#32)", () => {
    expect(renderZoomControlHtml({})).toMatch(/data-zoom-in hidden>View</);
  });
});

describe("Project settings show sizes a person picks (A#27)", () => {
  it("a symbol on a 1/16 in step reads as its fraction", () => {
    expect(symbolSizeText(0.375)).toBe("3/8");
    expect(symbolSizeText(0.25)).toBe("1/4");
    expect(symbolSizeText(0.5)).toBe("1/2");
    expect(symbolSizeText(1)).toBe("1");
    expect(symbolSizeText(1.5)).toBe("1 1/2");
    expect(symbolSizeText(0.3)).toBe("0.3");
  });

  it("tags read to a tenth", () => {
    expect(tagSizeText(6.1875)).toBe("6.2");
    expect(tagSizeText(9)).toBe("9");
  });
});

describe("the Blocks panel (B#9, B#10, B#21, B#22, B#24, B#34)", () => {
  it("New Block names the Category, with an example prefix no Block uses", () => {
    const html = newBlockDialogHtml(createProject({ name: "Seven" }));
    expect(html).toContain("<label>Category<input");
    expect(html).not.toContain("<label>Group<");
    expect(html).toContain('placeholder="Pool alarm"');
    expect(html).toContain('placeholder="PA"');
  });

  it("a Block outside the Schedules swaps to its Category's other Blocks, keeping its tag", () => {
    const panel = src("src/shell/selection-panel.ts");
    expect(panel).toMatch(/data-pp-block-plain/);
    expect(panel).toMatch(/type: "setDeviceBlock", deviceIds: \[field\.dataset\.deviceId\]/);
    expect(panel).toMatch(/The only Block in its Category/);
  });

  it("a refused tag says why without covering the next row", () => {
    expect(src("src/shell/selection-panel.ts")).toMatch(/sayAtField\(field, why, \(\) => \{/);
  });

  it("flowed group names wrap to two lines on a shared row height", () => {
    const css = src("src/styles/panels.css");
    expect(css).toMatch(/\.cat-flow \.cat \{\s*display: grid;\s*grid-row: span 2;\s*grid-template-rows: subgrid;/);
    expect(css).toMatch(/\.cat-flow \.cat-name \{[^}]*-webkit-line-clamp: 2;/);
  });

  it("the bar's Typical list puts other kinds behind one row", () => {
    expect(src("src/sheet/selection-bar.ts")).toMatch(/kind: "sub", id: "typical-other-kinds", label: "Other kinds"/);
  });

  it("the dragged ghost wears the next tag", () => {
    expect(src("src/sheet/stencil.ts")).toMatch(/renderDeviceGhostHtml\(block, nextTagPreview\(/);
  });
});

describe("Renumber chips stay readable (B#14)", () => {
  it("chips that would overlap stack up, and the rotate grip hides", () => {
    expect(src("src/sheet/renumber-ui.ts")).toMatch(/unstackBadges\(badges\);/);
    expect(src("src/styles/workflow.css")).toMatch(/body\.is-renumbering \.kit-rotate \{\s*display: none;/);
  });
});
