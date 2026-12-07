import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { cubicBezier, easeOut } from "../src/shell/edge-ease.ts";

/**
 * The second batch of KAL-864 (owner 2026-12-02: nothing jumps or shoves):
 * panel edges, the Schedule band, the desk, the overlaid panels, phone
 * drawers, the file banner and a split view all glide on the suite times.
 */
const read = (path: string): string => readFileSync(path, "utf8");
const css = (name: string): string => read(`src/styles/${name}.css`);

describe("the suite's ease out, in code", () => {
  it("runs from 0 to 1 the way CSS draws cubic-bezier(0.33, 1, 0.68, 1)", () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(2)).toBe(1);
    // Ease out: well past halfway at half time, and never going back.
    expect(easeOut(0.5)).toBeGreaterThan(0.8);
    let last = 0;
    for (let t = 0.05; t <= 1; t += 0.05) {
      const v = easeOut(t);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
    }
  });

  it("solves a straight curve to a straight line", () => {
    const linear = cubicBezier(0.25, 0.25, 0.75, 0.75);
    for (const t of [0.1, 0.3, 0.5, 0.9]) expect(linear(t)).toBeCloseTo(t, 5);
  });
});

describe("panel edges that jump to a new place", () => {
  it("glide on --motion-panel with the desk's fits held: the left panel's edge and the Schedule band's", () => {
    const ease = read("src/shell/edge-ease.ts");
    expect(ease).toContain('motionMs("--motion-panel")');
    expect(ease).toContain('const HOLD_FITS_EVENT = "plot:hold-desk-fits";');
    expect(read("src/shell/panel-resize.ts")).toContain('export const HOLD_FITS_EVENT = "plot:hold-desk-fits";');
    const panel = read("src/shell/panel-resize.ts");
    expect(panel).toMatch(/dblclick[\s\S]*?glideTo\(LEFT_PANEL_MIN\)/);
    expect(panel).toMatch(/event\.key === "End" \? end[\s\S]*?glideTo\(width\)/);
    const dock = read("src/sheet/schedule-dock.ts");
    expect(dock).toContain('edge.addEventListener("dblclick", () => glideHeight(dock, null));');
    expect(dock).toContain("glideHeight(dock, next);");
  });
});

describe("the left panel's slide", () => {
  it("holds the desk's fits for the slide and moves the tabs and the toast with it by a transform", () => {
    const slide = read("src/shell/pane-slide.ts");
    expect(slide).toContain("window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: true }));");
    expect(slide).toContain("window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: false }));");
    expect(slide).toContain('[".sheet-tabs", width + px("--sp-2")]');
    expect(slide).toContain('[".toast-stack", (width + px("--sp-4")) / 2]');
    expect(slide).toMatch(/el\.animate\(\[\{ transform: `translateX\(\$\{from\}px\)` \}, \{ transform: "translateX\(0\)" \}\]/);
  });
});

describe("the Schedule band", () => {
  it("lets its edge resets glide to their end before it keeps the height", () => {
    const dock = read("src/sheet/schedule-dock.ts");
    expect(dock).toContain("const now = gliding ? gliding.to : currentHeight(dock);");
    expect(dock).toContain("setHeight(height === null ? null : to, true);");
  });

  it("holds the plan still at a zoom he chose when only the desk's bottom edge moved", () => {
    const desk = read("src/sheet/desk.ts");
    expect(desk).toContain("onlyBottomEdge(saved.rect, rectNow())");
    expect(desk).toContain("desk.scrollTop = camera.scrollTop + (p.top - saved.paperTop);");
  });
});

describe("right panel folds", () => {
  it("take the collapse time on ease out and mute the scroll they pull back", () => {
    const fold = read("src/shell/pp-fold.ts");
    expect(fold).toContain('motionMs("--motion-collapse")');
    expect(fold).toContain('curve("--ease-out"');
    expect(fold).not.toContain("--dur-grow");
    expect(fold).toContain("muteFoldScroll(sect, ms);");
  });
});

describe("things that move to a new spot", () => {
  it("glide there by a transform: Find as Replace moves it, and the selection bar on a new pick", () => {
    const flip = read("src/shell/flip-glide.ts");
    expect(flip).toContain("el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: \"translate(0, 0)\" }]");
    expect(flip).not.toMatch(/style\.(left|top|width|height)/);
    expect(read("src/sheet/find-ui.ts")).toMatch(/const was = pop\.getBoundingClientRect\(\);[\s\S]*?glideFrom\(pop, was\);/);
    const bar = read("src/sheet/selection-bar.ts");
    expect(bar).toContain("bar.dataset.selBarPick !== pickKey");
    expect(bar).toContain("if (was && was.width > 0 && !bar.hidden) glideFrom(bar, was);");
  });
});

describe("menus and the file banner", () => {
  it("leave as a still copy: a table's filter menu, its Find and Replace box, and the banner", () => {
    const leavers = /const LEAVERS = "([^"]*)"/.exec(read("src/shell/leave-fade.ts"))?.[1] ?? "";
    for (const one of [".sc-filter-menu", ".sc-find-box", ".save-banner"]) expect(leavers.split(", ")).toContain(one);
  });

  it("slides the banner in on --motion-toast and out on --motion-toast-exit, and glides the Projects list", () => {
    const guard = css("save-guard");
    expect(guard).toContain("animation: save-banner-in var(--motion-toast) var(--ease-out);");
    expect(guard).toContain("animation: save-banner-out var(--motion-toast-exit) var(--ease-in) forwards !important;");
    expect(guard).toContain("body:has(> .save-banner:not([hidden]):not(.is-leaving-pop)) .is-landing .landing-body {");
    expect(read("src/shell/save-banner.ts")).toContain('glideFrom(body, was, "--motion-toast")');
  });
});

describe("768 to 1279", () => {
  it("eases the overlaid left panel's foot with the command bar's cross-fade, by a clip, never by `bottom`", () => {
    expect(css("chrome")).not.toMatch(/transition:[^;]*\bbottom\b/);
    const swap = read("src/shell/dock-swap.ts");
    expect(swap).toContain("if (panel && panelWas) glidePanelFoot(panel, panelWas, swapping.ms);");
    expect(swap).toMatch(/clipPath: cut\(-d\) \}, \{ clipPath: open \}/);
    expect(swap).toMatch(/clipPath: open \}, \{ clipPath: cut\(d\) \}/);
  });

  it("the foot's clip leaves room for the shadow, and a shrink keeps the old box until the end", async () => {
    const { glidePanelFoot } = await import("../src/shell/dock-swap.ts");
    const calls: Array<{ frames: Keyframe[]; opts: KeyframeAnimationOptions }> = [];
    let finish: () => void = () => undefined;
    const anim = { cancel: () => undefined, finished: new Promise<void>((r) => { finish = r; }) };
    const style: Record<string, string> = { bottom: "" };
    const rects = [{ bottom: 552, height: 400 }];
    const panel = {
      style,
      getBoundingClientRect: () => rects[0],
      animate: (frames: Keyframe[], opts: KeyframeAnimationOptions) => { calls.push({ frames, opts }); return anim; },
    } as unknown as HTMLElement;
    const saved = { getComputedStyle: globalThis.getComputedStyle, document: globalThis.document };
    Object.assign(globalThis, {
      getComputedStyle: (el: unknown) => ({ bottom: el === panel ? "120px" : "", getPropertyValue: () => "" }),
      document: { documentElement: {} },
    });
    try {
      // Shrink: the foot rose 48px (was 600).
      glidePanelFoot(panel, { bottom: 600 } as DOMRect, 200);
      expect(style.bottom).toBe("72px");
      expect(calls[0]!.frames).toEqual([{ clipPath: "inset(-40px -40px -40px -40px)" }, { clipPath: "inset(-40px -40px 48px -40px)" }]);
      finish();
      await anim.finished;
      await Promise.resolve();
      expect(style.bottom).toBe("");
    } finally {
      Object.assign(globalThis, saved);
    }
  });
});

describe("the properties panel", () => {
  it("eases its column as it opens or shuts, with the desk's fits held, and slides back under the strip shutting", () => {
    const chrome = css("chrome");
    expect(chrome).toMatch(/#app \.desk-stack\.is-props-gliding:not\(\.is-phone\) \{\s*transition: grid-template-columns var\(--motion-panel\) var\(--ease-out\);/);
    expect(chrome).toMatch(/\.is-props-closing\.is-props-shut \.props-panel > :is\(\.props-head, \.props-body\) \{\s*animation: props-slide-shut var\(--motion-panel\) var\(--ease-out\) forwards;/);
    const bind = read("src/shell/bind-chrome.ts");
    expect(bind).toContain("const gliding = glidePropsColumn(frame, fold.open);");
    expect(bind).toContain('frame.classList.add("is-props-gliding");');
    expect(bind).toContain("window.dispatchEvent(new CustomEvent(HOLD_FITS_EVENT, { detail: true }));");
    expect(bind).toContain("glideFrom(strip, was);");
  });
});

describe("phone drawers", () => {
  it("rise from under the bottom bar and sink back on --motion-panel", () => {
    const chrome = css("chrome");
    expect(chrome).toContain("animation: phone-drawer-in var(--motion-panel) var(--ease-out);");
    expect(chrome).toContain("animation: phone-drawer-out var(--motion-panel) var(--ease-out) forwards;");
    expect(chrome).toMatch(/\.is-phone\[data-phone-open="file"\] \.phone-drawer\[data-phone-drawer="file"\],\s*\.is-phone \.is-drawer-leaving \{/);
    expect(chrome).toMatch(/\.is-phone \.region-phone \{[^}]*z-index: calc\(var\(--z-drawer\) \+ 1\);/);
    expect(read("src/shell/pane-slide.ts")).toContain('attributeFilter: ["hidden", "data-phone-open"]');
  });
});

describe("a split view", () => {
  it("glides the desk into and out of its pane with the fits held, and fades the other panes", () => {
    const split = read("src/shell/split-view.ts");
    expect(split).toContain('const ms = reducedMotion() ? 0 : motionMs("--motion-panel");');
    expect(split).toContain("holdDeskFits(true);");
    expect(split).toContain("const fade = fadeHost(r, false);");
    expect(split).toContain("glideInsets(NO_INSETS)) fadeHost(root!, true);");
    expect(split).toContain("if (!dragging && !insetGlide) syncSplitView();");
  });
});
