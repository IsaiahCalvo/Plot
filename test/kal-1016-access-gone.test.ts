import { afterEach, describe, expect, it, vi } from "vitest";
import { createProject } from "../src/document/index.ts";
import { SAVED_HERE, saveState, setHostedSaveWord } from "../src/shell/contracts.ts";
import { renderSaveStateHtml } from "../src/shell/title-bar.ts";
import { projectAccess, type ProjectAccess } from "../src/suite/suite-jobs.ts";

// A shared job stays open while its Project, or the sign-in, goes away under it: the dot said "Syncing" for good (KAL-1016).

describe("what this account can do with the job's Project", () => {
  const suite = { ready: true, userId: "u1", online: true, projects: [{ id: "p1", name: "School", role: "editor" as const }] };

  it("knows it only when the list was just read", () => {
    expect(projectAccess(suite, "p1")?.state).toBe("open");
    expect(projectAccess(suite, "p2")?.state).toBe("gone");
    expect(projectAccess({ ...suite, userId: null, projects: [] }, "p1")?.state).toBe("signed-out");
    expect(projectAccess({ ...suite, online: false }, "p2")).toBeUndefined();
    expect(projectAccess({ ...suite, ready: false, userId: null }, "p1")).toBeUndefined();
    expect(projectAccess(suite, undefined)).toBeUndefined();
  });
});

describe("the open job", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    setHostedSaveWord(() => undefined);
    saveState.set("saved");
  });

  async function openJob(access: ProjectAccess = { key: "u1/p1", state: "open" }) {
    const guard = await import("../src/shell/save-guard.ts");
    const banner = await import("../src/shell/save-banner.ts");
    let kind: ReturnType<typeof banner.bannerKind> = null;
    vi.spyOn(banner, "bannerKind").mockImplementation(() => kind);
    vi.spyOn(banner, "hideBanner").mockImplementation((only) => { if (!only || only === kind) kind = null; });
    const shown = vi.spyOn(banner, "showBanner").mockImplementation((input) => { kind = input.kind; });
    vi.stubGlobal("window", Object.assign(new EventTarget(), { setInterval: vi.fn(), clearInterval, clearTimeout, setTimeout }));
    vi.stubGlobal("document", Object.assign(new EventTarget(), { querySelectorAll: () => [], querySelector: () => null }));
    const now: { access: ProjectAccess | undefined; view: boolean } = { access, view: false };
    const signIn = vi.fn();
    const job = createProject({ name: "School" });
    guard.configureSaveGuard({
      retry: vi.fn(), flush: async () => {}, reopen: async () => {}, adopt: vi.fn(), toast: vi.fn(),
      current: () => ({ document: job, path: "school.plt" }) as never,
      viewOnly: () => now.view, projectAccess: () => now.access, signIn,
    });
    guard.opened("school.plt", "1", job);
    return { guard, shown, now, signIn, kind: () => kind, set: (access: ProjectAccess | undefined) => { now.access = access; guard.followLock(); } };
  }

  it("says once that its Project is gone, and takes it back when the Project is there again", async () => {
    const { guard, shown, set, kind } = await openJob();
    expect(shown).not.toHaveBeenCalled();
    set({ key: "u1/p1", state: "gone" });
    expect(shown.mock.lastCall?.[0]).toMatchObject({ kind: "unshared", text: guard.UNSHARED_WORDS });
    set({ key: "u1/p1", state: "gone" });
    expect(shown).toHaveBeenCalledTimes(1);
    expect(kind()).toBe("unshared");
    set({ key: "u1/p1", state: "open" });
    expect(kind()).toBeNull();
    guard.closed();
  });

  it("offers Sign in when the sign-in ends, says it once, and stops when he is back in", async () => {
    const { guard, shown, set, kind, signIn } = await openJob();
    set({ key: "/p1", state: "signed-out" });
    const said = shown.mock.lastCall?.[0];
    expect(said).toMatchObject({ kind: "unshared", text: guard.SIGNED_OUT_WORDS });
    expect(said?.actions.map((action) => action.label)).toEqual(["Sign in", "OK"]);
    said?.actions[0]?.run();
    expect(signIn).toHaveBeenCalledOnce();
    said?.actions[1]?.run();
    set({ key: "/p1", state: "signed-out" });
    expect(shown).toHaveBeenCalledTimes(1);
    expect(kind()).toBeNull();
    set({ key: "u1/p1", state: "open" });
    expect(kind()).toBeNull();
    guard.closed();
  });

  it("says it too when another account signs in that isn't in the Project", async () => {
    const { guard, shown, set, kind } = await openJob();
    set({ key: "/p1", state: "signed-out" });
    set({ key: "u2/p1", state: "gone" });
    expect(shown.mock.lastCall?.[0].text).toBe(guard.UNSHARED_WORDS);
    set({ key: "u2/p1", state: "open" });
    expect(kind()).toBeNull();
    guard.closed();
  });

  it("says nothing on opening a job of a Project this account never had, or while the list can't be read", async () => {
    const { guard, shown, set } = await openJob({ key: "u2/p1", state: "gone" });
    set(undefined);
    set({ key: "u2/p1", state: "gone" });
    expect(shown).not.toHaveBeenCalled();
    guard.closed();
  });

  it("gives the dot the Viewer's own reason, not the other tab's", async () => {
    const { guard, now, shown } = await openJob();
    const order: string[] = [];
    shown.mockImplementation(() => void order.push("banner"));
    const stop = saveState.onChange(() => void order.push(saveState.get()));
    now.view = true;
    guard.followLock();
    expect(order).toEqual(["banner", "readonly"]);
    if (typeof stop === "function") stop();
    guard.closed();
  });

  it("the dot says where the changes are", () => {
    setHostedSaveWord(() => SAVED_HERE, () => "The job file is over 200 MB.");
    saveState.set("saved");
    expect(renderSaveStateHtml()).toContain('aria-label="Saved on this device. Plot saves every change on this device only. The job file is over 200 MB."');
  });
});
