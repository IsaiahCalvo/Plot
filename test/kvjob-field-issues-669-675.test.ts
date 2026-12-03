import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { strToU8, zipSync } from "fflate";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { deviceField, deviceSuiteId } from "../src/document/device.ts";
import { clipOf } from "../src/document/edit-arrange.ts";
import { picksOn } from "../src/document/edit-shared.ts";
import { fieldSuggestions, readFieldPackage } from "../src/document/field-changes.ts";
import { applyAction, type PlotAction } from "../src/document/model.ts";
import { readPlot, writePlot } from "../src/document/plot-store.ts";
import { allSheets, drawingNumber, findSheet } from "../src/document/sheet.ts";
import { planWalkImport, readWalkFile } from "../src/document/walk-import.ts";
import { canAccept, renderFieldReviewHtml } from "../src/sheet/field-review.ts";

const FIXTURES = path.resolve("test/fixtures/kvjob");
const fixture = (name: string): string => path.join(FIXTURES, name);

const root = mkdtempSync(path.join(tmpdir(), "plot-kvjob-669-675-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => {
  const r = await run(...argv);
  expect(r.ok, JSON.stringify(r)).toBe(true);
  return r.result;
};
const loadDoc = (folder: string) => readPlot(path.join(root, folder, `${folder}.plt`)).document;

async function setupBaseline(folder: string): Promise<void> {
  await ok("job", "new", folder, "--name", folder);
  await ok(
    "job",
    "import-kvjob",
    folder,
    fixture("walk-baseline.kvjob"),
    "--block",
    "Camera=Verkada CD43",
    "--block",
    "Door=CR",
  );
}

describe("field changes and kvjob import issues (#669-#675)", () => {
  it("#669: matches field changes by shared id plus sheet, keeps the move, and asks when still ambiguous", async () => {
    await setupBaseline("J669");
    await ok("sheet", "duplicate", "J669", "B02", "--floor", "3");

    const beforeDoc = loadDoc("J669");
    const origBefore = beforeDoc.devices.find(
      (d) => d.suiteId === "qa-suite-1" && d.placement.kind === "placed" && drawingNumber(d.placement.sheetId) === "B02",
    )!;
    const copyBefore = beforeDoc.devices.find(
      (d) => d.suiteId === "qa-suite-1" && d.placement.kind === "placed" && drawingNumber(d.placement.sheetId) === "B04",
    )!;
    expect(origBefore.name).toBe("C-1-01");
    expect(copyBefore.name).toBe("C-3-01");

    const listed = await ok("job", "field-changes", "J669", fixture("field-original-after-page-copy.kvjob"));
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["move", "tag", "location"]);
    expect(listed.suggestions[0].words).toContain("C-1-01");
    expect(listed.suggestions[0].words).toContain("B02");
    expect(listed.suggestions[1].words).toContain("C-1-01");
    expect(listed.suggestions[2].words).toContain("C-1-01");

    await ok("job", "field-changes", "J669", fixture("field-original-after-page-copy.kvjob"), "--accept", "all");
    const afterDoc = loadDoc("J669");
    const origAfter = afterDoc.devices.find((d) => d.id === origBefore.id)!;
    const copyAfter = afterDoc.devices.find((d) => d.id === copyBefore.id)!;
    expect(origAfter.name).toBe("C-QA-FIELD");
    expect(deviceField(origAfter, "location")).toBe("Lobby South");
    expect(origAfter.placement.kind).toBe("placed");
    if (origAfter.placement.kind === "placed" && origBefore.placement.kind === "placed") {
      expect(
        Math.hypot(origAfter.placement.xIn - origBefore.placement.xIn, origAfter.placement.yIn - origBefore.placement.yIn),
      ).toBeGreaterThan(0.1);
    }
    expect(copyAfter.name).toBe("C-3-01");
    expect(deviceField(copyAfter, "location")).not.toBe("Lobby South");

    // Still-ambiguous case: two devices on the same sheet share qa-suite-1 (after Copy+Paste).
    const b02 = findSheet(beforeDoc, "B2")!;
    const clip = clipOf(picksOn(b02, beforeDoc.devices, [{ kind: "device", id: origBefore.id }]));
    const pastedDoc = applyAction({
      document: beforeDoc,
      action: { type: "editVerb", sheetId: b02.id, edit: { verb: "paste", clip, dxIn: 1, dyIn: 0 } } as PlotAction,
    });
    const pkg = readFieldPackage(new Uint8Array(readFileSync(fixture("field-original-after-page-copy.kvjob"))));
    const ambiguous = fieldSuggestions(pastedDoc, pkg);
    expect(ambiguous.suggestions).toHaveLength(1);
    expect(ambiguous.suggestions[0]!.kind).toBe("ambiguous");
    expect(canAccept(ambiguous.suggestions[0]!)).toBe(false);
    if (ambiguous.suggestions[0]!.kind === "ambiguous") {
      expect(ambiguous.suggestions[0]!.candidates.map((c) => c.tag)).toEqual(["C-1-01", "C-1-02"]);
      const html = renderFieldReviewHtml({ suggestions: ambiguous.suggestions, notes: ambiguous.notes, source: "Survey" });
      expect(html).toContain("C-1-01");
      expect(html).toContain("C-1-02");
      expect(html).toContain("data-fr-pick-device");
      const resolved = fieldSuggestions(pastedDoc, pkg, undefined, { [ambiguous.suggestions[0]!.pickKey]: origBefore.id });
      expect(resolved.suggestions.map((s) => s.kind)).toEqual(["move", "tag", "location"]);
    }
  });

  it("#669: --accept all applies valid suggestions with an ambiguous match and reports only unmatched new devices", async () => {
    const job = "J669-accept-all";
    await setupBaseline(job);
    const jobFile = path.join(root, job, job + ".plt");
    const { document, revision } = readPlot(jobFile);
    const sheet = findSheet(document, "B2")!;
    const camera = document.devices.find((d) => d.suiteId === "qa-suite-1")!;
    const clip = clipOf(picksOn(sheet, document.devices, [{ kind: "device", id: camera.id }]));
    const pasted = applyAction({
      document,
      action: { type: "editVerb", sheetId: sheet.id, edit: { verb: "paste", clip, dxIn: 1, dyIn: 0 } },
    });
    writePlot({ document: pasted, path: jobFile, baseRevision: revision });

    const pkg = readFieldPackage(readFileSync(fixture("field-match-only.kvjob")));
    const fieldFile = path.join(root, "field-mixed.kvjob");
    const mixed = {
      ...pkg,
      annotations: [],
      items: [
        ...pkg.items!,
        {
          suiteId: "qa-new-unmatched",
          tag: "X-QA-NEW",
          pageId: "B02",
          position: { x: 0.5, y: 0.5 },
          library: { categoryName: "Unknown device" },
        },
      ],
    };
    writeFileSync(fieldFile, zipSync({ "package.json": strToU8(JSON.stringify(mixed)) }));

    const listed = await ok("job", "field-changes", job, fieldFile);
    const [ambiguous, matched, unmatched] = listed.suggestions;
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["ambiguous", "new", "new"]);
    expect(unmatched.words).toContain("No Block in this job matches it");

    const result = await ok("job", "field-changes", job, fieldFile, "--accept", "all");
    expect(result.accepted).toEqual([matched]);
    expect(result.skipped).toEqual([unmatched]);
    expect(result.note).toBe("Skipped 1 found Device with no Block: add it by hand.");
    expect(loadDoc(job).devices.find((d) => d.suiteId === "qa-new-matched")?.name).toBe("CR-QA-NEW");

    const remaining = await ok("job", "field-changes", job, fieldFile);
    expect(remaining.suggestions).toEqual([ambiguous, { ...unmatched, n: 2 }]);
  });

  it("#670: offers and applies a cross-sheet move instead of reporting no change", async () => {
    await setupBaseline("J670");
    const beforeDoc = loadDoc("J670");
    const camBefore = beforeDoc.devices.find((d) => d.suiteId === "qa-suite-1")!;
    expect(camBefore.placement.kind === "placed" ? drawingNumber(camBefore.placement.sheetId) : "").toBe("B02");

    const listed = await ok("job", "field-changes", "J670", fixture("field-cross-sheet.kvjob"));
    expect(listed.suggestions).toHaveLength(1);
    expect(listed.suggestions[0].kind).toBe("move");
    expect(listed.suggestions[0].words).toContain("B02");
    expect(listed.suggestions[0].words).toContain("B03");

    await ok("job", "field-changes", "J670", fixture("field-cross-sheet.kvjob"), "--accept", "all");
    const afterDoc = loadDoc("J670");
    const camAfter = afterDoc.devices.find((d) => d.id === camBefore.id)!;
    expect(camAfter.suiteId).toBe("qa-suite-1");
    expect(camAfter.name).toBe("C-1-01");
    expect(camAfter.placement.kind === "placed" ? drawingNumber(camAfter.placement.sheetId) : "").toBe("B03");

    const again = await ok("job", "field-changes", "J670", fixture("field-cross-sheet.kvjob"));
    expect(again.suggestions).toEqual([]);
  });

  it("#671: copy and paste keeps an imported device's shared id with a new local id and tag", async () => {
    await setupBaseline("J671");
    const doc = loadDoc("J671");
    const b02 = findSheet(doc, "B2")!;
    const orig = doc.devices.find((d) => d.suiteId === "qa-suite-1")!;
    const clip = clipOf(picksOn(b02, doc.devices, [{ kind: "device", id: orig.id }]));
    const pasted = applyAction({
      document: doc,
      action: { type: "editVerb", sheetId: b02.id, edit: { verb: "paste", clip, dxIn: 1, dyIn: 0 } } as PlotAction,
    });
    const added = pasted.devices.find((d) => !doc.devices.some((old) => old.id === d.id))!;
    expect(added).toBeDefined();
    expect(added.id).not.toBe(orig.id);
    expect(added.name).not.toBe(orig.name);
    expect(added.suiteId).toBe("qa-suite-1");
    expect(deviceSuiteId(added)).toBe("qa-suite-1");
  });

  it("#672: imports the 640-device walk quickly using batched device drops", async () => {
    await ok("job", "new", "J672", "--name", "J672");
    const walkBytes = new Uint8Array(readFileSync(fixture("walk-large.kvjob")));
    const walk = readWalkFile(walkBytes);
    const startDoc = loadDoc("J672");
    const camBlock = startDoc.stencil.blocks.find((b) => b.name === "Verkada CD43")!.id;
    const doorBlock = startDoc.stencil.blocks.find((b) => b.name === "CR")!.id;

    const tPlan = performance.now();
    const plan = await planWalkImport(startDoc, walk, { Camera: camBlock, Door: doorBlock });
    const planMs = performance.now() - tPlan;
    expect(planMs).toBeLessThan(30_000);
    expect(plan.devices).toHaveLength(640);
    // Per-device actions are batched rather than emitting 640+ separate actions.
    expect(plan.actions.filter((a) => a.type === "dropDevice").length).toBeLessThanOrEqual(16);

    const tImport = performance.now();
    const imported = await ok(
      "job",
      "import-kvjob",
      "J672",
      fixture("walk-large.kvjob"),
      "--block",
      "Camera=Verkada CD43",
      "--block",
      "Door=CR",
    );
    const importMs = performance.now() - tImport;
    expect(importMs).toBeLessThan(30_000);
    expect(imported.devices).toBe(640);

    const after = loadDoc("J672");
    expect(after.devices).toHaveLength(640);
    expect(new Set(after.devices.map((d) => deviceSuiteId(d))).size).toBe(640);
    expect(allSheets(after).filter((s) => s.suitePage?.startsWith("walkthru:"))).toHaveLength(16);

    const again = await ok(
      "job",
      "import-kvjob",
      "J672",
      fixture("walk-large.kvjob"),
      "--block",
      "Camera=Verkada CD43",
      "--block",
      "Door=CR",
    );
    expect(again.changed).toBe(false);
    expect(again.alreadyHere.count).toBe(640);
  }, 60_000);

  it("#673: allows swapping tags between two devices in one field return while applying Location", async () => {
    await setupBaseline("J673");
    const listed = await ok("job", "field-changes", "J673", fixture("field-tag-swap.kvjob"));
    expect(listed.suggestions.map((s: any) => s.kind)).toEqual(["tag", "location", "tag"]);

    // Accepting only one side of the swap still rejects the invalid final duplicate tag.
    const partial = await run("job", "field-changes", "J673", fixture("field-tag-swap.kvjob"), "--accept", "1");
    expect(partial.ok).toBe(false);

    // Accepting the full swap succeeds in one step and applies the unrelated Location update.
    await ok("job", "field-changes", "J673", fixture("field-tag-swap.kvjob"), "--accept", "all");
    const after = loadDoc("J673");
    const one = after.devices.find((d) => d.suiteId === "qa-suite-1")!;
    const three = after.devices.find((d) => d.suiteId === "qa-suite-3")!;
    expect(one.name).toBe("C-2-03");
    expect(deviceField(one, "location")).toBe("Lobby South");
    expect(three.name).toBe("C-1-01");
  });

  it("#674: carries Location onto a found device on first accept so reopening shows no leftover change", async () => {
    await setupBaseline("J674");
    const listed = await ok("job", "field-changes", "J674", fixture("field-match-only.kvjob"));
    expect(listed.suggestions).toHaveLength(5);

    await ok("job", "field-changes", "J674", fixture("field-match-only.kvjob"), "--accept", "all");
    const after = loadDoc("J674");
    const found = after.devices.find((d) => d.suiteId === "qa-new-matched")!;
    expect(found).toBeDefined();
    expect(found.name).toBe("CR-QA-NEW");
    expect(deviceField(found, "location")).toBe("Main Entry");

    const again = await ok("job", "field-changes", "J674", fixture("field-match-only.kvjob"));
    expect(again.suggestions).toEqual([]);
  });

  it("#675: names missing media files and reports orphan media records during walk import review", async () => {
    await ok("job", "new", "J675", "--name", "J675");
    const mediaDry = await ok(
      "job",
      "import-kvjob",
      "J675",
      fixture("walk-media.kvjob"),
      "--block",
      "Camera=Verkada CD43",
      "--block",
      "Door=CR",
      "--dry-run",
    );
    const mediaNotes = (mediaDry.notes as string[]).join("\n");
    expect(mediaNotes).toContain("media/stair-missing.png");
    expect(mediaNotes).toMatch(/2 photos and notes stay in Walkthru/);
    expect(mediaNotes).not.toMatch(/3 photos and notes stay in Walkthru/);

    const missingDry = await ok(
      "job",
      "import-kvjob",
      "J675",
      fixture("walk-missing-fields.kvjob"),
      "--block",
      "Camera=Verkada CD43",
      "--block",
      "Door=CR",
      "--dry-run",
    );
    const missingNotes = (missingDry.notes as string[]).join("\n");
    expect(missingNotes).toContain("qa-older-media");
    expect(missingNotes).toContain("media/absent-legacy.txt");
  });
});
