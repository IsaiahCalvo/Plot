import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setAccountSource, type AccountView } from "../src/shell/head-menus.ts";
import { cancelEditProfile, drawingHtml, generalHtml, installSettingsWindow, saveEditProfile, startEditProfile, typeProfileName } from "../src/shell/settings-window.ts";
import { profileNameMetadata, profileNameParts, profileNameProblem } from "../src/suite/profile-name.ts";

// KAL-907 (suite Home parity, Survey is the standard): Settings > General laid out as Survey's
// AccountSettings General tab. Profile is First name / Last name / Email rows with Edit profile in the
// heading line; Display is one Appearance row with Light | Dark | Match system on its right; Account is
// Survey's rows, words left and a button right. Plot has no Delete account, so that row is left out.

const titles = (html: string): string[] => [...html.matchAll(/<h3 class="settings-group-title"[^>]*>([^<]+)<\/h3>/g)].map((m) => m[1]!);
const css = readFileSync("src/styles/account.css", "utf8");
const rule = (selector: string): string => {
  const at = css.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf("}", at));
};

const signedIn: AccountView = { available: true, email: "isaiah@example.com", firstName: "Isaiah", lastName: "Calvo" };

function withDocument<T>(hosted: boolean, run: () => T): T {
  const saved = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = {
    documentElement: { dataset: hosted ? { plotHosted: "" } : {} },
    querySelectorAll: () => [],
    querySelector: () => null,
  };
  try {
    return run();
  } finally {
    (globalThis as { document?: unknown }).document = saved;
  }
}

afterEach(() => {
  cancelEditProfile();
  setAccountSource(() => ({ available: false, email: null }));
});

describe("Settings > General, Survey's layout (KAL-907)", () => {
  it("Profile: First name, Last name and Email rows, Edit profile at the heading's right, no picture", () => {
    const html = generalHtml(signedIn);
    const profile = html.slice(0, html.indexOf(">Display<"));
    expect(profile).toMatch(/<div class="settings-section-head"><h3 class="settings-group-title" id="settings-profile-heading">Profile<\/h3><button type="button" class="settings-btn" data-settings-act="edit-profile">Edit profile<\/button><\/div>/);
    expect(profile).toMatch(/<dt>First name<\/dt><dd>Isaiah<\/dd>/);
    expect(profile).toMatch(/<dt>Last name<\/dt><dd>Calvo<\/dd>/);
    expect(profile).toMatch(/<dt>Email<\/dt><dd><span class="settings-profile-value">isaiah@example.com<\/span><span class="settings-field-hint">You can't change your email.<\/span><\/dd>/);
    expect(profile.indexOf("First name")).toBeLessThan(profile.indexOf("Last name"));
    expect(profile.indexOf("Last name")).toBeLessThan(profile.indexOf("Email"));
    // Plot's old Profile is gone: the picture and "Signed in with your Survey account".
    expect(html).not.toContain("settings-avatar");
    expect(html).not.toContain("Signed in with your Survey account");
  });

  it("Profile: a name not set reads Not set, in the muted ink", () => {
    const html = generalHtml({ available: true, email: "a@b.co" });
    expect(html).toMatch(/<dt>First name<\/dt><dd class="is-empty">Not set<\/dd>/);
    expect(html).toMatch(/<dt>Last name<\/dt><dd class="is-empty">Not set<\/dd>/);
  });

  it("Profile: where Plot can't reach the account, the rows are read-only and say so", () => {
    const html = generalHtml({ available: false, email: "a@b.co", firstName: "A", lastName: "B" });
    expect(html).not.toContain("edit-profile");
    expect(html).toContain("your name can't be changed in Plot");
  });

  it("Display: one Appearance row, the words left and Light | Dark | Match system right", () => {
    const html = generalHtml(signedIn);
    expect(titles(html)).toEqual(["Profile", "Display", "Account"]);
    expect(html).not.toMatch(/settings-group-title[^>]*>Appearance</);
    const row = html.slice(html.indexOf('data-pref-row="appearance"'), html.indexOf(">Account<"));
    expect(row).toMatch(/<span class="settings-row-name" id="settings-appearance">Appearance<\/span><span class="settings-row-hint">Light, dark, or the same as this device. Saved on this device.<\/span><\/div><div class="settings-row-value"><div class="p-seg" role="group" aria-labelledby="settings-appearance">/);
    expect(row.match(/data-appearance="/g)).toHaveLength(3);
  });

  it("Account: Sign out in Survey's words, and no Delete account (Plot has no way to delete the account)", () => {
    const html = generalHtml(signedIn);
    const account = html.slice(html.indexOf(">Account<"));
    expect(account).toMatch(/<span class="settings-row-name">Sign out<\/span><span class="settings-row-hint">Sign out of Plot on this device.<\/span><\/div><div class="settings-row-value"><button type="button" class="settings-btn" data-settings-act="sign-out">Sign out<\/button>/);
    expect(account).toContain("settings-action-row");
    expect(html).not.toMatch(/Delete account/);
    expect(html).not.toContain("Your Project files stay on this computer.");
    expect(html).not.toContain("Sign out of Plot<");
  });

  it("Account: the hosted Plot's jobs file is Survey's Your data row, keeping Plot's button words", () => {
    const html = withDocument(true, () => generalHtml(signedIn));
    expect(titles(html)).toEqual(["Profile", "Display", "Account"]);
    expect(html).not.toContain("Browser jobs");
    const account = html.slice(html.indexOf(">Account<"));
    expect(account).toMatch(/<span class="settings-row-name">Your data<\/span><span class="settings-row-hint">One file with the jobs saved in this browser.<\/span>/);
    expect(account).toMatch(/<button type="button" class="settings-btn" data-download-browser-jobs>Download my jobs as a file<\/button>/);
    expect(account).toContain('role="status" data-download-browser-jobs-status');
    // Your data first, then Sign out, as Survey.
    expect(account.indexOf("Your data")).toBeLessThan(account.indexOf("data-settings-act=\"sign-out\""));
    // Signed out, the hosted Plot still offers the file, under Account.
    const out = withDocument(true, () => generalHtml({ available: true, email: null }));
    expect(titles(out)).toEqual(["Profile", "Display", "Account"]);
    expect(out).not.toContain("sign-out");
  });

  it("Edit profile: Survey's form in place of Profile, then back with Cancel", () => {
    setAccountSource(() => signedIn);
    withDocument(false, () => startEditProfile());
    const html = generalHtml(signedIn);
    expect(titles(html)).toEqual(["Profile"]);
    expect(html).toContain("data-settings-profile-form");
    expect(html).toMatch(/<label for="settings-first-name">First name<\/label><input id="settings-first-name" name="first" type="text" value="Isaiah" autocomplete="given-name"/);
    expect(html).toMatch(/<label for="settings-last-name">Last name<\/label><input id="settings-last-name" name="last" type="text" value="Calvo" autocomplete="family-name"/);
    expect(html).toMatch(/<input id="settings-email" type="email" value="isaiah@example.com" autocomplete="email" disabled>/);
    expect(html).toContain("You can't change your email.");
    // Nothing changed yet, so Save changes waits.
    expect(html).toMatch(/<button type="submit" class="settings-btn is-primary is-form" disabled data-settings-save-profile>Save changes<\/button>/);
    expect(html).toContain('data-settings-act="cancel-profile">Cancel<');
    withDocument(false, () => cancelEditProfile());
    expect(titles(generalHtml(signedIn))).toEqual(["Profile", "Display", "Account"]);
  });

  it("Save changes: saves the name through the shared account and says so; a problem stays in the form", async () => {
    const saveName = vi.fn(async (first: string, last: string) => (first === "Bad" ? { problem: "Plot couldn’t save your name. Try again." } : { message: `Saved ${first} ${last}.` }));
    setAccountSource(() => signedIn);
    const saved = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = {
      documentElement: { dataset: {} },
      querySelectorAll: () => [],
      querySelector: () => null,
      addEventListener: () => {},
    };
    try {
      delete (globalThis as Record<string, unknown>).__plotSettingsWindow;
      installSettingsWindow({ signIn: () => {}, signOut: () => {}, shortcuts: () => {}, toolSets: () => {}, saveName });
      startEditProfile();
      // Nothing changed: Save changes waits and nothing is sent.
      expect(typeProfileName("first", "Isaiah ")).toBe(false);
      await saveEditProfile();
      expect(saveName).not.toHaveBeenCalled();
      // A changed name wakes Save changes; the save leaves the form and shows Survey's note.
      expect(typeProfileName("first", "Isa")).toBe(true);
      expect(generalHtml(signedIn)).toMatch(/value="Isa"/);
      await saveEditProfile();
      expect(saveName).toHaveBeenLastCalledWith("Isa", "Calvo");
      const after = generalHtml(signedIn);
      expect(after).not.toContain("data-settings-profile-form");
      expect(after).toMatch(/<div class="settings-note is-message" role="status">Saved Isa Calvo.<\/div>/);
      // A refusal keeps the form and what was typed, with the calm alert above it.
      startEditProfile();
      typeProfileName("first", "Bad");
      await saveEditProfile();
      const refused = generalHtml(signedIn);
      expect(refused).toContain("data-settings-profile-form");
      expect(refused).toMatch(/value="Bad"/);
      expect(refused).toContain('<div class="settings-note is-error" role="alert">Plot couldn’t save your name. Try again.</div>');
    } finally {
      (globalThis as { document?: unknown }).document = saved;
    }
  });

  it("Drawing keeps Plot's own settings, in Survey's rows and buttons", () => {
    const html = drawingHtml();
    expect(html).toMatch(/<div class="settings-row"><div class="settings-row-words"><span class="settings-row-name">Minimap<\/span>/);
    expect(html).toMatch(/class="settings-row settings-action-row"><div class="settings-row-words"><span class="settings-row-name">Tool sets<\/span>/);
    expect(html).toContain('class="settings-btn" data-settings-act="shortcuts">Open<');
  });
});

describe("Settings > General, Survey's sizes (AccountSettings.css, ButtonGroup.css)", () => {
  it("sections: 15px 700 headings, 14px and a hairline between sections", () => {
    expect(rule("[data-settings-window] .settings-group-title")).toMatch(/margin: 0 0 16px;[\s\S]*font: 700 15px \/ 1\.4 var\(--font-ui\);[\s\S]*letter-spacing: -0\.02em;/);
    expect(rule("[data-settings-window] .settings-group + .settings-group")).toMatch(/margin-top: 14px;\s*padding-top: 14px;\s*border-top: 1px solid var\(--hairline-mid\);/);
  });

  it("rows: words left, control right, 16px apart, 18px between rows; titles 13/600, hints 12/1.45", () => {
    expect(rule("[data-settings-window] .settings-row")).toMatch(/display: flex;[\s\S]*justify-content: space-between;[\s\S]*gap: 16px;/);
    expect(rule("[data-settings-window] .settings-row + .settings-row")).toContain("margin-top: 18px;");
    expect(rule("[data-settings-window] .settings-action-row")).toContain("align-items: center;");
    expect(rule("[data-settings-window] .settings-row-name")).toContain("font: 600 13px / 1.4 var(--font-ui);");
    expect(rule("[data-settings-window] .settings-row-hint")).toContain("font: 400 12px / 1.45 var(--font-ui);");
  });

  it("Profile rows: a 120px label column, 10px rows with a hairline between, 12px labels and 13px values", () => {
    expect(rule("[data-settings-window] .settings-profile-row")).toMatch(/grid-template-columns: 120px minmax\(0, 1fr\);[\s\S]*gap: 16px;[\s\S]*padding: 10px 0;/);
    expect(rule("[data-settings-window] .settings-profile-row + .settings-profile-row")).toContain("border-top: 1px solid var(--hairline-mid);");
    expect(rule("[data-settings-window] .settings-profile-row dt")).toContain("font: 500 12px / 1.4 var(--font-ui);");
    expect(rule("[data-settings-window] .settings-profile-row dd")).toContain("font: 400 13px / 1.4 var(--font-ui);");
    expect(rule("[data-settings-window] .settings-section-head")).toMatch(/justify-content: space-between;[\s\S]*margin-bottom: 8px;/);
  });

  it("buttons: Survey's small Settings button, 28px, 12px words, the identifying line", () => {
    const btn = rule("[data-settings-window] .settings-btn");
    expect(btn).toContain("min-height: 28px;");
    expect(btn).toContain("padding: 4px 12px;");
    expect(btn).toContain("border: 1px solid var(--edge);");
    expect(btn).toContain("background: transparent;");
    expect(btn).toContain("font: 500 12px / 1.2 var(--font-ui);");
  });

  it("the segmented choice: Survey's small button group, the chosen one neutral (never Plot's blue wash)", () => {
    expect(rule("[data-settings-window] .settings-row .p-seg")).toMatch(/display: inline-flex;[\s\S]*border: 1px solid var\(--hairline-mid\);[\s\S]*border-radius: 6px;[\s\S]*background: var\(--panel\);/);
    const item = rule("[data-settings-window] .settings-row .p-seg-btn");
    expect(item).toContain("min-height: 26px;");
    expect(item).toContain("padding: 0 10px;");
    expect(item).toContain("font: 500 11px / 1.2 var(--font-ui);");
    expect(item).toContain("color: var(--ink-body);");
    const chosen = rule('[data-settings-window] .settings-row .p-seg-btn[aria-pressed="true"]');
    expect(chosen).toContain("background: var(--fill-2);");
    expect(chosen).toContain("font-weight: 600;");
    expect(chosen).not.toContain("accent");
  });

  it("the pressed step is Survey's in each theme: raised-2 in light, ground in dark", () => {
    expect(rule("[data-settings-window]")).toContain("--set-pressed: var(--fill-2);");
    expect(rule('html[data-theme="dark"] [data-settings-window]')).toContain("--set-pressed: var(--pressed);");
  });

  it("Plot's old Profile picture and the large Appearance control are gone", () => {
    expect(css).not.toContain(".settings-avatar");
    expect(css).not.toContain(".settings-group > .p-seg");
  });
});

describe("the account's name (Survey's profileNameParts)", () => {
  it("reads first_name and last_name, or splits full_name / name", () => {
    expect(profileNameParts({ first_name: " Isaiah ", last_name: "Calvo" })).toEqual({ first: "Isaiah", last: "Calvo" });
    expect(profileNameParts({ full_name: "Isaiah  de la Calvo" })).toEqual({ first: "Isaiah", last: "de la Calvo" });
    expect(profileNameParts({ name: "Isaiah" })).toEqual({ first: "Isaiah", last: "" });
    expect(profileNameParts(undefined)).toEqual({ first: "", last: "" });
  });

  it("writes what Survey writes, and asks for both parts", () => {
    expect(profileNameMetadata(" Isaiah ", "Calvo ")).toEqual({ first_name: "Isaiah", last_name: "Calvo", full_name: "Isaiah Calvo" });
    expect(profileNameProblem("Isaiah", " ")).toBe("Enter a first and last name.");
    expect(profileNameProblem("Isaiah", "Calvo")).toBe("");
  });
});
