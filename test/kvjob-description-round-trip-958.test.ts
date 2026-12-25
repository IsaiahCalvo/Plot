import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * KAL-958 (tester report Plot #956, pass 1217B): a Description typed in Plot for a Device with no walk note goes to
 * Survey as the item's notes, the words Survey shows on its marker. What Survey sends back keeps those notes as Plot
 * sent them unless the field changed the note, so an untouched note is no change and an edited note is the new
 * Description, not the old one with the edit added after it.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-desc-958-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]): Promise<any> => { const r = await runCommand(root, argv); expect(r.ok, JSON.stringify(r)).toBe(true); return (r as any).result; };

describe("a Description typed in Plot, to Survey and back (KAL-958)", () => {
  it("goes out as notes and comes back as no change, or as the field's edit", async () => {
    await ok("job", "new", "D", "--name", "Desc");
    await ok("device", "add", "D", "--block", "block-c", "--sheet", "B01", "--at", "5,5");
    await ok("device", "set", "D", "C-1-01", "--description", "Door reader on storage side.");
    const sentFile = await ok("job", "export-kvjob", "D");
    const sent = unzipSync(new Uint8Array(readFileSync(path.join(root, sentFile.kvjob))));
    const pkg = JSON.parse(strFromU8(sent["package.json"]!));
    expect(pkg.items[0]).toMatchObject({ notes: "Door reader on storage side." });
    expect(pkg.items[0].description).toBeUndefined();

    const fieldFile = (name: string, notes: string) => {
      const back = { ...pkg, sourceApp: "survey", items: [{ ...pkg.items[0], notes }] };
      const file = path.join(root, `${name}.kvjob`);
      writeFileSync(file, zipSync({ ...sent, "package.json": strToU8(JSON.stringify(back)) }));
      return file;
    };
    const untouched = await ok("job", "field-changes", "D", fieldFile("same", "Door reader on storage side."));
    expect(untouched.suggestions.filter((s: any) => s.kind === "description")).toEqual([]);

    const edited = await ok("job", "field-changes", "D", fieldFile("edit", "Door reader on storage side. Strike is loose."));
    const [suggestion] = edited.suggestions.filter((s: any) => s.kind === "description");
    expect(suggestion.words).toBe('C-1-01\'s field notes and description: "Door reader on storage side." to "Door reader on storage side. Strike is loose."');
  }, 240_000);
});
