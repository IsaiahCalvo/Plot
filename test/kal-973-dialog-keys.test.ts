import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** KAL-973: Escape shut every dialog but Resize this Page (GitHub 941). */
describe("a dialog a sheet tool opens itself", () => {
  const tools = readFileSync("src/sheet/desk-tools.ts", "utf8");
  const resize = tools.slice(tools.indexOf("const showResizeDialog"), tools.indexOf("openResize = showResizeDialog"));

  it("Resize this Page closes on Escape and applies on Enter", () => {
    expect(resize).toMatch(/event\.key === "Escape"[\s\S]{0,120}dialog\.remove\(\)/);
    expect(resize).toMatch(/\[data-resize-apply\]"\)\?\.addEventListener\("click", apply\)/);
    expect(resize).toMatch(/event\.key === "Enter"[\s\S]{0,220}apply\(\)/);
  });

  it("every file that puts a dialog on the page by hand answers Escape", () => {
    const files = readdirSync("src/sheet").filter((name) => name.endsWith(".ts")).map((name) => [name, readFileSync(`src/sheet/${name}`, "utf8")] as const);
    const deaf = files.filter(([, code]) => /\.className = "dialog-backdrop/.test(code) && !code.includes('"Escape"')).map(([name]) => name);
    // The terminal editor takes its keys in terminal-editor-events.ts.
    expect(deaf).toEqual(["terminal-editor.ts"]);
  });
});
