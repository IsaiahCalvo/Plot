// KAL-1016: a step taken for the first time with no internet. The parts it needs come down ahead of time, and when one
// is not here Plot says so in plain words, never "that file is damaged", and never asks for a reload that loses the page.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error a plain script module, no types
import { laterFiles } from "../scripts/demo/later-files.mjs";
import { getLaterFiles } from "../src/demo/later-files.ts";
import { READER_NOT_LOADED } from "../src/document/dwg-words.ts";
import { LOAD_FAILED, LOAD_OFFLINE, isLoadFailure, plainLoadWords, whenPartsMayLoad } from "../src/shell/load-failure.ts";

const RAW = "Failed to fetch dynamically imported module: https://host/assets/copy-picture-1.js";

afterEach(() => vi.unstubAllGlobals());

describe("a part of Plot that is not here yet", () => {
  it("says offline with no internet, and reload only with it", () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(plainLoadWords(RAW)).toBe(LOAD_OFFLINE);
    expect(LOAD_OFFLINE).not.toMatch(/reload/i);
    vi.stubGlobal("navigator", { onLine: true });
    expect(plainLoadWords(RAW)).toBe(LOAD_FAILED);
  });

  it("tries again once the internet is back", () => {
    const page = new EventTarget();
    vi.stubGlobal("window", page);
    vi.stubGlobal("navigator", { onLine: false });
    const again = vi.fn();
    whenPartsMayLoad(again);
    expect(again).not.toHaveBeenCalled();
    page.dispatchEvent(new Event("online"));
    page.dispatchEvent(new Event("online"));
    expect(again).toHaveBeenCalledTimes(1);
  });

  it("does not call a DWG damaged when its reader did not load", () => {
    expect(isLoadFailure(READER_NOT_LOADED)).toBe(true);
  });

  it("the page's own banner has no Reload with no internet, and goes when the internet is back", () => {
    const heard: Record<string, ((event: unknown) => void)[]> = {};
    type Node = { tag: string; textContent: string; kids: Node[]; onclick?: () => void };
    const make = (tag: string): Node & Record<string, unknown> => {
      const node: Node & Record<string, unknown> = { tag, textContent: "", kids: [], setAttribute: () => undefined };
      node.append = (...kids: Node[]) => node.kids.push(...kids);
      node.remove = () => body.kids.splice(body.kids.indexOf(node), 1);
      return node;
    };
    const body = make("body");
    const win = { navigator: { onLine: false }, addEventListener: (type: string, fn: (event: unknown) => void) => (heard[type] ??= []).push(fn) };
    new Function("window", "document", "location", readFileSync("public/site-load-boot.js", "utf8"))(win, { getElementById: () => make("div"), querySelector: () => ({}), createElement: make, body }, { pathname: "/", search: "", hash: "" });
    const fail = () => heard.unhandledrejection!.forEach((fn) => fn({ reason: new Error(RAW) }));
    fail();
    fail();
    expect(body.kids).toHaveLength(1);
    expect(body.kids[0]!.kids.map((kid) => kid.textContent)).toEqual([LOAD_OFFLINE, "Close"]);
    heard.online!.forEach((fn) => fn({}));
    expect(body.kids).toHaveLength(0);
    // Said again the next time.
    fail();
    expect(body.kids).toHaveLength(1);
    body.kids[0]!.kids[1]!.onclick!();
    expect(body.kids).toHaveLength(0);
  });
});

describe("the parts that come down ahead of time", () => {
  it("lists what a step can ask for, but not the letters few jobs use", () => {
    expect(laterFiles(["pdf.worker.min-1-b.js", "edc-logo-2-b.svg", "plot_dwg_bg-3-b.wasm", "JP.ttf-4-b.deflate", "CJK.ttf-5-b.deflate", "Emoji.ttf-6-b.deflate", "LICENSE", "x.map"])).toEqual(["assets/edc-logo-2-b.svg", "assets/pdf.worker.min-1-b.js", "assets/plot_dwg_bg-3-b.wasm"]);
  });

  it("gets them one at a time, and keeps what is left when the internet goes", async () => {
    vi.stubGlobal("document", { baseURI: "https://plot.test/" });
    const asked: string[] = [];
    let open = 0;
    const fetcher = (async (url: URL) => {
      asked.push(url.pathname);
      expect(open).toBe(0);
      open += 1;
      await Promise.resolve();
      open -= 1;
      if (url.pathname.endsWith("c.js")) throw new TypeError("Failed to fetch");
      return new Response("x");
    }) as unknown as typeof fetch;
    expect(await getLaterFiles(["assets/a.js", "assets/b.js", "assets/c.js", "assets/d.js"], fetcher)).toEqual(["assets/c.js", "assets/d.js"]);
    expect(asked).toEqual(["/assets/a.js", "/assets/b.js", "/assets/c.js"]);
  });
});
