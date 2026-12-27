import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { deviceField } from "../src/document/device.ts";
import { deviceTypical } from "../src/document/links/resolve.ts";
import type { PlotDocument } from "../src/document/model.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { planWalkImport, type WalkFile } from "../src/document/walk-import.ts";
import { renderWalkReviewHtml } from "../src/sheet/walk-review.ts";
import { picksOfRows, rowsToKeep, withCompanyPicks } from "../src/suite/company-picks.ts";
import { landed, walkBytes, walkOf, type KitNode } from "./walk-kit.ts";

const counts: readonly (readonly [string, number])[] = [["Camera", 3], ["Card reader", 4], ["Door", 2], ["Speaker", 8], ["WAP", 2]];
const nodes: KitNode[] = counts.flatMap(([category, count], row) => Array.from({ length: count }, (_, i) => ({ id: `${category}-${i}`, tag: `${category} ${i + 1}`, category, x: 0.1 + i * 0.1, y: 0.1 + row * 0.15 })));
const job = (): PlotDocument => newProjectDocument({ name: "Picks", firstPlan: false });
const codes = (document: PlotDocument, block: string) => [...new Set(document.devices.filter((one) => one.blockId === block).map((one) => deviceTypical(document, one)?.library?.id))];

let walk: WalkFile;
beforeAll(async () => { walk = await walkOf({ nodes }); });

describe("a walk's product and door type, picked once for each Category (KAL-1011)", () => {
  it("brings every Category in with no pick made, speakers too", async () => {
    const { document, plan } = await landed(job(), walk);
    expect(document.devices).toHaveLength(19);
    expect(plan.notInJob.filter((one) => !one.blockId)).toEqual([]);
    expect(plan.byBlock).toContainEqual({ block: "SPK", count: 8 });
    // The Block's own Typical, and EDC's speaker on it, as a dropped speaker gets.
    expect(codes(document, "block-spk")).toEqual(["lib-av-v11"]);
    expect(document.devices.filter((one) => one.blockId === "block-spk").every((one) => deviceField(one, "model") === "LENSSPKR2")).toBe(true);
  });

  it("lists each Category once, with the one the walk settles by itself", async () => {
    const plan = await planWalkImport(job(), walk);
    expect(plan.typicals!.map((one) => [one.category, one.total, one.blockId, one.ownId])).toEqual([
      ["Camera", 3, "block-c", "lib-camera-n1"], ["Card reader", 4, "block-cr", "lib-door-a6"], ["Door", 2, "block-d", undefined],
      ["Speaker", 8, "block-spk", "lib-av-v11"], ["WAP", 2, "block-wap", "lib-net-w1"],
    ]);
    const reader = plan.typicals![1]!;
    expect(reader.choices.some((one) => one.id === "lib-door-a7")).toBe(true);
    expect(reader.choices.some((one) => one.id === reader.ownId || one.id.startsWith("lib-camera"))).toBe(false);
    const html = renderWalkReviewHtml({ plan, source: "Oak walk" });
    expect(html.match(/data-wr-typical=/g)).toHaveLength(5);
    expect(html).toContain("Block and Typical for each Category");
    expect(html).toContain(`<option value="" selected>No Typical yet</option>`);
  });

  it("gives every door of a Category the door type picked, in one copy", async () => {
    const { document, plan } = await landed(job(), walk, {}, { typicals: { "Card reader": "lib-door-a7", Door: "lib-door-a7", Speaker: "lib-av-v20" } });
    expect(codes(document, "block-cr")).toEqual(["lib-door-a7"]);
    expect(codes(document, "block-d")).toEqual(["lib-door-a7"]);
    expect(codes(document, "block-spk")).toEqual(["lib-av-v20"]);
    expect(document.typicals.filter((one) => one.library?.id === "lib-door-a7")).toHaveLength(1);
    expect(document.typicals.some((one) => one.library?.id === "lib-door-a6")).toBe(false);
    expect(plan.typicals!.find((one) => one.category === "Door")!.auto).toBeUndefined();
  });

  it("starts on the Typical kept from the last import, and drops one that doesn't fit", async () => {
    const kept = await planWalkImport(job(), walk, {}, { rememberedTypicals: { "Card reader": "lib-door-a7", Camera: "lib-door-a7", Speaker: "gone" } });
    expect(kept.typicals!.map((one) => [one.category, one.typicalId, one.auto])).toEqual([
      ["Camera", undefined, undefined], ["Card reader", "lib-door-a7", true], ["Door", undefined, undefined], ["Speaker", undefined, undefined], ["WAP", undefined, undefined],
    ]);
    const cleared = await planWalkImport(job(), walk, {}, { typicals: { "Card reader": "" }, rememberedTypicals: { "Card reader": "lib-door-a7" } });
    expect(cleared.typicals![1]!.typicalId).toBeUndefined();
  });

  it("uses the job's own copy the second time", async () => {
    const first = await landed(job(), walk, {}, { typicals: { "Card reader": "lib-door-a7" } });
    const more = await walkOf({ id: "walk-2", pages: [{ id: "page-2" }], nodes: [{ id: "new-door", tag: "New", category: "Card reader", x: 0.5, y: 0.5 }] });
    const second = await landed(first.document, more, {}, { typicals: { "Card reader": "lib-door-a7" } });
    expect(second.document.typicals.filter((one) => one.library?.id === "lib-door-a7")).toHaveLength(1);
    expect(second.document.devices).toHaveLength(20);
  });

  it("names a few of a long list of tags, not all of them", async () => {
    const plan = await planWalkImport(job(), walk, { Speaker: "" });
    expect(renderWalkReviewHtml({ plan, source: "Oak walk" })).toContain("Speaker: Speaker 1, Speaker 2, Speaker 3, Speaker 4, Speaker 5 and 3 more");
  });
});

describe("the company keeps the picks", () => {
  it("puts the company's pick before this computer's, and a Block of the company's before an old door type here", () => {
    const own = { blocks: { Camera: "block-c", Door: "block-d" }, typicals: { Camera: "lib-camera-n2", Door: "lib-door-a8" } };
    const company = picksOfRows([{ category: "Camera", block_id: "block-vk-cd43", typical_id: "" }, { category: "Card reader", block_id: "block-cr", typical_id: "lib-door-a7" }, { category: null }]);
    expect(withCompanyPicks(own, company)).toEqual({ blocks: { Camera: "block-vk-cd43", Door: "block-d", "Card reader": "block-cr" }, typicals: { Door: "lib-door-a8", "Card reader": "lib-door-a7" } });
    expect(withCompanyPicks(own, null)).toBe(own);
  });

  it("sends only what was picked in this review and came in", () => {
    const landedPicks = { blocks: { Camera: "block-c", Door: "block-d" }, typicals: { Door: "lib-door-a7" } };
    expect(rowsToKeep(new Set(["Door", "Speaker"]), landedPicks)).toEqual([{ category: "Door", block_id: "block-d", typical_id: "lib-door-a7" }]);
  });
});

describe("the same picks on the command line", () => {
  const root = mkdtempSync(path.join(tmpdir(), "plot-walk-typicals-"));
  afterAll(() => rmSync(root, { recursive: true, force: true }));

  it("takes --typical by its code, and refuses one that doesn't fit", async () => {
    const file = path.join(root, "walk.kvjob");
    writeFileSync(file, await walkBytes({ nodes }));
    expect((await runCommand(root, ["job", "new", "Picks", "--name", "Picks"])).ok).toBe(true);
    const run = (...more: string[]) => runCommand(root, ["job", "import-kvjob", "Picks", file, ...more]) as Promise<any>;
    expect((await run("--typical", "Door=N1")).error).toMatch(/That Typical doesn't fit Door/);
    expect((await run("--typical", "Door=ZZ9")).error).toBe("There is no Typical ZZ9 in this job or the library.");
    expect((await run("--typical", "Gate=A7")).error).toMatch(/no Category "Gate"/);
    const reply = await run("--typical", "Card reader=A6", "--typical", "Door=A7");
    expect(reply.ok, JSON.stringify(reply)).toBe(true);
    expect(reply.result.typicals).toContainEqual({ category: "Door", devices: 2, block: expect.any(String), typical: "A7, Verkada Door, Electrified Mortise Lock with REX Switch" });
    expect(reply.result.typicals).toContainEqual(expect.objectContaining({ category: "Card reader", devices: 4, typical: expect.stringMatching(/^A6, /) }));
  });
});
