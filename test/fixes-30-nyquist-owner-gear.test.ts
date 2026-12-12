import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { pagingRiser } from "../src/document/systems/paging-riser.ts";

/**
 * Blind test set 2, job 05 (Eastern Regional HS, fixes 30 under KAL-612). EDC's Nyquist calculator for the school
 * buys no 10U cabinet, TL-SG1016PE, HT813 or DDU250 (the head end rides the owner's rack and network beside the IP
 * speakers), buys the PBX integration service and the 3-year updates, and buys an admin phone, UPS and rack shelf
 * for each amplifier closet. A typed CSD2X2VR stays a CSD2X2VR, the NQ-S1810WBC swaps in, and Land all lands a
 * cable given a switch but no port.
 */
const root = mkdtempSync(path.join(tmpdir(), "plot-fixes-30-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));
const ok = async (...argv: string[]) => {
  const reply = (await runCommand(root, argv)) as any;
  expect(reply.ok, JSON.stringify(reply).slice(0, 400)).toBe(true);
  return reply.result;
};
const file = (job: string) => path.join(root, job, readdirSync(path.join(root, job)).find((n) => n.endsWith(".plt"))!);
const doc = (job: string) => parsePlot(readFileSync(file(job), "utf8")) as any;
const bom = async (job: string) => {
  const table = await ok("schedule", "show", job, "bom");
  return (table.groups as { heading: string; rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => ({ group: group.heading, ...row.cells })));
};
const numbers = async (job: string) => (await bom(job)).map((row: any) => row["Part Number"]);
const qtyOf = async (job: string, number: string) => (await bom(job)).filter((row: any) => row["Part Number"] === number).reduce((n, row: any) => n + Number(row["Qty"]), 0);
const ampTo = async (job: string) => {
  const table = await ok("schedule", "show", job, "cable");
  return (table.groups as { rows: { cells: Record<string, string> }[] }[]).flatMap((group) => group.rows.map((row) => row.cells)).filter((cells) => cells["From"]!.startsWith("AMP") && cells["Cable"] === "A1").map((cells) => cells["To"]);
};

async function headEnd(job: string, ip: boolean) {
  await ok("job", "new", job, "--name", job, "--systems", "Paging");
  await ok("closet", "add", job, "--floor", "1", "--room", "403");
  await ok("closet", "wall", job, "MDF", "--wall", "existing", "--network", "others", "--rack", "existing");
  await ok("device", "add", job, "--block", "PA", "--sheet", "B01", "--at", "20,10");
  await ok("device", "add", job, "--block", "AMP", "--sheet", "B01", "--at", "21,10", "--zone", "1 Hall");
  await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "10,10", "--zone", "1 Hall");
  if (ip) await ok("device", "add", job, "--block", "SPK", "--sheet", "B01", "--at", "12,10", "--typical", "V21");
  await ok("closet", "land-all", job);
}

describe("a Nyquist head end in the owner's rack, on the owner's network with IP speakers", () => {
  it("buys no cabinet, head end switch, HT813 or desk mic, and buys the PBX service and updates", async () => {
    await headEnd("A", true);
    const bought = await numbers("A");
    for (const gone of ["MA-EWR-10-17SD", "TL-SG1016PE", "HT813", "DDU250"]) expect(bought).not.toContain(gone);
    expect(bought).toEqual(expect.arrayContaining(["NQ-C4000PBXI", "NQ-C4SWUP3YRB1", "NQ-T1100"]));
    expect(await qtyOf("A", "LENSSHELF1")).toBe(1);
  }, 60_000);

  it("lands the amplifier on the closet switch and says so in the note, the key and the riser", async () => {
    // On the owner's own switch the owner's IT gives the port (fixes 29), so the amplifier's cable names no number.
    expect(await ampTo("A")).toEqual(["SW-MDF, port by owner IT"]);
    expect((await ok("typical", "show", "A", "V18")).notesAsPrinted[0]).toContain("one CAT6 (A1) to the network switch in the closet");
    const printed: string[] = (await ok("typical", "show", "A", "V17")).partsAsPrinted;
    expect(printed.filter((line) => line.endsWith("(not used)")).map((line) => line.split(", ").pop())).toEqual(["MA-EWR-10-17SD (not used)", "TL-SG1016PE (not used)", "HT813 (not used)"]);
    const riser = pagingRiser(doc("A"));
    expect(riser.boxes.find((box) => box.id === "switch")).toBeUndefined();
    const head = riser.boxes.find((box) => box.id === "head")!.text;
    expect(head).toContain("(owner's rack, UPS)");
    expect(head).not.toContain("DDU250");
    expect(riser.links.find((link) => link.to === "phone")!.label).toBe("Bogen PBX integration");
  }, 60_000);

  it("buys an admin phone, a UPS and a shelf for a closet that holds only amplifiers", async () => {
    await ok("closet", "add", "A", "--floor", "1", "--room", "405");
    await ok("device", "add", "A", "--block", "AMP", "--sheet", "B01", "--at", "22,10", "--zone", "2 Gym", "--closet", "IDF 1");
    expect(await qtyOf("A", "NQ-T1100")).toBe(2);
    expect(await qtyOf("A", "LENSUPS1500")).toBe(2);
    expect(await qtyOf("A", "LENSSHELF1")).toBe(2);
  }, 60_000);
});

describe("a Nyquist head end in the owner's rack with no IP speakers", () => {
  it("keeps its switch and HT813 but buys no cabinet", async () => {
    await headEnd("B", false);
    const bought = await numbers("B");
    expect(bought).toEqual(expect.arrayContaining(["TL-SG1016PE", "HT813"]));
    expect(bought).not.toContain("MA-EWR-10-17SD");
    expect(await ampTo("B")).toEqual([expect.stringMatching(/TL-SG1016PE port 7$/)]);
  }, 60_000);
});
