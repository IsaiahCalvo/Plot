import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { fieldSuggestions, type FieldPackage } from "../src/document/field-changes.ts";
import { fieldFileAge } from "../src/document/field-file-age.ts";
import { readPlot } from "../src/document/plot-store.ts";
import { renderFieldReviewHtml } from "../src/sheet/field-review.ts";

/** KAL-1055: an older file of field changes opened after a newer one offers its changes with no tick. */
const root = mkdtempSync(path.join(tmpdir(), "plot-field-age-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };
const doc = (): any => readPlot(path.join(root, "F", "F.plt")).document;

it("offers an older file's changes with no tick, and says why", async () => {
  await ok("job", "new", "F", "--name", "F");
  await ok("device", "add", "F", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  await ok("job", "export-kvjob", "F");
  const sent = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, "F", "F.kvjob"))))["package.json"]!));
  const back = (tag: string, minute: number) => {
    const pkg = { ...sent, sourceApp: "survey", exportedAt: new Date(Date.UTC(2026, 11, 30, 18, minute)).toISOString(), items: [{ ...sent.items[0], tag }], annotations: [] };
    const file = path.join(root, `${tag}.kvjob`);
    writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify(pkg)) }));
    return { file, pkg: pkg as FieldPackage };
  };
  const first = back("CREW-1", 10);
  const second = back("CREW-2", 20);
  await ok("job", "field-changes", "F", second.file, "--accept", "all");
  expect(doc().devices[0].name).toBe("CREW-2");

  const listed = await ok("job", "field-changes", "F", first.file);
  expect(listed.suggestions).toHaveLength(1);
  expect(listed.warning).toContain("older than the last one this job took from Survey");
  expect((await ok("job", "field-changes", "F", first.file, "--accept", "all")).changed).toBe(false);
  expect(doc().devices[0].name).toBe("CREW-2");

  const { suggestions, notes } = fieldSuggestions(doc(), first.pkg);
  const age = fieldFileAge(doc(), first.pkg, suggestions);
  const html = renderFieldReviewHtml({ suggestions, notes, source: "Survey", age });
  expect(html).toContain(age.words);
  expect(html).not.toMatch(/data-fr-pick="1" checked/);
  expect(html).toMatch(/data-fr-accept disabled>Accept 0</);

  // A newer file is ticked as ever.
  const third = back("CREW-3", 30);
  const next = fieldSuggestions(doc(), third.pkg);
  expect(fieldFileAge(doc(), third.pkg, next.suggestions).words).toBe("");

  // The designer may still take the older one by its number, and the newest time stays.
  await ok("job", "field-changes", "F", first.file, "--accept", "1");
  expect(doc().devices[0].name).toBe("CREW-1");
  expect(fieldFileAge(doc(), first.pkg, suggestions).older(suggestions[0]!)).toBe(true);
});

it("takes a file that deletes the Devices a Schedule Sheet is made of", async () => {
  await ok("job", "new", "G", "--name", "G");
  await ok("device", "add", "G", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
  await ok("job", "export-kvjob", "G");
  const sent = JSON.parse(strFromU8(unzipSync(new Uint8Array(readFileSync(path.join(root, "G", "G.kvjob"))))["package.json"]!));
  const sheets = (): string[] => readPlot(path.join(root, "G", "G.plt")).document.sections.flatMap((section) => section.sheets.map((sheet) => sheet.id));
  const before = sheets();
  const file = path.join(root, "deleted.kvjob");
  const removed = sent.items.map((item: any) => ({ suiteId: item.suiteId, tag: item.tag, pageId: item.pageId, nativeId: item.source.nativeId }));
  writeFileSync(file, zipSync({ "package.json": strToU8(JSON.stringify({ ...sent, sourceApp: "survey", exportedAt: "2026-12-30T18:00:00.000Z", items: [], annotations: [], removed })) }));
  expect((await ok("job", "field-changes", "G", file, "--accept", "all")).changed).toBe(true);
  expect(readPlot(path.join(root, "G", "G.plt")).document.devices).toEqual([]);
  // Its Schedule Sheet went with the Device, and the file is remembered on the ones that stay.
  expect(before.some((id) => !sheets().includes(id))).toBe(true);
});
