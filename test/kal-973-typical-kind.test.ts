import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/** Issue 763: A1 is a card reader door Typical and the CAT 6 cable both, and a camera took the door by mistake. */
const { ok, fails } = useJob();

describe("KAL-973 a camera never takes a door Typical", () => {
  it("refuses it on add and on set, and points at the cable of the same code", async () => {
    const blocks: { block: string; category: string }[] = await ok("block", "list", JOB);
    const camera = blocks.find((one) => one.category === "Cameras")!.block;
    const before = (await ok("device", "list", JOB)).length;
    expect((await fails("device", "add", JOB, "--block", camera, "--typical", "A1")).error).toMatch(/is a camera, and A1 is a door Typical\. Pick a camera Typical, like N1\. For the cable A1, use --cable A1\./);
    expect((await ok("device", "list", JOB)).length).toBe(before);

    await ok("device", "add", JOB, "--block", camera, "--typical", "N1", "--tag", "C-9-99");
    // A2 is not in the job yet: read from the library, so it is refused before it comes in.
    expect((await fails("device", "set", JOB, "C-9-99", "--typical", "A2")).error).toContain("A2 is a door Typical");
    await ok("device", "set", JOB, "C-9-99", "--cable", "A1");
  });
});
