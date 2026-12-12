import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";
import { withTagRefsFollowing } from "../src/document/tag-refs.ts";
import type { Device } from "../src/document/device.ts";

/**
 * Bughunt Nov 17: a door's Panel field names its ACP by tag. Renaming the ACP (ACP-1-02 to ACP-1-05) left the
 * door naming ACP-1-02, which no panel has; the next open cleared it and the door slid onto the other panel.
 * Fields that name a Device by tag now follow its new tag.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,3");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "4,4", "--door", "100");
  await cli.ok("device", "add", JOB, "--block", "CR", "--sheet", "B01", "--at", "5,4", "--door", "101", "--panel", "ACP-1-02");
});

const doorsOf = async () => Object.fromEntries((await ok("panel", "list", JOB)).panels.map((p: any) => [p.panel, p.doors]));

describe("a renamed ACP keeps its doors", () => {
  it("moves the door's Panel field to the new tag, and back on undo", async () => {
    expect((await doorsOf())["ACP-1-02"]).toEqual(["101"]);
    await ok("device", "set", JOB, "ACP-1-02", "--tag", "ACP-1-05");
    const door = (await ok("device", "list", JOB)).find((d: any) => d.device === "CR-1-02");
    expect(door.fields.panel).toBe("ACP-1-05");
    expect((await doorsOf())["ACP-1-05"]).toEqual(["101"]);
    await ok("undo", JOB);
    expect((await ok("device", "list", JOB)).find((d: any) => d.device === "CR-1-02").fields.panel).toBe("ACP-1-02");
  });
});

describe("withTagRefsFollowing", () => {
  const dev = (id: string, name: string, extra: Partial<Device> = {}) => ({ id, name, ...extra }) as unknown as Device;
  it("follows a building-written tag and a field-gear switch, and clears one that named a Device now gone", () => {
    const before = [dev("a", "ACP-1-01"), dev("b", "ACP-1-02"), dev("s", "SOL-1-01"), dev("d1", "CR-1-01", { fields: { panel: "Main/ACP-1-02" } } as never), dev("d2", "CR-1-02", { fields: { panel: "ACP-1-01" } } as never), dev("c", "C-1-01", { patch: { switch: "SOL-1-01", switchPort: "1" } } as never)];
    // ACP-1-01 deleted and the gap closed: ACP-1-02 is ACP-1-01 now; the pole is SOL-1-04.
    const after = before.filter((d) => d.id !== "a").map((d) => (d.id === "b" ? { ...d, name: "ACP-1-01" } : d.id === "s" ? { ...d, name: "SOL-1-04" } : d));
    const out = withTagRefsFollowing(before, after);
    expect(out.find((d) => d.id === "d1")!.fields?.panel).toBe("Main/ACP-1-01");
    expect(out.find((d) => d.id === "d2")!.fields?.panel).toBeUndefined();
    expect(out.find((d) => d.id === "c")!.patch.switch).toBe("SOL-1-04");
    expect(withTagRefsFollowing(before, before)).toBe(before);
  });
});
