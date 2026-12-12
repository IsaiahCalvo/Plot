import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";

/**
 * Amity (blind test 04 round 5 gap 6, KAL-805 item 9): a school on the owner's network with a few drops lands them on
 * the owner's own panel (Great Meadows, hub job 163 gap 5), and Amity's sale and EDC's answer buy no patch panel or
 * cable manager (PAGING Bethany p3). Adding the head end's second UPS (`gear add UPSE`, a box on the wall) turned
 * PP-1 and HCM-1 EDC's; the round 5 log blamed `closet land-all`, which ran after it.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-805-owner-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
type Box = { slot: string; kind: string; by: string };
const boxes = (result: unknown): Box[] => {
  const out: Box[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const one = node as Record<string, unknown>;
      if (typeof one.slot === "string" && typeof one.by === "string") out.push(one as unknown as Box);
      Object.values(one).forEach(walk);
    }
  };
  walk(result);
  return out;
};

describe("the owner's panel stays the owner's (KAL-805 item 9)", () => {
  it("keeps PP-1 by others and adds no cable manager after gear add UPSE and land-all", async () => {
    await ok("job", "new", "O", "--name", "O", "--systems", "Paging and LENS");
    await ok("closet", "add", "O", "--floor", "1", "--room", "403", "--wall", "existing");
    await ok("device", "add", "O", "--block", "ATS", "--sheet", "B01", "--at", "10,10");
    await ok("device", "add", "O", "--block", "PA", "--sheet", "B01", "--at", "14,10", "--model", "NQ-SYSCTRL");
    const before = boxes(await ok("gear", "list", "O"));
    expect(before.find((box) => box.kind === "patchPanel")?.by).toBe("others");
    const closet = ((await ok("closet", "list", "O")) as { closets: { closet: string }[] }).closets[0]!.closet;
    await ok("gear", "add", "O", closet, "UPSE");
    await ok("closet", "land-all", "O");
    const after = boxes(await ok("gear", "list", "O"));
    expect(after.filter((box) => box.kind === "patchPanel").map((box) => box.by)).toEqual(["others"]);
    expect(after.some((box) => box.kind === "cableManager")).toBe(false);
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect(after.find((box) => box.kind === "ups" && box.slot.startsWith("add#"))?.by).toBe("contractor");
    const bom = JSON.stringify(await ok("schedule", "show", "O", "bom"));
    expect(bom).not.toContain("CPP24FMWBLY");
    expect(bom).not.toContain("NM2");
  }, 90_000);
});
