import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { readPlot } from "../src/document/plot-store.ts";

const root = mkdtempSync(path.join(tmpdir(), "plot-field-accept-all-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  expect(reply.ok, JSON.stringify(reply)).toBe(true);
  if (!reply.ok) throw new Error(reply.error);
  return reply.result;
}

// GitHub #535: --accept all used to abort the whole batch when one found Device had no Block.
it("--accept all applies the good rows and skips a found Device with no Block", async () => {
  await ok("job", "new", "G", "--name", "G");
  await ok("device", "add", "G", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  await ok("job", "export-kvjob", "G");
  const sent = unzipSync(new Uint8Array(readFileSync(path.join(root, "G", "G.kvjob"))));
  const pkg = JSON.parse(strFromU8(sent["package.json"]!));
  const one = pkg.items[0];
  const page = pkg.pages.find((p: any) => p.pageId === one.pageId);
  const back = {
    ...pkg,
    sourceApp: "survey",
    items: [
      { ...one, tag: "C-1-09" },
      { suiteId: "survey-marker-unmatched", tag: "C-2-06", library: { categoryName: "Camera" }, pageId: page.pageId, position: { x: 0.5, y: 0.5 }, mediaIds: [], source: { app: "survey" } },
    ],
    annotations: [],
  };
  const file = path.join(root, "back-unmatched.kvjob");
  writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(back)) }));
  const listed = await ok("job", "field-changes", "G", file);
  expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["tag", "new"]);
  expect(listed.suggestions[1].words).toMatch(/C-2-06 \(Camera\).+add it by hand/);
  const jobFile = path.join(root, "G", "G.plt");
  const before = readFileSync(jobFile);
  const named = await runCommand(root, ["job", "field-changes", "G", file, "--accept", listed.suggestions.map((s: { n: number }) => s.n).join(",")]);
  expect(named.ok).toBe(false);
  expect((named as any).error).toMatch(/No Block in this job matches it, so add it by hand/);
  expect(readFileSync(jobFile)).toEqual(before);
  const result = await ok("job", "field-changes", "G", file, "--accept", "all");
  expect(result.accepted.map((s: any) => s.kind)).toEqual(["tag"]);
  expect(result.skipped).toHaveLength(1);
  expect(result.skipped[0]).toMatchObject({ kind: "new", n: listed.suggestions[1].n });
  expect(result.skipped[0].words).toMatch(/No Block in this job matches it, so add it by hand/);
  expect(result.note).toBe("Skipped 1 found Device with no Block: add it by hand.");
  const after = readPlot(path.join(root, "G", "G.plt")).document;
  expect(after.devices.some((d: any) => d.name === "C-1-09")).toBe(true);
  expect(after.devices).toHaveLength(1);
  expect(after.devices.some((d: any) => d.name === "C-2-06")).toBe(false);
  const onlyUnmatched = {
    ...pkg,
    sourceApp: "survey",
    items: [
      { suiteId: "survey-marker-unmatched", tag: "C-2-06", library: { categoryName: "Camera" }, pageId: page.pageId, position: { x: 0.5, y: 0.5 }, mediaIds: [], source: { app: "survey" } },
      { suiteId: "survey-marker-unmatched-2", tag: "C-2-07", library: { categoryName: "Camera" }, pageId: page.pageId, position: { x: 0.6, y: 0.5 }, mediaIds: [], source: { app: "survey" } },
    ],
    annotations: [],
  };
  const onlyFile = path.join(root, "back-only-unmatched.kvjob");
  writeFileSync(onlyFile, zipSync({ "package.json": strToU8(JSON.stringify(onlyUnmatched)) }));
  const acceptedJob = readFileSync(jobFile);
  const only = await ok("job", "field-changes", "G", onlyFile, "--accept", "all");
  expect(only.changed).toBe(false);
  expect(only.skipped).toHaveLength(2);
  expect(only.note).toBe("2 found Devices have no Block in this job, so add them by hand.");
  expect(readFileSync(jobFile)).toEqual(acceptedJob);
}, 180_000);
