import { describe, expect, it } from "vitest";
import { buildRiserModel } from "../src/document/riser/riser-model.ts";

const JOBS = "/mnt/project-files/clickup-rebuilds/jobs";

async function job(file: string) {
  const fs = await import("node:fs");
  if (!fs.existsSync(file)) return null;
  const { parsePlot } = await import("../src/document/index.ts");
  return parsePlot(fs.readFileSync(file, "utf8"));
}

describe("an AC12 at its door on the riser", () => {
  it("is a branch out of the closet, its door's cables ending at it (Varisco, S21-3)", async () => {
    const doc = await job(`${JOBS}/Maria Varisco/Maria L. Varisco-Rogers Charter School.plt`);
    if (!doc) return;
    const model = buildRiserModel(doc);
    const panels = new Set(doc.devices.filter((device) => /^ACP-/.test(device.name)).map((device) => device.id));
    expect(model.closets.flatMap((info) => info.headEnd).some((head) => panels.has(head.id))).toBe(false);
    const branches = model.groups.filter((group) => group.deviceIds.some((id) => panels.has(id)));
    expect(branches.map((group) => group.label).sort()).toEqual(["To Door Controller (Typ. of 1): ACP-1-01; serving (1) door", "To Door Controller (Typ. of 1): ACP-1-02; serving (1) door"]);
    expect(model.groups.some((group) => /Card Reader/.test(group.head))).toBe(false);
    // The AC12's CAT6 lands on the patch panel like a camera's.
    for (const group of branches) expect(model.closets.find((info) => info.closet.id === group.closetId)?.patchedRight?.length).toBeGreaterThan(0);
  });

  it("draws Adelphi's 13 gate AC12s, on the schedules only, out at their gates (job 40 gap 7)", async () => {
    const doc = await job(`${JOBS}/Adelphi University/Adelphi University Garden City Campus.plt`);
    if (!doc) return;
    const model = buildRiserModel(doc);
    const room = model.closets.find((info) => info.closet.name === "PSB Panel Room")!;
    expect(room.headEnd).toEqual([]);
    const branch = model.groups.find((group) => group.closetId === room.closet.id)!;
    expect(branch.label).toBe("To Door Controllers (Typ. of 13): ACP-PSB-01 thru ACP-PSB-13; serving (13) doors");
  });
});
