import { describe, expect, it } from "vitest";
import {
  clearUnderlayDecodeCache,
  decodeUnderlayBytes,
  encodeUnderlayBytes,
  isStrictBase64,
} from "../src/document/underlay.ts";

// Blind test 8, job 04: a 6 MB plan PDF (A1-101) placed "ok" and then never
// drew, because the strict base64 regex recursed once per 4-character group
// and V8 ran out of stack on about 8 M characters.

// The old rule, kept here only to show the new check agrees with it.
const OLD_STRICT = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}(?:==)?|[A-Za-z0-9+/]{3}=?)?$/;

function bigBytes(size: number): Uint8Array {
  const bytes = new Uint8Array(size);
  let seed = 12345;
  for (let i = 0; i < size; i += 1) {
    seed = (seed * 1103515245 + 12345) >>> 0;
    bytes[i] = seed >>> 24;
  }
  return bytes;
}

describe("a large plan file decodes", () => {
  it("decodes an 8 M character base64 string without running out of stack", () => {
    const bytes = bigBytes(6_300_000);
    const base64 = encodeUnderlayBytes(bytes);
    expect(base64.length).toBeGreaterThan(8_000_000);
    clearUnderlayDecodeCache();
    const back = decodeUnderlayBytes(base64);
    expect(back.length).toBe(bytes.length);
    expect(back[0]).toBe(bytes[0]);
    expect(back[back.length - 1]).toBe(bytes[bytes.length - 1]);
    clearUnderlayDecodeCache();
  });

  it("still rejects junk in a large string", () => {
    const base64 = encodeUnderlayBytes(bigBytes(3_000_000));
    const junk = `${base64.slice(0, 2_000_000)}*${base64.slice(2_000_001)}`;
    expect(() => decodeUnderlayBytes(junk)).toThrow(/can't read/);
  });

  it("agrees with the old strict rule on short strings", () => {
    const samples = [
      "QQ==", "QUI=", "QUJD", "QQ", "QUI", "Q", "Q===", "QQ=", "QUJDQQ==", "QUJD=QQ=",
      "QUJ=", "Q=Q=", "QUJDQ", "QUJD+/9z", "QU-D", "QUJD QQ==", "=", "==", "QUJDQUI=",
    ];
    for (const sample of samples) {
      expect(isStrictBase64(sample), sample).toBe(OLD_STRICT.test(sample));
    }
  });
});
