import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * A39's security relay where EDC hangs it, in the IDF (blind test set 2 round 2, KAL-612 fixes 32; Beaufort WHS
 * Design.pdf IDF note, SOW 3A and 4A): on the wall layout and the riser with G1 and L4 landing on it, its 12 VDC supply
 * listed by others, the Demolition List's words for a kept door on A39, and `typical show library:A39`.
 */

const { ok } = useJob(async (cli) => {
  await cli.ok("closet", "add", JOB, "--floor", "1", "--room", "1-03");
  await cli.ok("device", "add", JOB, "--block", "IC", "--sheet", "B01", "--at", "5,5", "--at", "9,5");
  await cli.ok("device", "set", JOB, "IC-1-01", "IC-1-02", "--typical", "library:A39");
  await cli.ok("device", "status", JOB, "IC-1-02", "replace", "--keep", "lock,contact,rex");
});

type Box = { tag: string; kind: string; model: string; by: string };
type Row = { cells: Record<string, string> };

describe("A39's security relay in the closet", () => {
  it("hangs one relay a door on the wall, with its 12 VDC supply by others beside it", async () => {
    const { closets } = await ok("gear", "list", JOB);
    const boxes: Box[] = closets[0].boxes;
    const relays = boxes.filter((box) => box.kind === "relay");
    // gear list names the furnishing party "contractor", as Worcester TY-010 reads "BY SECURITY SYSTEM CONTRACTOR" (owner OK 2026-12-02).
    expect(relays.map((box) => [box.tag, box.model, box.by])).toEqual([["SR-1", "ACC-IOX-RELAY", "contractor"], ["SR-2", "ACC-IOX-RELAY", "contractor"]]);
    const supplies = boxes.filter((box) => /^PS-SR-/.test(box.tag));
    expect(supplies.map((box) => box.by)).toEqual(["others", "others"]);
  });

  it("draws the relays on the riser, where G1 and L4 land", async () => {
    const riser = await ok("riser", "show", JOB);
    const heads = riser.closets.flatMap((closet: { headEnd: { name: string; codes: string; power?: boolean }[] }) => closet.headEnd);
    expect(heads).toContainEqual(expect.objectContaining({ name: "SR-1, SR-2", codes: "G1,L4", power: true }));
  });

  it("buys each relay once and lists its 12 VDC supply by others on the Bill of Materials", async () => {
    const bom = await ok("schedule", "show", JOB, "bom");
    const rows: Row[] = bom.groups.flatMap((group: { rows: Row[] }) => group.rows);
    const relay = rows.filter((row) => row.cells["Part Number"] === "ACC-IOX-RELAY");
    expect(relay.map((row) => row.cells.Qty)).toEqual(["2"]);
    const supply = rows.find((row) => /12 VDC Supply for the Security Relay/.test(row.cells.Description ?? ""));
    expect(supply?.cells).toMatchObject({ Qty: "2", Manufacturer: "", "Part Number": "" });
    expect(supply?.cells.Description).toMatch(/\(by others\)$/);
  });
});

describe("words for an A39 door", () => {
  it("keeps only what A39 has on the Demolition List, landed by the intercom and its relay", async () => {
    const demo = await ok("schedule", "show", JOB, "demo");
    const rows: Row[] = demo.groups.flatMap((group: { rows: Row[] }) => group.rows);
    const work = rows.find((row) => row.cells["Block Name"] === "IC-1-02")?.cells.Work;
    expect(work).toBe("Remove the existing reader and turn it over to the owner. Keep the door's lock and contact: the new intercom and its security relay land them.");
  });

  it("shows a library Typical the job lacks yet, named library:A21", async () => {
    const shown = await ok("typical", "show", JOB, "library:A21");
    expect(shown.typical).toBe("A21");
    expect(shown.fromLibrary).toMatch(/not in this job yet: device set --typical library:A21/);
  });
});
