import { readFileSync } from "node:fs";
import { zipSync } from "fflate";
import { expect, it } from "vitest";
import { readFieldPackage } from "../src/document/field-changes.ts";
import { safeUnzip } from "../src/document/safe-unzip.ts";
import { readWalkFile } from "../src/document/walk-import.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";

it("rejects archives with too many entries in every job reader", async () => {
  const bytes = zipSync(Object.fromEntries(
    Array.from({ length: 1001 }, (_, index) => [`page-${index}`, new Uint8Array()]),
  ));
  expect(() => readFieldPackage(bytes)).toThrow("more than 1,000 files");
  expect(() => readWalkFile(bytes)).toThrow("more than 1,000 files");
  await expect(walkPageTurns(bytes)).rejects.toThrow("more than 1,000 files");
});

it("rejects a ZIP when the total exceeds the output limit", () => {
  const bytes = zipSync({ first: new Uint8Array(32), second: new Uint8Array(33) });
  expect(() => safeUnzip(bytes, undefined, 64)).toThrow("more than 64 bytes");
});

it("reads a normal multi-page job", () => {
  const bytes = readFileSync(new URL("./fixtures/kvjob/walk-large.kvjob", import.meta.url));
  expect(readFieldPackage(bytes).pages!.length).toBeGreaterThan(1);
  expect(readWalkFile(bytes).pkg.pages!.length).toBeGreaterThan(1);
});
