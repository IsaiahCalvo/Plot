import { afterEach, describe, expect, it } from "vitest";
import { renderFileMenuHtml } from "../src/sheet/chrome-ui.ts";
import { setAccountSource } from "../src/shell/head-menus.ts";
import { drawingHtml, generalHtml, settingsSections, settingsWindowHtml } from "../src/shell/settings-window.ts";

// Settings (docs/suite/SUITE-RULES.md "Settings"): General first (Profile, Display, then the
// account, as Survey's General, KAL-907), Plot's own tool settings next, and no Subscription,
// since Plot has no plan. The layout itself is checked in kal-907-settings-general.test.ts.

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

  it("General, signed in: Profile (names and email), Display, then Account with Sign out, Survey's sections", () => {
    const html = generalHtml({ available: true, email: "isaiah@example.com", firstName: "Isaiah", lastName: "Calvo" });
    expect(titles(html)).toEqual(["Profile", "Display", "Account"]);
    expect(html).toContain("isaiah@example.com");
    expect(html).toContain('data-settings-act="sign-out"');
    expect(html).toContain('data-settings-act="edit-profile"');
  });

  it("General, signed out: Not signed in with Sign in, and no Account section", () => {
    const html = generalHtml({ available: true, email: null });
    expect(titles(html)).toEqual(["Profile", "Display"]);
    expect(html).toContain("Not signed in");
    expect(html).toContain('data-settings-act="sign-in"');
    expect(html).not.toContain("sign-out");
    expect(html).not.toContain("edit-profile");
  });

  it("General holds Appearance: Light, Dark and Match system, the suite's words (owner 2026-12-17)", () => {
    const html = generalHtml({ available: false, email: null });
    expect(html).toMatch(/data-appearance="light"[^>]*>Light</);
    expect(html).toMatch(/data-appearance="dark"[^>]*>Dark</);
    expect(html).toMatch(/data-appearance="system"[^>]*>Match system</);
    expect(html).toContain('role="group" aria-labelledby="settings-appearance"');
    expect(html).toContain("Light, dark, or the same as this device. Saved on this device.");
    // Inside the round-5 Settings shell, in the General pane.
    const shell = settingsWindowHtml();
    const general = shell.slice(shell.indexOf('data-settings-pane="general"'), shell.indexOf('data-settings-pane="drawing"'));
    expect(general).toContain('data-appearance="system"');
  });

  it("Drawing holds the minimap, Tool sets and Keyboard shortcuts, in Survey's rows", () => {
    const html = drawingHtml();
    expect(html).toContain('class="settings-btn" data-settings-act="tool-sets">Open<');
    expect(html).not.toContain("p-btn");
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
