import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { busyLabelHtml, heldLabelHtml } from "../src/shell/busy-label.ts";

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (name === ".plot-cli") return [];
  return statSync(path).isDirectory() ? files(path) : path.endsWith(".ts") ? [path] : [];
});

describe("a button keeps its width while it works", () => {
  it("leaves the words in place under the ring, and says what it does to a screen reader", () => {
    expect(busyLabelHtml("Save", "Saving…", false)).toBe("Save");
    const busy = busyLabelHtml("Save", "Saving…", true);
    expect(busy).toMatch(/busy-label-off" aria-hidden="true">Save</);
    expect(busy).toMatch(/busy-ring[^]*sr-only">Saving…</);
  });

  it("holds the longer of two words from the start", () => {
    expect(heldLabelHtml("Send", "Sending…", false)).toMatch(/busy-label-on">Send<[^]*busy-label-off" aria-hidden="true">Sending…</);
    expect(heldLabelHtml("Send", "Sending…", true)).toMatch(/busy-label-off" aria-hidden="true">Send<[^]*busy-label-on">Sending…</);
  });

  it("no button swaps its words for longer ones by hand", () => {
    const swap = /\? ["'`][A-Z][a-z]+ing( [a-z]+)?…["'`] : ["'`][A-Z]|busy \? ["'`]<span class="home-spinner"/;
    const found = files("src").flatMap((path) => readFileSync(path, "utf8").split("\n").filter((line) => swap.test(line) && /button|innerHTML/i.test(line)).map((line) => `${path}: ${line.trim().slice(0, 120)}`));
    expect(found).toEqual([]);
  });
});
