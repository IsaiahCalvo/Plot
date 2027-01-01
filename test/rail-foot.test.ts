import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chromeState, setChromeState } from "../src/shell/chrome-state.ts";
import { barsSize, resetBarsSize, setBarsSize } from "../src/shell/bottom-bars.ts";
import { propsFold, resetPropsFold, setPropsOpen } from "../src/shell/props-fold.ts";
import { railAccountHtml, railFootHtml, toolbarsMenuHtml } from "../src/shell/rail-foot.ts";
import { applyWorkspace, deleteWorkspace, loadWorkspaces, saveWorkspace, WORKSPACES_KEY, WORKSPACES_MAX } from "../src/shell/workspaces.ts";
import { readStyle } from "./styles.ts";

// Isaiah, 2026-12-24 (KAL-999): the bottom left of every app holds show or hide toolbars, keyboard
// shortcuts, history and your picture, as Survey's does. Your picture is nowhere else.

const kept = new Map<string, string>();

beforeEach(() => {
  kept.clear();
  globalThis.localStorage = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) } as unknown as Storage;
});

afterEach(() => {
  delete (globalThis as { localStorage?: Storage }).localStorage;
  resetBarsSize();
  resetPropsFold();
  setChromeState({ leftPanel: null, flyout: null });
});

describe("the foot of the left rail", () => {
  it("reads Toolbars, Keyboard shortcuts, History, then your picture with the save dot on it", () => {
    const html = railFootHtml();
    const order = ['data-flyout="bars"', "data-open-shortcuts", 'data-left-panel="history"', "data-home-profile-chip", "data-save-state"].map((needle) => html.indexOf(needle));
    expect(order.every((at) => at >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    expect(html).toContain('data-tip="Show or hide toolbars"');
    expect(html).toContain('data-tip="Keyboard shortcuts"');
  });

  it("shows the name's letters and names the email in the tip", () => {
    const html = railAccountHtml({ available: true, email: "sam@example.com", userId: "u-1", name: "Sam Lee" });
    expect(html).toContain(">SL</button>");
    expect(html).toContain('data-tip="sam@example.com"');
    expect(railAccountHtml({ available: true, email: '"<b>@x.com', userId: "u", name: "<b>" })).not.toContain("<b>");
  });

  it("the Toolbars card says what is on, and hides Compact while the bar is away", () => {
    setBarsSize("small");
    expect(toolbarsMenuHtml()).toMatch(/data-toolbars-switch="shown" aria-checked="true"/);
    expect(toolbarsMenuHtml()).toMatch(/data-toolbars-switch="compact" aria-checked="true"/);
    setBarsSize("hidden");
    expect(toolbarsMenuHtml()).toMatch(/data-toolbars-switch="shown" aria-checked="false"/);
    expect(toolbarsMenuHtml()).toMatch(/data-toolbars-switch="compact" aria-checked="false" hidden/);
  });

  it("keeps Survey's 48px rail and 40px buttons, and scrolls the list, never the foot", () => {
    expect(readStyle("tokens")).toContain("--w-rail-strip: var(--kv-size-rail)");
    const sizes = readFileSync(new URL("../src/vendor/survey-feel/suite-tokens.css", import.meta.url), "utf8");
    expect(sizes).toContain("--kv-size-rail: 48px");
    expect(sizes).toContain("--kv-size-rail-item: 40px");
    expect(readFileSync(new URL("../src/styles/rail-foot.css", import.meta.url), "utf8")).toMatch(/\.rail-list \{[^}]*overflow/);
  });
});

describe("Workspaces", () => {
  it("saves how the screen is laid out and puts it back", () => {
    setBarsSize("large");
    setPropsOpen(false);
    setChromeState({ leftPanel: "layers" });
    const saved = saveWorkspace("  Drawing   day ")!;
    expect(saved.name).toBe("Drawing day");
    setBarsSize("small");
    setPropsOpen(true);
    setChromeState({ leftPanel: null });
    expect(applyWorkspace(saved.id)).toBe(true);
    expect(barsSize.get()).toBe("large");
    expect(propsFold.get().open).toBe(false);
    expect(chromeState().leftPanel).toBe("layers");
  });

  it("replaces one of the same name, deletes, refuses a blank name and caps the list", () => {
    const first = saveWorkspace("Notes")!;
    expect(saveWorkspace("notes")!.id).toBe(first.id);
    expect(loadWorkspaces()).toHaveLength(1);
    expect(saveWorkspace("   ")).toBeNull();
    deleteWorkspace(first.id);
    expect(loadWorkspaces()).toEqual([]);
    for (let i = 0; i < WORKSPACES_MAX + 3; i += 1) saveWorkspace(`w${i}`);
    expect(loadWorkspaces()).toHaveLength(WORKSPACES_MAX);
  });

  it("reads a damaged list as empty, and an unknown panel as none", () => {
    kept.set(WORKSPACES_KEY, "{oops");
    expect(loadWorkspaces()).toEqual([]);
    kept.set(WORKSPACES_KEY, JSON.stringify([{ id: "a", name: "A", layout: { bars: "giant", leftPanel: "gone" } }, null]));
    expect(loadWorkspaces()).toEqual([{ id: "a", name: "A", layout: { bars: "small", leftPanel: null, props: true } }]);
  });
});
