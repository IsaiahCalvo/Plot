import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setAccountSource, type AccountView } from "../src/shell/head-menus.ts";
import { cancelEditProfile, deleteAccountFlow, downloadMyDataFlow, drawingHtml, generalHtml, installSettingsWindow, saveEditProfile, setDeleteAccountDialogs, startEditProfile, typeProfileName } from "../src/shell/settings-window.ts";
import { homeConfirm, homeTypedConfirm } from "../src/shell/home-dialog.ts";
import { profileNameMetadata, profileNameParts, profileNameProblem } from "../src/suite/profile-name.ts";
import {
  ACCOUNT_DELETION_ERROR_TEXT,
  ACCOUNT_DELETION_NETWORK_ERROR_TEXT,
  DELETE_ACCOUNT_CONFIRM,
  DELETE_ACCOUNT_PROMPT,
  deleteAccountButtonState,
  isAccountDeletionConfirmed,
  requestAccountDeletion,
} from "../src/suite/account-deletion.ts";
import { forgetAccountMarks } from "../src/shell/home-marks-account.ts";

// The shared Kal Voe account, faked: no test ever reaches Survey's delete-account.
type FakeFn = (...args: unknown[]) => Promise<unknown>;
const fake = vi.hoisted(() => ({ invoke: (async () => ({})) as FakeFn, signOut: (async () => ({ error: null })) as FakeFn }));
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    functions: { invoke: (...args: unknown[]) => fake.invoke(...args) },
    rpc: async () => ({ data: [], error: null }),
    auth: {
      signInWithPassword: async ({ email }: { email: string }) => ({ data: { user: { id: "user-1", email, user_metadata: {} } }, error: null }),
      signOut: (...args: unknown[]) => fake.signOut(...args),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      getSession: async () => ({ data: { session: null }, error: null }),
    },
  }),
}));

// KAL-907 (suite Home parity, Survey is the standard): Settings > General laid out as Survey's
// AccountSettings General tab. Profile is First name / Last name / Email rows with Edit profile in the
// heading line; Display is one Appearance row with Light | Dark | Match system on its right; Account is
// Survey's rows, words left and a button right, Delete account last (on the hosted Plot, as Your data).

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

  it("Account: Sign out in Survey's words; off the hosted Plot there is no Delete account (as Your data)", () => {
    const html = generalHtml(signedIn);
    const account = html.slice(html.indexOf(">Account<"));
    expect(account).toMatch(/<span class="settings-row-name">Sign out<\/span><span class="settings-row-hint">Sign out of Plot on this device.<\/span><\/div><div class="settings-row-value"><button type="button" class="settings-btn" data-settings-act="sign-out">Sign out<\/button>/);
    expect(account).toContain("settings-action-row");
    expect(html).not.toMatch(/Delete account/);
    expect(html).not.toContain("Your Project files stay on this computer.");
    expect(html).not.toContain("Sign out of Plot<");
  });

  it("Account: signed in, the hosted Plot's Your data is Survey's Download my data; signed out it keeps the jobs file", () => {
    const html = withDocument(true, () => generalHtml(signedIn));
    expect(titles(html)).toEqual(["Profile", "Display", "Account"]);
    expect(html).not.toContain("Browser jobs");
    const account = html.slice(html.indexOf(">Account<"));
    expect(account).toMatch(/<span class="settings-row-name">Your data<\/span><span class="settings-row-hint">One ZIP file with your Plot jobs and the jobs saved in this browser, /);
    expect(account).toMatch(/<button type="button" class="settings-btn" data-settings-act="download-my-data">Download my data<\/button>/);
    expect(account).not.toContain("data-download-browser-jobs");
    // Your data first, then Sign out, as Survey.
    expect(account.indexOf("Your data")).toBeLessThan(account.indexOf("data-settings-act=\"sign-out\""));
    // Signed out, the hosted Plot still offers the file, under Account.
    const out = withDocument(true, () => generalHtml({ available: true, email: null }));
    expect(titles(out)).toEqual(["Profile", "Display", "Account"]);
    expect(out).not.toContain("sign-out");
    expect(out).toMatch(/<span class="settings-row-name">Your data<\/span><span class="settings-row-hint">One file with the jobs saved in this browser.<\/span>/);
    expect(out).toMatch(/<button type="button" class="settings-btn" data-download-browser-jobs>Download my jobs as a file<\/button>/);
    expect(out).toContain('role="status" data-download-browser-jobs-status');
    // Where Plot can't reach the account, the jobs file too.
    expect(withDocument(true, () => generalHtml({ ...signedIn, available: false }))).toContain("data-download-browser-jobs>Download my jobs as a file<");
  });

  it("Edit profile: Survey's form in place of Profile, then back with Cancel", () => {
    setAccountSource(() => signedIn);
    withDocument(false, () => startEditProfile());
    const html = generalHtml(signedIn);
    expect(titles(html)).toEqual(["Profile"]);
    expect(html).toContain("data-settings-profile-form");
    expect(html).toMatch(/<label for="settings-first-name">First name<\/label><input id="settings-first-name" name="first" type="text" value="Isaiah" autocomplete="given-name"/);
    expect(html).toMatch(/<label for="settings-last-name">Last name<\/label><input id="settings-last-name" name="last" type="text" value="Calvo" autocomplete="family-name"/);
    expect(html).toMatch(/<input id="settings-email" data-kind="name" type="email" value="isaiah@example.com" autocomplete="email" disabled>/);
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
    expect(rule("[data-settings-window] .settings-group-title")).toMatch(/margin: 0 0 16px;[\s\S]*font: 700 15px \/ normal var\(--font-ui\);[\s\S]*letter-spacing: -0\.02em;/);
    expect(rule("[data-settings-window] .settings-group + .settings-group")).toMatch(/margin-top: 14px;\s*padding-top: 14px;\s*border-top: 1px solid var\(--hairline-mid\);/);
  });

  it("rows: words left, control right, 16px apart, 18px between rows; titles 13/600, hints 12/1.45", () => {
    expect(rule("[data-settings-window] .settings-row")).toMatch(/display: flex;[\s\S]*justify-content: space-between;[\s\S]*gap: 16px;/);
    expect(rule("[data-settings-window] .settings-row + .settings-row")).toContain("margin-top: 18px;");
    expect(rule("[data-settings-window] .settings-action-row")).toContain("align-items: center;");
    expect(rule("[data-settings-window] .settings-row-name")).toContain("font: 600 13px / normal var(--font-ui);");
    expect(rule("[data-settings-window] .settings-row-hint")).toContain("font: 400 12px / 1.45 var(--font-ui);");
  });

  it("Profile rows: a 120px label column, 10px rows with a hairline between, 12px labels and 13px values", () => {
    expect(rule("[data-settings-window] .settings-profile-row")).toMatch(/grid-template-columns: 120px minmax\(0, 1fr\);[\s\S]*gap: 16px;[\s\S]*padding: 10px 0;/);
    expect(rule("[data-settings-window] .settings-profile-row + .settings-profile-row")).toContain("border-top: 1px solid var(--hairline-mid);");
    expect(rule("[data-settings-window] .settings-profile-row dt")).toContain("font: 500 12px / normal var(--font-ui);");
    expect(rule("[data-settings-window] .settings-profile-row dd")).toContain("font: 400 13px / normal var(--font-ui);");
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

describe("Settings > General > Account > Delete account (KAL-907, Survey's)", () => {
  const hostedGeneral = (view: AccountView = signedIn) => withDocument(true, () => generalHtml(view));

  it("the row: last in Account, Survey's words, the small red button; hosted, signed in and reachable only", () => {
    const html = hostedGeneral();
    const account = html.slice(html.indexOf(">Account<"));
    expect(account).toMatch(/<div class="settings-row settings-action-row settings-danger-zone" data-pref-row="delete-account"><div class="settings-row-words"><span class="settings-row-name">Delete account<\/span><span class="settings-row-hint">Permanently remove your account and its data.<\/span><\/div><div class="settings-row-value"><button type="button" class="settings-btn is-danger" data-settings-act="delete-account">Delete account<\/button><\/div><\/div>/);
    // Your data, Sign out, then Delete account, as Survey.
    expect(account.indexOf("Your data")).toBeLessThan(account.indexOf('data-settings-act="sign-out"'));
    expect(account.indexOf('data-settings-act="sign-out"')).toBeLessThan(account.indexOf('data-settings-act="delete-account"'));
    // Not on a Plot that isn't hosted (as Your data), not signed out, not where Plot can't reach the account.
    expect(generalHtml(signedIn)).not.toContain("delete-account");
    expect(hostedGeneral({ available: true, email: null })).not.toContain("delete-account");
    expect(hostedGeneral({ ...signedIn, available: false })).not.toContain("delete-account");
  });

  it("the red button is Survey's .account-btn-danger.account-btn-sm: soft red wash, red line, red words, 600", () => {
    const red = rule("[data-settings-window] .settings-btn.is-danger");
    expect(red).toContain("border-color: var(--error);");
    expect(red).toContain("background: color-mix(in srgb, var(--error) 16%, transparent);");
    expect(red).toContain("color: var(--error-text);");
    expect(red).toContain("font-weight: 600;");
    expect(rule("[data-settings-window] .settings-btn.is-danger:hover:not(:disabled)")).toContain("color-mix(in srgb, var(--error) 28%, transparent)");
    expect(rule("[data-settings-window] .settings-btn.is-danger:disabled")).toContain("color: var(--ink-off);");
  });

  it("the words: Survey's two dialogs, and one sentence that it is the account for all three apps", () => {
    expect(DELETE_ACCOUNT_PROMPT.title).toBe("Delete account");
    expect(DELETE_ACCOUNT_PROMPT.message).toBe(
      "This permanently removes your account, your documents, projects, issues, survey photos and audio, and the Walkthru walks you own, also for everyone you shared them with. Documents other people own stay with them, and walks in a shared Walkthru organization go to its next member. It is one account for Survey, Walkthru and Plot, so it is removed from all three.",
    );
    expect(DELETE_ACCOUNT_PROMPT.label).toBe("Type DELETE to continue");
    expect(DELETE_ACCOUNT_PROMPT.confirm).toBe("Continue");
    expect(DELETE_ACCOUNT_CONFIRM).toEqual({
      title: "Delete account?",
      message: "This cannot be undone. Your account and its data will be removed and you will be signed out.",
      confirm: "Delete account",
    });
    expect(isAccountDeletionConfirmed(" DELETE ")).toBe(true);
    expect(isAccountDeletionConfirmed("delete")).toBe(false);
    expect(isAccountDeletionConfirmed(null)).toBe(false);
    expect(deleteAccountButtonState()).toEqual({ disabled: false, label: "Delete account" });
    expect(deleteAccountButtonState({ loading: true })).toEqual({ disabled: true, label: "Deleting account…" });
  });

  function install(deleteAccount: () => Promise<void>) {
    delete (globalThis as Record<string, unknown>).__plotSettingsWindow;
    installSettingsWindow({ signIn: () => {}, signOut: () => {}, shortcuts: () => {}, toolSets: () => {}, deleteAccount });
  }

  async function run<T>(work: () => Promise<T>): Promise<T> {
    const saved = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = { documentElement: { dataset: { plotHosted: "" } }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} };
    try {
      return await work();
    } finally {
      (globalThis as { document?: unknown }).document = saved;
    }
  }

  afterEach(() => setDeleteAccountDialogs({ prompt: homeTypedConfirm, confirm: homeConfirm }));

  it("the confirm flow: type DELETE (Continue waits for it), confirm, then one call; Cancel at either step calls nothing", async () => {
    setAccountSource(() => signedIn);
    const removed = vi.fn(async () => {});
    const prompt = vi.fn(async (input: Parameters<typeof homeTypedConfirm>[0]) => {
      // Continue stays off until the right word is typed.
      expect(input.canSubmit("")).toBe(false);
      expect(input.canSubmit("DELET")).toBe(false);
      expect(input.canSubmit("DELETE")).toBe(true);
      return "DELETE" as string | null;
    });
    const confirm = vi.fn(async () => true);
    setDeleteAccountDialogs({ prompt, confirm });
    await run(async () => {
      install(removed);
      // Cancel the first dialog: nothing more is asked or sent.
      prompt.mockResolvedValueOnce(null);
      await deleteAccountFlow();
      expect(confirm).not.toHaveBeenCalled();
      expect(removed).not.toHaveBeenCalled();
      // Cancel the second: nothing is sent.
      confirm.mockResolvedValueOnce(false);
      await deleteAccountFlow();
      expect(removed).not.toHaveBeenCalled();
      // Both answered: the account goes.
      await deleteAccountFlow();
      expect(removed).toHaveBeenCalledTimes(1);
    });
    expect(prompt).toHaveBeenLastCalledWith({ ...DELETE_ACCOUNT_PROMPT, danger: true, canSubmit: isAccountDeletionConfirmed });
    expect(confirm).toHaveBeenLastCalledWith({ ...DELETE_ACCOUNT_CONFIRM, danger: true });
  });

  it("a wrong word is Survey's note, and nothing is sent", async () => {
    setAccountSource(() => signedIn);
    const removed = vi.fn(async () => {});
    setDeleteAccountDialogs({ prompt: async () => "delete", confirm: async () => true });
    await run(async () => {
      install(removed);
      await deleteAccountFlow();
    });
    expect(removed).not.toHaveBeenCalled();
    expect(hostedGeneral()).toContain('<div class="settings-note is-error" role="alert">Type DELETE to confirm account deletion.</div>');
  });

  it("on its way the button reads Deleting account… and is off; a failure shows Survey's words and the button comes back", async () => {
    setAccountSource(() => signedIn);
    let fail: (error: Error) => void = () => {};
    const removed = vi.fn(() => new Promise<void>((_resolve, reject) => { fail = reject; }));
    setDeleteAccountDialogs({ prompt: async () => "DELETE", confirm: async () => true });
    await run(async () => {
      install(removed);
      const going = deleteAccountFlow();
      await vi.waitFor(() => expect(removed).toHaveBeenCalled());
      expect(withDocument(true, () => generalHtml(signedIn))).toContain('class="settings-btn is-danger" data-settings-act="delete-account" disabled>Deleting account…</button>');
      // A second press while one is on its way sends nothing more.
      await deleteAccountFlow();
      expect(removed).toHaveBeenCalledTimes(1);
      fail(new Error(ACCOUNT_DELETION_ERROR_TEXT[503]));
      await going;
    });
    const after = hostedGeneral();
    expect(after).toContain(`<div class="settings-note is-error" role="alert">We couldn't cancel your subscription safely, so nothing was deleted. Try again or contact support.</div>`);
    expect(after).toContain('data-settings-act="delete-account">Delete account</button>');
  });

  it("the request: one POST to Survey's delete-account with { confirmation: \"DELETE\" }; Survey's words for each failure", async () => {
    const invoke = vi.fn(async () => ({ data: { deleted: true }, error: null }));
    await expect(requestAccountDeletion({ invoke })).resolves.toEqual({ deleted: true });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("delete-account", { body: { confirmation: "DELETE" } });
    const status = (code: number) => ({ invoke: async () => ({ data: null, error: { context: { status: code } } }) });
    await expect(requestAccountDeletion(status(401))).rejects.toThrow("You were signed out. Sign in again, then delete your account.");
    await expect(requestAccountDeletion(status(403))).rejects.toThrow("Your account can't be deleted from a connected agent. Sign in yourself to delete it.");
    await expect(requestAccountDeletion(status(503))).rejects.toThrow(ACCOUNT_DELETION_ERROR_TEXT[503]);
    await expect(requestAccountDeletion(status(502))).rejects.toThrow("Your account couldn't be fully deleted. Try again or contact support.");
    await expect(requestAccountDeletion({ invoke: async () => ({ data: null, error: new Error("Failed to send a request to the Edge Function") }) })).rejects.toThrow(ACCOUNT_DELETION_NETWORK_ERROR_TEXT);
    await expect(requestAccountDeletion({ invoke: async () => ({ data: { deleted: false }, error: null }) })).rejects.toThrow("Account deletion did not complete.");
  });

  it("success signs out here (local scope) and forgets this device's copy of that account; a failure leaves Plot signed in", async () => {
    const store = new Map<string, string>();
    const local = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const savedStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
    Object.defineProperty(globalThis, "localStorage", { value: local, configurable: true, writable: true });
    try {
      const account = await import("../src/suite/suite-account.ts");
      fake.signOut = vi.fn(async () => ({ error: null }));
      await account.signIn("isaiah@example.com", "not-a-real-password");
      expect(account.suiteState().userId).toBe("user-1");
      store.set("plot.suite.projects.v1:user-1", "[]");
      store.set("plot.suite.projects.v1:someone-else", "[]");

      // A refusal: Survey's words, still signed in, nothing forgotten.
      fake.invoke = vi.fn(async () => ({ data: null, error: { context: { status: 500 } } }));
      await expect(account.deleteAccount()).rejects.toThrow(ACCOUNT_DELETION_ERROR_TEXT[500]);
      expect(fake.signOut).not.toHaveBeenCalled();
      expect(account.suiteState().userId).toBe("user-1");
      expect(store.has("plot.suite.projects.v1:user-1")).toBe(true);

      // Deleted: signed out on this device only, that account's Project list forgotten, others kept.
      fake.invoke = vi.fn(async () => ({ data: { deleted: true }, error: null }));
      await expect(account.deleteAccount()).resolves.toBe("user-1");
      expect(fake.invoke).toHaveBeenCalledWith("delete-account", { body: { confirmation: "DELETE" } });
      expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
      expect(account.suiteState().userId).toBeNull();
      expect(account.suiteState().email).toBeNull();
      expect(store.has("plot.suite.projects.v1:user-1")).toBe(false);
      expect(store.has("plot.suite.projects.v1:someone-else")).toBe(true);
    } finally {
      if (savedStorage) Object.defineProperty(globalThis, "localStorage", savedStorage);
      else delete (globalThis as { localStorage?: unknown }).localStorage;
    }
  });

  it("forgets that account's labels, Last opened and unsent changes on this device; the guest's and others' stay", () => {
    const store = new Map<string, string>([
      ["plot.home.labels.v1", JSON.stringify({ "user-1": { a: ["Done"] }, guest: { b: ["Mine"] }, "user-2": { c: ["X"] } })],
      ["plot.home.opened.v1", JSON.stringify({ "user-1": { a: "2026-12-01" }, guest: {} })],
      ["plot.home.marks.pending.v1", JSON.stringify({ "user-1": { labels: ["a"], opened: [] } })],
      ["plot.home.marks.uploaded.v1", JSON.stringify({ "user-1": true, "user-2": true })],
    ]);
    const local = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    forgetAccountMarks("user-1", local);
    expect(JSON.parse(store.get("plot.home.labels.v1")!)).toEqual({ guest: { b: ["Mine"] }, "user-2": { c: ["X"] } });
    expect(JSON.parse(store.get("plot.home.opened.v1")!)).toEqual({ guest: {} });
    expect(JSON.parse(store.get("plot.home.marks.pending.v1")!)).toEqual({});
    expect(JSON.parse(store.get("plot.home.marks.uploaded.v1")!)).toEqual({ "user-2": true });
  });
});

describe("Settings > General > Account > Your data (KAL-907, Survey's Download my data)", () => {
  const hostedGeneral = (view: AccountView = signedIn) => withDocument(true, () => generalHtml(view));

  async function hosted<T>(work: () => Promise<T>): Promise<T> {
    const saved = (globalThis as { document?: unknown }).document;
    (globalThis as { document?: unknown }).document = { documentElement: { dataset: { plotHosted: "" } }, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {} };
    try {
      return await work();
    } finally {
      (globalThis as { document?: unknown }).document = saved;
    }
  }

  function install(downloadMyData: NonNullable<Parameters<typeof installSettingsWindow>[0]["downloadMyData"]>) {
    delete (globalThis as Record<string, unknown>).__plotSettingsWindow;
    installSettingsWindow({ signIn: () => {}, signOut: () => {}, shortcuts: () => {}, toolSets: () => {}, downloadMyData });
  }

  it("the row: Survey's words, the hint lists what the ZIP holds, before Sign out", () => {
    const account = hostedGeneral().slice(hostedGeneral().indexOf(">Account<"));
    expect(account).toContain('<div class="settings-row settings-action-row" data-pref-row="your-data"><div class="settings-row-words"><span class="settings-row-name">Your data</span><span class="settings-row-hint">One ZIP file with your Plot jobs and the jobs saved in this browser, your Survey documents, annotations, issues, survey photos and audio, your Walkthru walks, and account details.</span></div><div class="settings-row-value"><button type="button" class="settings-btn" data-settings-act="download-my-data">Download my data</button></div></div>');
    // Not on a Plot that isn't hosted.
    expect(generalHtml(signedIn)).not.toContain("download-my-data");
  });

  it("on its way: Gathering your data…, then Downloading files N of M…, off; then Survey's saved words", async () => {
    setAccountSource(() => signedIn);
    let finish: (result: { parts: number; failures: string[] }) => void = () => {};
    let report: (progress: { done: number; total: number }) => void = () => {};
    const exported = vi.fn((onProgress: (progress: { done: number; total: number }) => void) => new Promise<{ parts: number; failures: string[] }>((resolve) => {
      report = onProgress;
      finish = resolve;
    }));
    await hosted(async () => {
      install(exported);
      const going = downloadMyDataFlow();
      await vi.waitFor(() => expect(exported).toHaveBeenCalled());
      expect(generalHtml(signedIn)).toContain('data-settings-act="download-my-data" disabled>Gathering your data…</button>');
      report({ done: 1, total: 3 });
      expect(generalHtml(signedIn)).toContain('data-settings-act="download-my-data" disabled>Downloading files 1 of 3…</button>');
      // A second press while one is on its way asks for nothing more.
      await downloadMyDataFlow();
      expect(exported).toHaveBeenCalledTimes(1);
      finish({ parts: 1, failures: [] });
      await going;
    });
    const after = hostedGeneral();
    expect(after).toContain('<div class="settings-note is-message" role="status">Your data was saved as a ZIP file.</div>');
    expect(after).toContain('data-settings-act="download-my-data">Download my data</button>');
  });

  it("parts and failed files in Survey's words; a refusal shows Survey's error words", async () => {
    setAccountSource(() => signedIn);
    await hosted(async () => {
      install(async () => ({ parts: 2, failures: ["plot-files/jobs/a/r1.plt: no download link"] }));
      await downloadMyDataFlow();
    });
    expect(hostedGeneral()).toContain("Your data was saved as 2 ZIP files. 1 file(s) could not be downloaded; the list is in errors.txt.");
    await hosted(async () => {
      install(async () => { throw new Error("You were signed out. Sign in again, then download your data."); });
      await downloadMyDataFlow();
    });
    expect(hostedGeneral()).toContain('<div class="settings-note is-error" role="alert">You were signed out. Sign in again, then download your data.</div>');
    await hosted(async () => {
      install(async () => { throw new Error(""); });
      await downloadMyDataFlow();
    });
    expect(hostedGeneral()).toContain(`<div class="settings-note is-error" role="alert">Your data couldn't be downloaded.</div>`);
  });

  it("the shared account's export-account, as the signed-in account, with this browser's jobs", async () => {
    const account = await import("../src/suite/suite-account.ts");
    const { setDeviceJobsReader } = await import("../src/suite/device-jobs.ts");
    fake.invoke = vi.fn(async () => ({ data: { format: 1, exported_at: "2026-12-17T08:00:00.000Z", account: { id: "user-1" }, tables: {}, files: [] }, error: null }));
    const reader = vi.fn(async () => ({ name: "plot-jobs-2026-12-17.json", data: "{}" }));
    setDeviceJobsReader(reader);
    const saved: string[] = [];
    const savedDocument = (globalThis as { document?: unknown }).document;
    const savedUrl = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    (globalThis as { document?: unknown }).document = {
      createElement: () => ({ click() { saved.push((this as unknown as { download: string }).download); }, remove() {} }),
      body: { append() {} },
    };
    URL.createObjectURL = () => "blob:zip";
    URL.revokeObjectURL = () => {};
    try {
      await expect(account.downloadAccountData()).resolves.toEqual({ parts: 1, fileCount: 0, failures: [] });
    } finally {
      (globalThis as { document?: unknown }).document = savedDocument;
      URL.createObjectURL = savedUrl.create;
      URL.revokeObjectURL = savedUrl.revoke;
      setDeviceJobsReader(null);
    }
    expect(fake.invoke).toHaveBeenCalledTimes(1);
    expect(fake.invoke).toHaveBeenCalledWith("export-account", { body: {} });
    expect(reader).toHaveBeenCalledTimes(1);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatch(/^Plot data \d{4}-\d{2}-\d{2}\.zip$/);
  });
});
