import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error -- a plain .mjs script with no types
import { verifyMirror } from "../scripts/sync-survey-feel.mjs";
import { createZoomGlide, retargetZoomGlide, rubberZoom, stepZoomGlide, unrubberZoom } from "../src/sheet/zoom-glide.ts";
import { accountName, avatarFill } from "../src/shell/home.ts";
import { focusSourceFromKey, installFocusRingSource, LATE_FOCUS_MS } from "../src/vendor/survey-feel/focusRingSource.js";
import { createPanGlide, createPanVelocityTracker, glideDistance, releaseIdleScale } from "../src/sheet/pan-momentum.ts";

describe("Survey's zoom feel mirror (KAL-966)", () => {
  it("matches its manifest byte for byte", () => {
    expect(verifyMirror()).toEqual([]);
  });

  it("chases, tweens and returns through Survey's math", () => {
    let chase = createZoomGlide({ from: 1, to: 2, now: 0, mode: "chase" });
    for (let t = 16; t < 1000 && !chase.done; t += 16) chase = stepZoomGlide(chase, t);
    expect(chase.done).toBe(true);
    expect(chase.shown).toBe(2);

    const tween = stepZoomGlide(createZoomGlide({ from: 1, to: 4, now: 0, mode: "tween" }), 110);
    expect(tween.shown).toBeGreaterThan(1);
    expect(tween.shown).toBeLessThan(4);
    expect(stepZoomGlide(tween, 220).shown).toBe(4);

    const back = retargetZoomGlide(tween, { to: 8, now: 110, mode: "return" });
    expect(back.mode).toBe("return");
    expect(back.from).toBe(tween.shown);
    const half = stepZoomGlide(back, 235);
    expect(half.shown).toBeCloseTo(Math.sqrt(tween.shown * 8), 6);
    expect(stepZoomGlide(back, 360).shown).toBe(8);
  });

  it("stretches past the limits and undoes the stretch", () => {
    expect(rubberZoom(2, 0.1, 4)).toBe(2);
    const shown = rubberZoom(8, 0.1, 4);
    expect(shown).toBeGreaterThan(4);
    expect(shown).toBeLessThan(4 * 1.8);
    expect(unrubberZoom(shown, 0.1, 4)).toBeCloseTo(8, 6);
  });
});

describe("Survey's pan glide (KAL-966)", () => {
  let frames: Array<(t: number) => void> = [];
  let clock = 0;
  const runFrames = (n: number): void => {
    for (let i = 0; i < n && frames.length; i += 1) {
      clock += 16;
      const due = frames;
      frames = [];
      for (const fn of due) fn(clock);
    }
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    frames = [];
  });
  const stubFrames = (): void => {
    clock = 0;
    vi.stubGlobal("performance", { now: () => clock });
    vi.stubGlobal("requestAnimationFrame", (fn: (t: number) => void) => frames.push(fn));
    vi.stubGlobal("cancelAnimationFrame", () => {});
  };

  it("reads only the last moments of a drag, fades a pause and keeps a slow drag still", () => {
    const fast = createPanVelocityTracker();
    fast.start(0, 0, 0);
    for (let t = 8; t <= 96; t += 8) fast.move(t * 1.5, 0, t);
    const flick = fast.release(100);
    expect(flick.vx).toBeGreaterThan(1.5);
    expect(flick.vy).toBe(0);

    const slow = createPanVelocityTracker();
    slow.start(0, 0, 0);
    for (let t = 8; t <= 96; t += 8) slow.move(t * 0.2, 0, t);
    expect(slow.release(100)).toEqual({ vx: 0, vy: 0 });

    expect(releaseIdleScale(30)).toBe(1);
    expect(releaseIdleScale(200)).toBe(0);
    expect(glideDistance(1, 1e9)).toBeCloseTo(-1 / Math.log(0.998), 6);
  });

  it("coasts the view the other way to the pointer, stops at an edge and when the view is gone", () => {
    stubFrames();
    let left = 500;
    let settled = 0;
    const glide = createPanGlide({
      getScroll: () => ({ left, top: 0 }),
      scrollBy: (dx) => {
        left = Math.max(0, left + dx);
      },
      onSettle: () => {
        settled += 1;
      },
    });
    expect(glide.start(2, 0)).toBe(true);
    runFrames(3);
    expect(left).toBeLessThan(500);
    runFrames(400);
    expect(left).toBe(0);
    expect(glide.running()).toBe(false);
    expect(settled).toBe(1);

    let alive = true;
    let moved = 0;
    const gone = createPanGlide({
      getScroll: () => ({ left: moved, top: 0 }),
      scrollBy: (dx) => {
        moved += dx;
      },
      alive: () => alive,
    });
    gone.start(-1, 0);
    runFrames(2);
    const at = moved;
    alive = false;
    runFrames(2);
    expect(moved).toBe(at);
    expect(gone.running()).toBe(false);
  });
});

describe("Survey's Home rules: a person's colour and the account's name (KAL-966)", () => {
  it("gives each person the same chip colour as Survey and Walkthru", () => {
    const fills = ["#ebb3ba", "#e8b99f", "#b6cda1", "#9dd2ba", "#91d1d5", "#9ecaea", "#b7c2ef", "#d4b8e2"];
    expect(fills).toContain(avatarFill("user-1"));
    expect(avatarFill("user-1")).toBe(avatarFill("user-1"));
    const seen = new Set(Array.from({ length: 64 }, (_, i) => avatarFill(`person-${i}`)));
    expect(seen.size).toBe(8);
  });

  it("names the account by the profile name, else the email's part before the @", () => {
    expect(accountName({ email: "sam@example.com", name: "Sam Lee", online: true })).toBe("Sam Lee");
    expect(accountName({ email: "sam@example.com", name: "other@example.com", online: true })).toBe("other");
    expect(accountName({ email: "sam@example.com", name: "", online: true })).toBe("sam");
    expect(accountName(undefined)).toBe("Guest");
  });
});

describe("Survey's suite colour and motion file (KAL-966)", () => {
  it("is loaded first by tokens.css, and every name tokens.css points at is in it", async () => {
    const { readFileSync } = await import("node:fs");
    const { suiteTokenValues } = await import("./suite-tokens-helper");
    const css = readFileSync(new URL("../src/styles/tokens.css", import.meta.url), "utf8");
    expect(css.startsWith('@import "../vendor/survey-feel/suite-tokens.css";')).toBe(true);
    const values = suiteTokenValues();
    const used = [...css.matchAll(/var\((--kv-[\w-]+)\)/g)].map((m) => m[1] ?? "");
    expect(used.length).toBeGreaterThan(40);
    expect(used.filter((name) => !values.has(name))).toEqual([]);
    expect(css).toContain("--accent: var(--kv-dark-plot-accent);");
    expect(css).toContain("--accent: var(--kv-light-plot-accent);");
  });
});

describe("Survey's focus ring rule in Plot (KAL-966)", () => {
  afterEach(() => vi.useRealTimers());

  it("turns rings on when Enter opens a box that takes focus, not when a shortcut is pressed", () => {
    vi.useFakeTimers();
    const attributes = new Map<string, string>();
    const doc = Object.assign(new EventTarget(), {
      activeElement: "opener" as unknown,
      visibilityState: "visible",
      documentElement: {
        getAttribute: (name: string) => attributes.get(name) ?? null,
        setAttribute: (name: string, value: string) => void attributes.set(name, value),
      },
    });
    const win = Object.assign(new EventTarget(), { document: doc, setTimeout: (run: () => void, ms: number) => setTimeout(run, ms) });
    const ring = () => attributes.get("data-focus-ring") ?? null;
    const send = (type: string, key?: string) => win.dispatchEvent(Object.assign(new Event(type), { key, metaKey: false, ctrlKey: false, altKey: false }));

    installFocusRingSource(win as unknown as Window);
    expect(ring()).toBeNull();
    send("pointerdown");
    send("keydown", "v");
    vi.advanceTimersByTime(LATE_FOCUS_MS);
    expect(ring()).toBe("pointer");

    send("keydown", "Enter");
    doc.activeElement = "box";
    send("focusin");
    expect(ring()).toBe("keyboard");
    expect(focusSourceFromKey({ key: "Escape", metaKey: false, ctrlKey: false, altKey: false })).toBeNull();
  });
});
