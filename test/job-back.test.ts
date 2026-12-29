import { afterEach, expect, it, vi } from "vitest";
import { jobBack } from "../src/shell/job-back.ts";

/** The browser's history: one tab, steps land a moment later. */
function fakeWindow() {
  const page = new EventTarget();
  const entries: unknown[] = [null];
  let at = 0;
  const go = (by: number) => setTimeout(() => {
    at += by;
    page.dispatchEvent(new Event("popstate"));
  });
  return Object.assign(page, {
    location: { href: "https://plot.test/" },
    history: {
      get length() { return entries.length; },
      get state() { return entries[at]; },
      pushState: (state: unknown) => { entries.splice(at + 1, Infinity, state); at += 1; },
      replaceState: (state: unknown) => { entries[at] = state; },
      back: () => void go(-1),
      forward: () => void go(1),
    },
  });
}
vi.stubGlobal("window", fakeWindow());
afterEach(() => vi.unstubAllGlobals());

const popped = () => new Promise<void>((done) => window.addEventListener("popstate", () => setTimeout(done), { once: true }));

it("Back closes the job and stays in Plot, Forward opens it, and Home's own way leaves no spare step (#930)", async () => {
  let open: string | null = null;
  let stuck = false;
  const top: ("shut" | "stays")[] = [];
  const goHome = vi.fn(async () => { if (!stuck) open = null; });
  const back = jobBack({ openPath: () => open, goHome, open: async (path) => { open = path; }, homeUrl: () => window.location.href, shutTop: async () => top.shift() ?? "none" });
  const steps = window.history.length;

  back.sync(undefined);
  expect(window.history.length).toBe(steps);

  open = "A/one.plt";
  back.sync(undefined);
  open = "A/two.plt";
  back.sync(undefined);
  expect(window.history.length).toBe(steps + 1);
  expect(window.history.state.plotJob).toBe("A/two.plt");

  window.history.back();
  await popped();
  expect(goHome).toHaveBeenCalledTimes(1);
  expect(open).toBeNull();

  window.history.forward();
  await popped();
  expect(open).toBe("A/two.plt");

  // An unsaved edit keeps the job open: its entry comes back.
  stuck = true;
  window.history.back();
  await popped();
  await popped();
  expect(open).toBe("A/two.plt");
  expect(window.history.state.plotJob).toBe("A/two.plt");
  expect(window.history.length).toBe(steps + 1);
  stuck = false;

  // A window is open: Back shuts it, or leaves a busy one, and the job stays on its own entry.
  top.push("shut", "stays");
  for (let n = 0; n < 2; n += 1) {
    window.history.back();
    await popped();
    await popped();
    expect(open).toBe("A/two.plt");
    expect(window.history.state.plotJob).toBe("A/two.plt");
    expect(window.history.length).toBe(steps + 1);
  }

  // Closed by its X: Plot steps off the job's entry itself.
  open = null;
  const own = popped();
  back.sync(undefined);
  await own;
  expect(window.history.state?.plotJob).toBeUndefined();
  expect(goHome).toHaveBeenCalledTimes(2);
});
