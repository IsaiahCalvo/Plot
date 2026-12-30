// Bughunt 11: the test site's first visit (docs/ui/build-v4/BUGHUNT-11.md).
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { LOAD_FAILED, isLoadFailure, plainLoadWords } from "../src/shell/load-failure.ts";
import { SET_SCHEDULE_KINDS, rowCount, setScheduleOf } from "../src/document/set-schedules/index.ts";
import { landAllPlans } from "../src/document/land-all.ts";

const SITE = readFileSync("site.html", "utf8");
// The load guard moved out of the page to public/site-load-boot.js in #703, loaded by /site-load-boot.js before the app module (#843).
const GUARD = readFileSync("public/site-load-boot.js", "utf8");

type Node = { tagName: string; className: string; textContent: string; children: Node[]; attrs: Record<string, string>; onclick?: () => void };
/** Just enough of a page for the inline guard: #app, body, and the listeners it adds. */
function fakePage(started: boolean) {
  const make = (tagName: string): Node & Record<string, unknown> => {
    const node: Node & Record<string, unknown> = { tagName: tagName.toUpperCase(), className: "", textContent: "", children: [], attrs: {} };
    node.append = (...kids: Node[]) => node.children.push(...kids);
    node.replaceChildren = (...kids: Node[]) => node.children.splice(0, node.children.length, ...kids);
    node.setAttribute = (name: string, value: string) => (node.attrs[name] = value);
    return node;
  };
  const app = make("div");
  const body = make("body");
  const listeners: Record<string, ((event: unknown) => void)[]> = {};
  const document = { getElementById: () => app, querySelector: () => (started ? {} : null), createElement: make, body };
  const window: Record<string, unknown> = { addEventListener: (type: string, fn: (event: unknown) => void) => (listeners[type] ??= []).push(fn) };
  let reloads = 0;
  new Function("window", "document", "location", "addEventListener", GUARD)(window, document, { pathname: "/", search: "", hash: "", reload: () => { reloads += 1; } }, window.addEventListener);
  const fire = (type: string, event: unknown) => listeners[type]?.forEach((fn) => fn(event));
  const words = (node: Node): string => [node.textContent, ...node.children.map(words)].join(" ").replace(/\s+/g, " ").trim();
  return { app, body, fire, window, words, reloads: () => reloads };
}

describe("bughunt 11: the test site says what is going on", () => {
  it("shows a loading note in the page itself, and a slower note after a while", () => {
    // Survey's quiet loading look: a thin bar over one line, after a short wait (owner 2026-11-27).
    // KAL-907 round 5: the skeleton Home is the loading look; "Loading Plot…" is for screen readers only.
    expect(SITE).toMatch(/<div id="app">\s*<div class="boot-note is-quiet" data-boot-note[^>]*>\s*<h1 class="boot-sr">Loading Plot…<\/h1>/);
    expect(SITE).toContain("Still loading.");
    // The guard runs before the app's module, and needs no other file.
    expect(SITE.indexOf("<script>")).toBeLessThan(SITE.indexOf('<script type="module"'));
  });

  it("replaces the page with a plain message when a file fails before the app starts", () => {
    expect(SITE.indexOf('<script src="/site-load-boot.js" vite-ignore></script>')).toBeGreaterThan(-1);
    expect(SITE.indexOf('<script src="/site-load-boot.js" vite-ignore></script>')).toBeLessThan(SITE.indexOf('<script type="module"'));
    const page = fakePage(false);
    page.fire("error", { target: { tagName: "SCRIPT", src: "https://host/x/assets/tool-settings-AB12.js" } });
    const text = page.words(page.app);
    expect(text).toContain("Plot didn't load");
    expect(text).toContain("Reload the page to try again.");
    expect(text).toContain("Missing: assets/tool-settings-AB12.js");
    expect(page.app.children[0]!.attrs["data-load-failure"]).toBe("load");
  });

  it("loads the page once more by itself when a file is gone before the app starts, then says so", () => {
    const store = new Map<string, string>();
    const open = (started: boolean) => {
      const page = fakePage(started);
      page.window.navigator = { onLine: true };
      page.window.sessionStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) };
      return page;
    };
    const missing = { target: { tagName: "SCRIPT", src: "https://host/assets/main-AB12.js" } };
    const first = open(false);
    first.fire("error", missing);
    first.fire("error", missing);
    expect(first.reloads()).toBe(1);
    expect(first.app.children).toHaveLength(0);
    // The second load fails too: no loop, the page says what is wrong.
    const second = open(false);
    second.fire("error", missing);
    expect(second.reloads()).toBe(0);
    expect(second.words(second.app)).toContain("Plot didn't load");
    // Once the app runs it never reloads over the user's work.
    store.clear();
    const running = open(true);
    running.fire("unhandledrejection", { reason: new Error("Failed to fetch dynamically imported module: https://host/assets/x.js") });
    expect(running.reloads()).toBe(0);
    expect(running.body.children[0]!.attrs["data-load-failure"]).toBe("banner");
  });

  it("keeps trying for two minutes while a release is still arriving, then stops", () => {
    vi.useFakeTimers();
    try {
      const store = new Map<string, string>();
      const open = (onLine = true) => {
        const page = fakePage(false);
        page.window.navigator = { onLine };
        page.window.sessionStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) };
        page.fire("error", { target: { tagName: "SCRIPT", src: "https://host/assets/main-AB12.js" } });
        return page;
      };
      expect(open().reloads()).toBe(1);
      const second = open();
      expect(second.words(second.app)).toContain("Plot also tries again by itself");
      vi.advanceTimersByTime(9_000);
      expect(second.reloads()).toBe(0);
      vi.advanceTimersByTime(1_000);
      expect(second.reloads()).toBe(1);
      // Two minutes on it stops, so a file that is really gone makes no endless loop.
      vi.advanceTimersByTime(125_000);
      open();
      const late = open();
      expect(late.words(late.app)).toContain("Plot didn't load");
      expect(late.words(late.app)).not.toContain("by itself");
      vi.advanceTimersByTime(60_000);
      expect(late.reloads()).toBe(0);
      // With no connection it never reloads into the browser's own error page.
      store.clear();
      const offline = open(false);
      vi.advanceTimersByTime(60_000);
      expect(offline.reloads()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks for the missing file every two seconds and loads the page as soon as it is there (KAL-1016)", async () => {
    vi.useFakeTimers();
    try {
      const store = new Map<string, string>();
      let up = false;
      const asked: string[] = [];
      const open = (started: boolean) => {
        const page = fakePage(started);
        page.window.navigator = { onLine: true };
        page.window.sessionStorage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => store.set(key, value) };
        // Until the file is up the site answers with a page of its own.
        page.window.fetch = async (file: string) => (asked.push(file), { ok: true, headers: { get: () => (up ? "text/javascript" : "text/html") } });
        return page;
      };
      const file = "https://host/assets/main-AB12.js";
      open(false).fire("error", { target: { tagName: "SCRIPT", src: file } });
      const second = open(false);
      second.fire("error", { target: { tagName: "SCRIPT", src: file } });
      await vi.advanceTimersByTimeAsync(4_500);
      expect(asked).toEqual([file, file]);
      expect(second.reloads()).toBe(0);
      up = true;
      await vi.advanceTimersByTimeAsync(2_000);
      expect(second.reloads()).toBe(1);
      // A later part, after the app is up: only while nobody has pressed anything.
      const late = { reason: new Error(`Failed to fetch dynamically imported module: ${file}`) };
      const idle = open(true);
      idle.fire("unhandledrejection", late);
      await vi.advanceTimersByTimeAsync(2_500);
      expect(idle.reloads()).toBe(1);
      const busy = open(true);
      busy.fire("unhandledrejection", late);
      busy.fire("pointerdown", {});
      await vi.advanceTimersByTimeAsync(30_000);
      expect(busy.reloads()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it("says Plot stopped when it throws while starting", () => {
    const page = fakePage(false);
    page.fire("unhandledrejection", { reason: new Error("x is undefined") });
    expect(page.words(page.app)).toContain("Plot stopped while it was starting");
  });

  it("shows a banner, not a blank page, when a lazy part fails after the app runs", () => {
    const page = fakePage(true);
    page.fire("error", { target: { tagName: "LINK", rel: "modulepreload", href: "assets/carlito.js" } });
    expect(page.body.children).toHaveLength(0);
    page.fire("unhandledrejection", { reason: new Error("Failed to fetch dynamically imported module: https://host/assets/xlsx-1.js") });
    expect(page.app.children).toHaveLength(0);
    expect(page.words(page.body)).toContain("Part of Plot didn't load, so that step stopped.");
    // A plain bug after start is the app's to report.
    const other = fakePage(true);
    other.fire("unhandledrejection", { reason: new Error("x is undefined") });
    expect(other.body.children).toHaveLength(0);
  });

  it("turns the browser's load errors into plain words in toasts and dialogs", () => {
    for (const raw of [
      "Failed to fetch dynamically imported module: http://127.0.0.1/assets/carlito-C.js",
      "Unable to preload CSS for http://x/assets/main.css",
      'Setting up fake worker failed: "Failed to fetch dynamically imported module".',
      "Importing a module script failed.",
    ]) {
      expect(isLoadFailure(raw)).toBe(true);
      expect(plainLoadWords(raw)).toBe(LOAD_FAILED);
    }
    expect(plainLoadWords("Type a length such as 20'")).toBe("Type a length such as 20'");
    for (const file of ["src/main.ts", "src/sheet/desk-underlay.ts", "src/sheet/schedule-ui.ts"]) expect(readFileSync(file, "utf8")).toContain("plainLoadWords(");
  });

  it("the site opens the first job it keeps when the sample is gone, and never says PLT or demo", () => {
    const api = readFileSync("src/demo/demo-api.ts", "utf8");
    expect(api).not.toContain("That PLT is not in this demo");
    expect(api).toContain("paths.includes(options.open.openPath) ? options.open.openPath : paths[0]");
    for (const file of ["src/demo/demo-api.ts", "src/document/plot-store.ts"]) {
      const text = readFileSync(file, "utf8");
      expect(text).not.toContain("A PLT named");
      expect(text).toContain("already exists in this job folder. Pick another name.");
    }
  });
});

describe("bughunt 11: the sample school's first look", () => {
  it("prints no empty schedule pages and leaves no cable to land", async () => {
    const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
    const doc = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
    const sheets = doc.sections.flatMap((section) => section.sheets);
    for (const kind of SET_SCHEDULE_KINDS) {
      const onSheets = sheets.some((sheet) => (sheet as { schedule?: { kind?: string } }).schedule?.kind === kind || JSON.stringify(sheet).includes(`"setSchedule":"${kind}"`));
      if (rowCount(setScheduleOf(doc, kind)) === 0) expect(onSheets, kind).toBe(false);
    }
    // Its one short K schedule rides a Section G schedule Sheet (the last page of a long table takes it, look pass 5): no K Sheet.
    expect(sheets.filter((sheet) => sheet.id.startsWith("K")).map((sheet) => sheet.id)).toEqual([]);
    // The last page of a long schedule is named for what rides it too, so the Drawing List says where that table is (look pass 8).
    expect(sheets.filter((sheet) => (sheet.alsoSchedules ?? []).includes("av")).map((sheet) => sheet.titleBlock.drawingTitle)).toEqual(["Cable Schedule 2 of 2, Intercom Schedule"]);
    expect(landAllPlans(doc)).toEqual([]);
  }, 60000);
});
