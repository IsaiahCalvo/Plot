import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** `plot panel ...` and `device set --panel`: Section H panel layouts, named by their ACP tag. */

const { ok, fails, revision } = useJob(async (cli) => {
  await cli.ok("typical", "new", JOB, "--kind", "door", "--from-library", "A6");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "3,3");
  await cli.ok("device", "add", JOB, "--block", "ACP", "--sheet", "B01", "--at", "20,3");
  await cli.ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "4,4", "--typical", "A6");
  await cli.ok("device", "add", JOB, "--block", "D", "--sheet", "B01", "--at", "5,4", "--typical", "A6");
});

describe("plot panel", () => {
  it("lists each ACP with its doors and Panel Type Sheet, and shows one in full", async () => {
    const list = await ok("panel", "list", JOB);
    expect(list.panels.map((p: any) => [p.panel, p.doors])).toEqual([
      ["ACP-1-01", ["D-1-01", "D-1-02"]],
      ["ACP-1-02", []],
    ]);
    expect(list.panels[0].sheet).toMatch(/^H0\d$/);
    const one = await ok("panel", "show", JOB, "acp-1-01");
    expect(one).toMatchObject({ panel: "ACP-1-01", family: "Verkada" });
    expect(one.landings.map((l: any) => [l.door, l.port])).toEqual([["D-1-01", 1], ["D-1-02", 2]]);
    expect(one.budget.length).toBeGreaterThan(0);
  });

  it("sets an ACP's model, as one undo step", async () => {
    const step = await ok("panel", "set", JOB, "ACP-1-01", "--model", "AC42");
    expect(step.changes.changed).toEqual(["Device ACP-1-01"]);
    expect((await ok("panel", "show", JOB, "ACP-1-01"))).toMatchObject({ model: "AC42", fixed: true, boards: [expect.objectContaining({ model: "AC42" })] });
    await ok("undo", JOB);
    expect((await ok("panel", "show", JOB, "ACP-1-01")).model).toBe("");
  });

  it("lands a door on the far ACP by its Panel field, by panel assign or device set", async () => {
    await ok("panel", "assign", JOB, "D-1-02", "--panel", "ACP-1-02");
    expect((await ok("panel", "list", JOB)).panels.map((p: any) => p.doors)).toEqual([["D-1-01"], ["D-1-02"]]);
    expect((await ok("device", "list", JOB)).find((d: any) => d.device === "D-1-02").fields.panel).toBe("ACP-1-02");
    await ok("device", "set", JOB, "D-1-01", "--panel", "ACP-1-02");
    expect((await ok("panel", "list", JOB)).panels[1].doors).toEqual(["D-1-01", "D-1-02"]);
    await ok("panel", "assign", JOB, "D-1-01", "D-1-02", "--panel", "none");
    expect((await ok("panel", "list", JOB)).panels[0].doors).toEqual(["D-1-01", "D-1-02"]);
  });

  it("says which ACPs exist when a tag is wrong, and writes nothing", async () => {
    const before = revision();
    expect((await fails("panel", "show", JOB, "ACP-9")).error).toBe('There is no ACP "ACP-9". This job has: ACP-1-01, ACP-1-02.');
    expect((await fails("panel", "assign", JOB, "D-1-01", "--panel", "ACP-9")).error).toMatch(/There is no ACP "ACP-9"/);
    expect((await fails("panel", "set", JOB, "ACP-1-01")).error).toMatch(/Say what to change/);
    expect(revision()).toBe(before);
  });
});
