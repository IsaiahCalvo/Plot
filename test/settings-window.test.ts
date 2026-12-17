import { afterEach, describe, expect, it } from "vitest";
import { renderFileMenuHtml } from "../src/sheet/chrome-ui.ts";
import { setAccountSource } from "../src/shell/head-menus.ts";
import { drawingHtml, generalHtml, settingsSections, settingsWindowHtml } from "../src/shell/settings-window.ts";

// Settings (docs/suite/SUITE-RULES.md "Settings"): General first (Profile, Appearance, then the
// account), Plot's own tool settings next, and no Subscription, since Plot has no plan.

const titles = (html: string): string[] => [...html.matchAll(/<h3 class="settings-group-title"[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]!);

afterEach(() => setAccountSource(() => ({ available: false, email: null })));

describe("the Settings window", () => {
  it("lists General first, then Plot's drawing settings, and leaves Subscription out", () => {
    expect(settingsSections().map((one) => one.label)).toEqual(["General", "Drawing", "Connected services"]);
    const html = settingsWindowHtml();
    expect(html).toContain('data-rail-window-pop="settings"');
    expect(html).toContain(">Settings</h2>");
    expect(html).not.toMatch(/Subscription/);
    expect(html.indexOf('data-settings-tab="general"')).toBeLessThan(html.indexOf('data-settings-tab="drawing"'));
    expect(html).toMatch(/data-settings-tab="general"[^>]*>/);
    expect(html).toMatch(/aria-selected="true" tabindex="0" data-settings-tab="general"/);
  });

  it("General, signed in: Profile with the email, then Account with Sign out (no Appearance: dark only)", () => {
    const html = generalHtml({ available: true, email: "isaiah@example.com" });
    expect(titles(html)).toEqual(["Profile", "Account"]);
    expect(html).toContain("isaiah@example.com");
    expect(html).toContain('data-settings-act="sign-out"');
  });

  it("General, signed out: Not signed in with Sign in, and no Account section", () => {
    const html = generalHtml({ available: true, email: null });
    expect(titles(html)).toEqual(["Profile"]);
    expect(html).toContain("Not signed in");
    expect(html).toContain('data-settings-act="sign-in"');
    expect(html).not.toContain("sign-out");
  });

  it("holds no Appearance choice: Plot is dark only, as Survey (KAL-907 round 5, decision 3)", () => {
    const html = generalHtml({ available: false, email: null });
    expect(html).not.toContain("data-appearance");
  });

  it("Drawing holds the minimap, Tool sets and Keyboard shortcuts", () => {
    const html = drawingHtml();
    expect(html).toContain('data-settings-minimap="on"');
    expect(html).toContain('data-settings-act="tool-sets"');
    expect(html).toContain('data-settings-act="shortcuts"');
  });
});

describe("the File menu", () => {
  it("moved Appearance into Settings and ends with Settings…", () => {
    const html = renderFileMenuHtml({ open: true, projectName: "Desk Job", renameName: "Desk Job", renameError: "", busy: false });
    expect(html).not.toContain("menu-appearance");
    expect(html).not.toContain("data-appearance=");
    expect(html).toContain('data-rail-window="settings"');
    expect(html).toContain("<span>Settings…</span>");
    // The export stays in the File menu too, so nothing he knows moved away.
    expect(html).toContain("data-open-export");
  });
});
