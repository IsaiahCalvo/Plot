import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setAccountSource, type AccountView } from "../src/shell/head-menus.ts";
import { cancelName, deleteAccountFlow, saveName as saveTypedName, setDeleteAccountDialogs, startName, typeName } from "../src/shell/settings-account.ts";
import { provideSettingsFrame } from "../src/shell/settings-page.ts";
import { downloadMyDataFlow } from "../src/shell/settings-privacy.ts";
import { installSettingsWindow, settingsPageHtml } from "../src/shell/settings-window.ts";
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

// Settings > Account and the copy of your data in Privacy and data (KAL-907, KAL-1088), Survey's words: who you are,
// your name changed in place, Sign out, Delete account last, and a ZIP of everything. The sizes are the shared file's
// (vendor/survey-feel/home/settingsWindow.css), which the vendor check keeps the same as Survey's.

/** One page as the window draws it, for this person, with its note on top. */
const accountPage = (view: AccountView = signedIn, section = "account"): string => {
  setAccountSource(() => view);
  return settingsPageHtml(section);
};
/** One row's own HTML. */
const rowOf = (html: string, id: string) => html.slice(html.indexOf(`data-setting="${id}"`)).split('<div class="kvset-row')[0]!;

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

beforeEach(() => provideSettingsFrame({ section: () => "account", paint: () => {}, go: () => {}, close: () => {}, refresh: () => {} }));
afterEach(() => {
  cancelName();
  provideSettingsFrame(null);
  setAccountSource(() => ({ available: false, email: null }));
});

describe("Settings > Account (KAL-1088)", () => {
  it("says whose account it is, then the name with Change, the email, and Sign out", () => {
    const html = accountPage();
    expect(html).toMatch(/kvset-person__face[^>]*>IC<[^]*kvset-person__name">Isaiah Calvo<[^]*One Kal Voe account for Survey, Walkthru and Plot/);
    expect(rowOf(html, "name")).toMatch(/kvset-state">Isaiah Calvo<[^]*data-settings-act="change-name" aria-label="Change your name"/);
    expect(rowOf(html, "email")).toMatch(/can’t be changed\.[^]*isaiah@example\.com/);
    expect(rowOf(html, "sign-out")).toMatch(/Of Survey, Walkthru and Plot, in this browser\.[^]*data-settings-act="sign-out"/);
    // Sign-in, looks and the jobs on this device have sections of their own.
    expect(html).not.toMatch(/Passkeys|[Pp]assword|data-settings-choice|download-my-data/);
  });

  it("a name not set reads Not set, and the person goes by the email", () => {
    const html = accountPage({ available: true, email: "a@b.co" });
    expect(rowOf(html, "name")).toContain("Not set");
    expect(html).toMatch(/kvset-person__name">a</);
  });

  it("where Plot can't reach the account, the rows are read-only and say so", () => {
    const html = accountPage({ available: false, email: "a@b.co", firstName: "A", lastName: "B" });
    expect(html).not.toMatch(/change-name|sign-out|delete-account/);
    expect(html).toContain("nothing in it can be changed");
  });

  it("signed out: one card that says why to sign in, and nothing else", () => {
    const html = accountPage({ available: true, email: null });
    expect(html).toMatch(/Not signed in[^]*data-settings-act="sign-in"/);
    expect(html).not.toMatch(/sign-out|change-name|delete-account/);
  });

  it("Change: the form stands in the name's place, and Cancel puts the name back", () => {
    setAccountSource(() => signedIn);
    withDocument(false, () => startName());
    const html = accountPage();
    expect(html).toMatch(/<form class="kvset-form" data-setting="name" data-settings-name-form/);
    expect(html).toMatch(/First name<input[^>]*value="Isaiah" autocomplete="given-name"/);
    expect(html).toMatch(/Last name<input[^>]*value="Calvo" autocomplete="family-name"/);
    // Nothing changed yet, so Save waits.
    expect(html).toMatch(/data-settings-save-name disabled/);
    withDocument(false, () => cancelName());
    expect(accountPage()).not.toContain("data-settings-name-form");
  });

  it("Save: saves the name through the shared account and says so; a problem stays over the form", async () => {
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
      startName();
      // Nothing changed: Save waits and nothing is sent.
      expect(typeName("first", "Isaiah ")).toBe(false);
      await saveTypedName();
      expect(saveName).not.toHaveBeenCalled();
      // A changed name wakes Save; the save leaves the form and shows the note.
      expect(typeName("first", "Isa")).toBe(true);
      expect(accountPage()).toMatch(/value="Isa"/);
      await saveTypedName();
      expect(saveName).toHaveBeenLastCalledWith("Isa", "Calvo");
      const after = accountPage();
      expect(after).not.toContain("data-settings-name-form");
      expect(after).toContain('<div class="kvset-note" role="status">Saved Isa Calvo.</div>');
      // A refusal keeps the form and what was typed, with the alert above it.
      startName();
      typeName("first", "Bad");
      await saveTypedName();
      const refused = accountPage();
      expect(refused).toContain("data-settings-name-form");
      expect(refused).toMatch(/value="Bad"/);
      expect(refused).toContain('<div class="kvset-note is-bad" role="alert">Plot couldn’t save your name. Try again.</div>');
    } finally {
      (globalThis as { document?: unknown }).document = saved;
    }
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

describe("Settings > Account > Delete account (KAL-907, Survey's)", () => {
  const hosted = (view: AccountView = signedIn) => withDocument(true, () => accountPage(view));

  it("the row: last on the page, in a card of its own; hosted, signed in and reachable only", () => {
    const html = hosted();
    expect(html).toMatch(/<section class="kvset-part is-danger"><div class="kvset-card"><div class="kvset-row has-line" data-setting="delete-account">/);
    expect(rowOf(html, "delete-account")).toMatch(/Removes everything in all three apps\.[^]*data-settings-act="go-download">Download your data first<[^]*class="kvset-btn is-danger" data-settings-act="delete-account" aria-label="Delete account"/);
    expect(html.indexOf('data-setting="sign-out"')).toBeLessThan(html.indexOf('data-setting="delete-account"'));
    // Not on a Plot that isn't hosted (as Your data), not signed out, not where Plot can't reach the account.
    expect(accountPage()).not.toContain("delete-account");
    expect(hosted({ available: true, email: null })).not.toContain("delete-account");
    expect(hosted({ ...signedIn, available: false })).not.toContain("delete-account");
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
      message: "This can't be undone. Your account and its data will be removed and you will be signed out.",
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
    expect(hosted()).toContain('<div class="kvset-note is-bad" role="alert">Type DELETE to confirm account deletion.</div>');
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
      expect(hosted()).toMatch(/data-settings-act="delete-account"[^>]*aria-busy="true" disabled>[^]*?Deleting…/);
      // A second press while one is on its way sends nothing more.
      await deleteAccountFlow();
      expect(removed).toHaveBeenCalledTimes(1);
      fail(new Error(ACCOUNT_DELETION_ERROR_TEXT[503]));
      await going;
    });
    const after = hosted();
    expect(after).toContain(`<div class="kvset-note is-bad" role="alert">We couldn't cancel your subscription safely, so nothing was deleted. Try again or contact support.</div>`);
    expect(after).not.toMatch(/data-settings-act="delete-account"[^>]*disabled/);
  });

  it("the request: one POST to Survey's delete-account with { confirmation: \"DELETE\" }; Survey's words for each failure", async () => {
    const invoke = vi.fn(async () => ({ data: { deleted: true }, error: null }));
    await expect(requestAccountDeletion({ invoke })).resolves.toEqual({ deleted: true });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("delete-account", { body: { confirmation: "DELETE" } });
    const status = (code: number) => ({ invoke: async () => ({ data: null, error: { context: { status: code } } }) });
    await expect(requestAccountDeletion(status(401))).rejects.toThrow("You were signed out. Sign in again, then delete your account.");
    await expect(requestAccountDeletion(status(403))).rejects.toThrow("Your account can't be deleted from a connected agent. Sign in yourself to delete it.");
    await expect(requestAccountDeletion(status(409))).rejects.toThrow("You're the only owner of a company. Make someone else an owner, or cancel its plan and delete it, then delete your account. Nothing was deleted.");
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

describe("Settings > Privacy and data > Your data (KAL-907, Survey's Download my data)", () => {
  const data = (view: AccountView = signedIn) => withDocument(true, () => accountPage(view, "privacy"));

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

  it("the row: signed in it is the whole account, with no account it is the jobs in this browser; hosted only", () => {
    expect(rowOf(data(), "download-data")).toMatch(/Documents, jobs and walks from all three apps, with their marks, photos and audio, in one ZIP file\.[^]*data-settings-act="download-my-data" aria-label="Download my data"/);
    expect(data()).not.toContain("data-download-browser-jobs");
    for (const view of [{ available: true, email: null }, { ...signedIn, available: false }]) {
      const out = data(view);
      expect(out).toMatch(/Jobs in this browser[^]*One file with the jobs saved in this browser\.[^]*role="status" data-download-browser-jobs-status[^]*data-download-browser-jobs aria-label="Download my jobs as a file"/);
      expect(out).not.toContain("download-my-data");
    }
    expect(accountPage(signedIn, "privacy")).not.toMatch(/download-my-data|data-download-browser-jobs/);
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
      expect(accountPage(signedIn, "privacy")).toMatch(/Gathering your data…[^]*data-settings-act="download-my-data"[^>]*disabled/);
      report({ done: 1, total: 3 });
      expect(accountPage(signedIn, "privacy")).toMatch(/Downloading files: 1 of 3[^]*data-settings-act="download-my-data"[^>]*disabled/);
      // A second press while one is on its way asks for nothing more.
      await downloadMyDataFlow();
      expect(exported).toHaveBeenCalledTimes(1);
      finish({ parts: 1, failures: [] });
      await going;
    });
    const after = data();
    expect(after).toContain('<div class="kvset-note" role="status">Your data was saved as a ZIP file.</div>');
    expect(after).not.toMatch(/data-settings-act="download-my-data"[^>]*disabled/);
  });

  it("parts and failed files in Survey's words; a refusal shows Survey's error words", async () => {
    setAccountSource(() => signedIn);
    await hosted(async () => {
      install(async () => ({ parts: 2, failures: ["plot-files/jobs/a/r1.plt: no download link"] }));
      await downloadMyDataFlow();
    });
    expect(data()).toContain("Your data was saved as 2 ZIP files. 1 file(s) could not be downloaded; the list is in errors.txt.");
    await hosted(async () => {
      install(async () => { throw new Error("You were signed out. Sign in again, then download your data."); });
      await downloadMyDataFlow();
    });
    expect(data()).toContain('<div class="kvset-note is-bad" role="alert">You were signed out. Sign in again, then download your data.</div>');
    await hosted(async () => {
      install(async () => { throw new Error(""); });
      await downloadMyDataFlow();
    });
    expect(data()).toContain(`<div class="kvset-note is-bad" role="alert">Your data couldn't be downloaded.</div>`);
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
