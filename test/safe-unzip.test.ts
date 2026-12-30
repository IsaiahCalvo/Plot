import { readFileSync } from "node:fs";
import { strToU8, zipSync } from "fflate";
import { expect, it } from "vitest";
import { readFieldPackage } from "../src/document/field-changes.ts";
import { safeUnzip } from "../src/document/safe-unzip.ts";
import { readWalkFile } from "../src/document/walk-import.ts";
import { walkPageTurns } from "../src/document/walk-page.ts";

it("rejects archives with too many entries in every job reader", async () => {
  const bytes = zipSync(Object.fromEntries(
    Array.from({ length: 10_001 }, (_, index) => [`page-${index}`, new Uint8Array()]),
  ));
  expect(() => readFieldPackage(bytes)).toThrow("more than 10,000 files");
  expect(() => readWalkFile(bytes)).toThrow("more than 10,000 files");
  await expect(walkPageTurns(bytes)).rejects.toThrow("more than 10,000 files");
});

it("reads a job file with a photo on each of 1,200 devices (KAL-1055)", () => {
  const photos = Object.fromEntries(Array.from({ length: 1200 }, (_, index) => [`media/photo-${index}.jpg`, new Uint8Array([index % 256])]));
  const bytes = zipSync({ ...photos, "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", version: 1, sourceApp: "walkthru", pages: [], items: [] })) });
  expect(Object.keys(readWalkFile(bytes).files)).toHaveLength(1201);
  // Another kind of ZIP keeps the tighter limit.
  expect(() => safeUnzip(bytes)).toThrow("more than 1,000 files");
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
