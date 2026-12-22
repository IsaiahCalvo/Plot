import { afterEach, describe, expect, it, vi } from "vitest";

// KAL-972, issue 804: a 99 MB plan spent about 10 s in atob and btoa. Plot uses the browser's own base64 where it has it.

const NodeBuffer = Buffer;
const bytes = Uint8Array.from({ length: 70_001 }, (_, i) => (i * 31) % 256);
const base64 = NodeBuffer.from(bytes).toString("base64");

/** underlay.ts as a browser loads it: no Node Buffer. */
async function inBrowser() {
  vi.resetModules();
  vi.stubGlobal("Buffer", undefined);
  return import("../src/document/underlay.ts");
}

afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Uint8Array, "fromBase64");
  Reflect.deleteProperty(Uint8Array.prototype, "toBase64");
});

describe("a plan's bytes in the browser", () => {
  it("go through the browser's own base64 when it has one", async () => {
    const from = vi.fn((text: string) => new Uint8Array(NodeBuffer.from(text, "base64")));
    const to = vi.fn(function (this: Uint8Array) { return NodeBuffer.from(this).toString("base64"); });
    Object.defineProperty(Uint8Array, "fromBase64", { value: from, configurable: true });
    Object.defineProperty(Uint8Array.prototype, "toBase64", { value: to, configurable: true });
    const { decodeUnderlayBytes, encodeUnderlayBytes, clearUnderlayDecodeCache } = await inBrowser();
    expect(encodeUnderlayBytes(bytes)).toBe(base64);
    clearUnderlayDecodeCache();
    expect(decodeUnderlayBytes(base64)).toEqual(bytes);
    expect(to).toHaveBeenCalledTimes(1);
    expect(from).toHaveBeenCalledTimes(1);
  });

  it("read the same in an older browser", async () => {
    const { decodeUnderlayBytes, encodeUnderlayBytes, clearUnderlayDecodeCache } = await inBrowser();
    expect(encodeUnderlayBytes(bytes)).toBe(base64);
    clearUnderlayDecodeCache();
    expect(decodeUnderlayBytes(base64)).toEqual(bytes);
    expect(() => decodeUnderlayBytes("not base64!")).toThrow("Plot can't read that file");
  });
});
