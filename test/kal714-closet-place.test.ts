import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { runCommand } from "../src/agent/commands.ts";
import { parsePlot } from "../src/document/model.ts";
import { closetRfis, drawingList } from "../src/document/front-data.ts";
import { closetOwnLabel, closetPlanOf } from "../src/document/closets.ts";

/**
 * KAL-714 item 4, blind test 04 (Amity): EDC's LENS layouts mark Bethany's MDF/IDF "(Assumption Per Seo) Rm:
 * Tel/Data" and Orange's "(Location Unknown) Not on Map". Plot could mark a closet only verify in field.
 * closet edit --place assumed marks a room that is a guess: the riser says so and the Pending RFI Log asks.
 */
let root = "";
beforeAll(() => { root = mkdtempSync(path.join(tmpdir(), "plot-714-place-")); });
afterAll(() => rmSync(root, { recursive: true, force: true }));
const run = (...argv: string[]) => runCommand(root, argv) as Promise<any>;
const ok = async (...argv: string[]): Promise<any> => { const r = await run(...argv); expect(r.ok, JSON.stringify(r).slice(0, 400)).toBe(true); return r.result; };
const doc = (job: string) => parsePlot(readFileSync(path.join(root, job, readdirSync(path.join(root, job)).find((f) => f.endsWith(".plt"))!), "utf8"));
const place = async (job: string, name: string) => (await ok("closet", "list", job)).closets.find((c: any) => c.name === name).place;

describe("a closet whose room is assumed or unknown", () => {
  it("marks it assumed, says so on the riser and in the Pending RFI Log, and clears it", async () => {
    await ok("job", "new", "A", "--name", "A");
    await ok("closet", "add", "A", "--floor", "1", "--name", "MDF", "--room", "Tel/Data 403", "--place", "assumed");
    expect(await place("A", "MDF")).toBe("assumed");
    const d = doc("A");
    expect(closetOwnLabel(closetPlanOf(d).closets[0]!)).toBe("MDF (Tel/Data 403, assumed)");
    expect(drawingList(d as never).rfis?.map((r) => r.description)).toEqual(["Confirm the room of MDF (Tel/Data 403): it is placed on a guess."]);
    await ok("closet", "edit", "A", "MDF", "--place", "unknown");
    expect(await place("A", "MDF")).toBe("unknown");
    expect(closetOwnLabel(closetPlanOf(doc("A")).closets[0]!)).toBe("MDF (Tel/Data 403, verify in field)");
    await ok("closet", "edit", "A", "MDF", "--place", "known");
    expect(await place("A", "MDF")).toBe("known");
    expect(drawingList(doc("A") as never).rfis).toBeUndefined();
  }, 120_000);

  it("keeps assumed when --verify off clears nothing else, and refuses bad words", async () => {
    await ok("job", "new", "B", "--name", "B");
    await ok("closet", "add", "B", "--floor", "1", "--name", "MDF", "--place", "assumed");
    await ok("closet", "edit", "B", "MDF", "--verify", "off");
    expect(await place("B", "MDF")).toBe("assumed");
    expect((await run("closet", "edit", "B", "MDF", "--place", "maybe")).error).toMatch(/known, assumed or unknown/);
    expect((await run("closet", "edit", "B", "MDF", "--place", "known", "--verify", "on")).error).toMatch(/not both/);
  }, 120_000);

  it("names the closet and its building in each row, an unknown room first asked by name", () => {
    expect(closetRfis([
      { id: "a", name: "MDF", room: "", buildingFloor: 1, building: "Orange Campus", verify: true },
      { id: "b", name: "MDF", room: "Tel/Data 403", buildingFloor: 1, building: "Bethany Campus", assumed: true },
      { id: "c", name: "IDF 1", room: "A23", buildingFloor: 1 },
    ])).toEqual([
      { gc: "", se: "", description: "Name the room for MDF, Orange Campus: the room is not known yet." },
      { gc: "", se: "", description: "Confirm the room of MDF, Bethany Campus (Tel/Data 403): it is placed on a guess." },
    ]);
  });
});
