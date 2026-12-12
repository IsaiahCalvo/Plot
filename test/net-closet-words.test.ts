import { describe, expect, it } from "vitest";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";
import { withJobWords } from "../src/document/typical-job-words.ts";
import { NET_J4 } from "../src/document/typical-gen/presets/net-index.ts";
import type { Typical } from "../src/document/typicals.ts";

/** Hub look pass 18, Rahway Roosevelt and Franklin: one MDF each, and the network details said "IDF". */

const lib = (code: string): Typical => {
  const entry = builtinTypicalsLibrary().typicals.find((one) => one.id === `lib-net-${code.toLowerCase()}`)!;
  return { ...(entry as unknown as Typical), library: { id: entry.id } } as Typical;
};
const text = (typical: Typical) => JSON.stringify({ notes: typical.notes, wiring: typical.wiring });
const host = (names: string[]) => ({ devices: [], closets: names.map((name) => ({ name })) });

describe("a network detail names the job's closet", () => {
  it("says MDF on a job whose one closet is the MDF", () => {
    const out = text(withJobWords(host(["MDF"]), lib("J1")));
    expect(out).toContain("To Patch Panel in MDF");
    expect(out).toContain("patch panel port in the MDF");
    expect(out).not.toContain("IDF");
    expect(text(withJobWords(host(["MDF"]), lib("W1")))).toContain("thru J-hooks to MDF");
  });

  it("keeps IDF when the job has one, or has no closets yet", () => {
    const j1 = lib("J1");
    expect(withJobWords(host(["MDF", "IDF 2"]), j1)).toBe(j1);
    expect(withJobWords(host([]), j1)).toBe(j1);
  });

  it("says Telecom Room when several closets name no IDF", () => {
    expect(text(withJobWords(host(["MDF", "TR 2"]), lib("J1")))).toContain("To Patch Panel in Telecom Room");
  });

  it("a one-jack outlet's key names no count", () => {
    expect(NET_J4.parts.filter((part) => part.kind === "telecomOutlet").map((part) => part.keyText)).toEqual([expect.not.stringContaining("Qty")]);
  });
});
