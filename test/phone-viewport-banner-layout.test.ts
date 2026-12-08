import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { breakpointFor } from "../src/shell/layout.ts";

function blockFor(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`Missing CSS block for ${selector}`);
  return match[1]!;
}

describe("phone Viewport mode strip layout and Done re-centering (#631)", () => {
  it("reserves a dedicated top grid row on phone so the page/sync chip and mode strip never overlap each other or the plan", () => {
    const chrome = readFileSync("src/styles/chrome.css", "utf8");
    const editMode = readFileSync("src/styles/edit-mode.css", "utf8");

    // Phone grid has an explicit `top` row above `desk` and `bar`.
    const phoneFrame = blockFor(chrome, "#app .desk-stack.is-phone");
    expect(phoneFrame).toMatch(/grid-template-rows:\s*auto\s+minmax\(0,\s*1fr\)/);
    expect(phoneFrame).toMatch(/grid-template-areas:\s*"top"\s+"desk"\s+"bar"/);

    // Top chrome stacks vertically in its own row above `.region-desk`.
    const topRegion = blockFor(chrome, ".is-phone .region-canvas-top");
    expect(topRegion).toContain("grid-area: top;");
    expect(topRegion).toContain("display: flex;");
    expect(topRegion).toContain("flex-direction: column;");

    // Page/sync chip stays in normal flow as row 1 inside `.region-canvas-top`.
    const phoneChip = blockFor(chrome, ".is-phone .phone-chip");
    expect(phoneChip).toContain("position: static;");
    expect(phoneChip).toContain("order: 1;");
    expect(phoneChip).not.toContain("position: absolute;");

    // Any active edit mode strip (Viewport, Title block, Move plan) stacks in flow as row 2
    // with zero desktop width animation or min-width overflow.
    const phoneStripHost = blockFor(editMode, ".is-phone .sheet-tabs:has(> .sheet-tab-card > .mode-strip:not(.is-ghost))");
    expect(phoneStripHost).toContain("order: 2;");
    expect(phoneStripHost).toContain("position: static;");
    expect(phoneStripHost).toContain("min-width: 0;");
    expect(phoneStripHost).toContain("width: 100%;");
    expect(phoneStripHost).toContain("animation: none;");

    // Toasts drop below the full top chrome row regardless of whether a mode strip is visible or wrapped.
    const phoneToast = blockFor(chrome, ".is-phone .toast-stack");
    expect(phoneToast).toContain("top: calc(100% + var(--sp-2));");
    const modeToast = blockFor(editMode, ".is-phone .region-canvas-top:has(.mode-strip) .toast-stack");
    expect(modeToast).toContain("top: calc(100% + var(--sp-2));");
  });

  it("keeps desktop top-chrome floating layout unchanged", () => {
    const chrome = readFileSync("src/styles/chrome.css", "utf8");

    const desktopFrame = blockFor(chrome, "#app .desk-stack[data-app-frame]");
    expect(desktopFrame).toMatch(/grid-template-areas:\s*"tabs tabs tabs tabs"\s*"rail panel desk right";/);

    const canvasTop = blockFor(chrome, ".region-canvas-top");
    expect(canvasTop).toContain("grid-area: desk;");
    expect(canvasTop).toContain("pointer-events: none;");

    const sheetTabs = blockFor(chrome, ".sheet-tabs");
    expect(sheetTabs).toContain("position: absolute;");
  });

  it("re-centers the phone canvas on Viewport exit and Device card close and aligns phone width check with layout breakpoints", () => {
    expect(breakpointFor(390)).toBe("phone");
    expect(breakpointFor(626)).toBe("phone");
    expect(breakpointFor(767)).toBe("phone");
    expect(breakpointFor(768)).toBe("narrow");
    expect(breakpointFor(1440)).toBe("wide");

    const desk = readFileSync("src/sheet/desk.ts", "utf8");
    const deviceCard = readFileSync("src/sheet/device-card.ts", "utf8");
    const framePick = readFileSync("src/sheet/frame-pick.ts", "utf8");

    // Desk uses layout breakpoint rather than legacy 720px threshold. A phone fit puts the paper at
    // the top of the desk, under the top chrome row, not centred with a gray band above (critique 7,
    // review7-leftovers-walk "the phone's paper sits under the Sheet pill").
    expect(desk).toContain('breakpointFor(window.innerWidth) === "phone"');
    expect(desk).toContain("const top = phone ? PHONE_PAPER_TOP : 0;");
    expect(desk).toContain("leftViewportOnPhone");
    expect(desk).toContain("refitPhoneCanvas()");
    // #816 ties the desk's listeners to its lifetime (#843).
    expect(desk).toContain('window.addEventListener("plot:device-card-closed", onDeviceCardClosed, { signal: lifetime.signal });');

    // DeskRect tracks top edge so top-chrome height changes on phone trigger refit instead of holdFit.
    expect(desk).toMatch(/type DeskRect = \{[^}]*readonly top: number;/);
    expect(desk).toMatch(/onlyBottomEdge[\s\S]*?Math\.abs\(was\.top - now\.top\) < 1/);

    // Device card tracks inspector scroll and notifies desk to re-center on close/deselect.
    expect(deviceCard).toContain("cardScrolled = true;");
    expect(deviceCard).toContain('new CustomEvent("plot:device-card-closed")');

    // Frame pick hint stays below the desk's top edge (never over phone top chrome).
    expect(framePick).toContain('edge.closest<HTMLElement>("[data-desk]")?.getBoundingClientRect().top ?? 0');
  });
});
