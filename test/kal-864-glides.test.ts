import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { barKind, crossFades } from "../src/shell/dock-swap.ts";
import { glideMore } from "../src/sheet/stencil.ts";
import { timeMs } from "../src/shell/motion-time.ts";

/**
 * Nothing is pushed or shoved in one frame (KAL-864, owner 2026-12-02): the
 * dock and the command bar cross-fade, and the rest of this file's glides.
 */
const css = (name: string): string => readFileSync(`src/styles/${name}.css`, "utf8");
const like = (classes: string) => ({ matches: (sel: string) => sel.split(",").some((one) => classes.split(" ").includes(one.trim().slice(1))) }) as unknown as Element;

describe("motion times", () => {
  it("reads a CSS time in milliseconds", () => {
    expect(timeMs("200ms")).toBe(200);
    expect(timeMs(" 0.3s")).toBe(300);
    expect(timeMs("0ms")).toBe(0);
    expect(timeMs("")).toBe(0);
    expect(timeMs("auto")).toBe(0);
  });
});

describe("the dock and the command bar", () => {
  it("cross-fade only when one takes the other's place", () => {
    expect(barKind(like("dock"))).toBe("dock");
    expect(barKind(like("dock-search-host is-opening"))).toBe("dock");
    expect(barKind(like("command-stack annot-stack"))).toBe("command");
    expect(barKind(like("renumber-stack"))).toBeNull();
    expect(crossFades("dock", "command")).toBe(true);
    expect(crossFades("command", "dock")).toBe(true);
    expect(crossFades("command", "command")).toBe(false);
    expect(crossFades("dock", "dock")).toBe(false);
    expect(crossFades(null, "command")).toBe(false);
  });

  it("fade on the panel time, the old one's copy taking no press", () => {
    const chrome = css("chrome");
    expect(chrome).toContain("animation: dock-swap-in var(--motion-panel) var(--ease-out) both;");
    expect(chrome).toContain("animation: dock-swap-out var(--motion-panel) var(--ease-out) forwards;");
    expect(chrome).toMatch(/\.dock-slot > \.is-swap-leaving \*\s*\{\s*pointer-events: none !important;/);
    expect(readFileSync("DESIGN.md", "utf8")).not.toContain("swaps to the command bar with no fade");
  });
});

describe("the selection bar", () => {
  it("comes in on the menu time from the side of the pick, and leaves as a still copy that takes no press", () => {
    const edit = css("edit");
    expect(edit).toContain("animation: sel-bar-in var(--motion-menu) var(--ease-out) both;");
    expect(edit).toMatch(/\.selection-bar\.is-below \{\s*--sel-bar-from: -8px;/);
    expect(readFileSync("src/shell/leave-fade.ts", "utf8")).toMatch(/const LEAVERS = "[^"]*\.selection-bar/);
    expect(css("panels")).toMatch(/\.is-leaving-pop \* \{[^}]*pointer-events: none !important;/);
    expect(readFileSync("src/sheet/selection-bar.ts", "utf8")).toContain('bar.classList.toggle("is-below", spot.top > box.top);');
  });
});

describe("the shared fold", () => {
  it("eases one grid row between 0fr and 1fr with a fade, on the collapse time, and hides what it holds when shut", () => {
    const fold = css("fold");
    expect(fold).toMatch(/\.fold \{[^}]*grid-template-rows: 1fr;[^}]*grid-template-rows var\(--motion-collapse\) var\(--ease-out\)/);
    expect(fold).toMatch(/\.fold\.is-shut,[^{]*\{[^}]*grid-template-rows: 0fr;[^}]*visibility: hidden;[^}]*var\(--ease-out\)[^}]*visibility 0s var\(--motion-collapse\)/);
    expect(fold).not.toMatch(/transition:[^;]*\b(height|max-height|all)\b/);
    expect(css("app")).toMatch(/@import "\.\/fold\.css";\s*@import "\.\/states\.css";/);
  });

  it("folds a Template group and its More list in place, never by display none", () => {
    const panels = css("panels");
    expect(panels).not.toMatch(/\.cat\.is-folded \.tiles \{\s*display: none;/);
    expect(panels).not.toMatch(/\.cat\.is-folded \.cat-more \{\s*display: none;/);
    expect(panels).toContain("[data-stencil] .cat.has-more:not(.is-expanded):not(.is-collapsing) .tile.is-more {");
    expect(css("fold")).toContain("[data-stencil] .cat.is-folded > .fold {");
    expect(readFileSync("src/sheet/stencil.ts", "utf8")).toContain('<div class="fold cat-body"><div class="fold-in">');
  });
});

describe("native <details> sections", () => {
  it("ease their content open and shut where the browser can, and stay plain elsewhere", () => {
    const fold = css("fold");
    const block = fold.slice(fold.indexOf("@supports selector(::details-content)"));
    expect(block).toContain(":is(.p-disclosure, .print-spec, .viewport-card-layer-more)::details-content {");
    expect(block).toContain("content-visibility var(--motion-collapse) var(--ease-out) allow-discrete;");
    expect(block).toMatch(/\[open\]::details-content \{[^}]*block-size: auto;[^}]*var\(--ease-out\)/);
    expect(block).not.toMatch(/:is\([^)]*\.sc-/);
    expect(readFileSync("src/shell/scroll-area.ts", "utf8")).toContain('document.addEventListener("toggle"');
  });
});

describe("Find", () => {
  it("fades out as it closes, and folds its Replace row in place", () => {
    expect(readFileSync("src/shell/leave-fade.ts", "utf8")).toMatch(/const LEAVERS = "[^"]*\.find-pop/);
    expect(readFileSync("src/sheet/find-replace-ui.ts", "utf8")).toContain('<div class="fold${open ? "" : " is-shut"}" data-find-replace-fold><div class="fold-in"><div class="find-replace" data-find-replace>');
    expect(readFileSync("src/sheet/find-ui.ts", "utf8")).toContain('pop.querySelector<HTMLElement>("[data-find-replace-fold]")!.classList.toggle("is-shut", !open);');
  });
});

describe("exit times", () => {
  it("leave on the shared exit tokens, on ease in", () => {
    const panels = css("panels");
    expect(panels).toContain("animation: plot-pop-out var(--motion-menu-exit) var(--ease-in) forwards !important;");
    expect(panels).toMatch(/\.toast\.is-leaving-pop,\s*\.toast-stack\.is-leaving-pop \{\s*animation: plot-toast-out var\(--motion-toast-exit\) var\(--ease-in\) forwards !important;/);
    expect(panels).toContain("animation: plot-overlay-out var(--motion-dialog-exit) var(--ease-in) forwards !important;");
    expect(css("workflow")).not.toContain("75ms ease-in-out");
    const desk = readFileSync("src/sheet/desk.ts", "utf8");
    expect(desk).not.toContain("180ms cubic-bezier(0.2, 0, 0, 1)");
    expect(desk.match(/transform var\(--motion-panel\) var\(--ease-out\)/g)?.length).toBe(2);
  });
});

describe("the suite's curves (KAL-864 review)", () => {
  it("folds and the dock swap take ease out both ways; only menus, dialogs and toasts leave on ease in", () => {
    const fold = css("fold");
    expect(fold).not.toContain("var(--ease-in)");
    expect(readFileSync("src/shell/fold.ts", "utf8")).not.toContain("--ease-in");
    expect(css("chrome")).not.toMatch(/dock-swap-out[^;]*var\(--ease-in\)/);
    expect(css("panels")).toContain("animation: cat-more-out var(--motion-collapse) var(--ease-out) both;");
  });
});

describe("Fewer cameras with Reduce motion", () => {
  it("ends with the extra tiles out of the layout, not left in it at opacity 0", () => {
    const saved = { window: globalThis.window, HTMLElement: globalThis.HTMLElement };
    Object.assign(globalThis, { window: { matchMedia: () => ({ matches: true }) }, HTMLElement: class {} });
    try {
      const classes = (start: string[]) => {
        const set = new Set(start);
        return { add: (c: string) => set.add(c), remove: (...cs: string[]) => cs.forEach((c) => set.delete(c)), toggle: (c: string, on: boolean) => (on ? set.add(c) : set.delete(c)), contains: (c: string) => set.has(c), set };
      };
      const body = { parentElement: null, firstElementChild: null, style: {} };
      const list = classes(["cat", "has-more", "is-expanded"]);
      const cat = { classList: list, querySelector: (sel: string) => (sel === ":scope > .cat-body" ? body : null), querySelectorAll: () => [] } as unknown as Element;
      glideMore(cat, false);
      expect([...list.set]).toEqual(["cat", "has-more"]);
      glideMore(cat, true);
      expect([...list.set].sort()).toEqual(["cat", "has-more", "is-expanded"]);
    } finally {
      Object.assign(globalThis, saved);
    }
  });
});

describe("the Schedule band and the table's move outline", () => {
  it("animate no height, left, right or width", () => {
    const panels = css("panels");
    expect(panels).not.toContain(".schedule-dock.is-easing");
    expect(panels).not.toMatch(/transition:[^;]*\b(width|height) var\(--dur-resize\)/);
    expect(panels).toMatch(/\.sc-grid-move\.is-live \{\s*transition: transform var\(--dur-resize\) var\(--ease-out\);\s*\}/);
    const dock = readFileSync("src/sheet/schedule-dock.ts", "utf8");
    // #699 moves the band's top and sides together: one clip on both measured keyframes, with a translation (#843).
    expect(dock).toContain("clipPath: `inset(0 ${width - rect.width}px ${height - rect.height}px 0)`");
    expect(dock).toContain("transform: `translate(${rect.left - base.left}px, ${rect.top - base.top}px)`");
    expect(dock).toContain("dock.animate([keyframe(was), keyframe(now)]");
    expect(dock).not.toContain("is-easing");
  });
});
