import { writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { JOB, useJob } from "./agent-cli-kit.ts";

/**
 * Hub job 154 gap 3 (Escher SRO): a predictive Wi-Fi survey tags each access point with its channels (1 / 36) and a
 * power per radio, and Plot had nowhere to keep them. A WAP now takes its radio plan (`--channel24 --channel5
 * --channel6 --txPower --antenna`), and the Wi-Fi Schedule prints it when present.
 */

const { ok, root } = useJob(async (cli) => {
  await cli.ok("device", "add", JOB, "--block", "WAP", "--sheet", "B01", "--at", "6,4", "--at", "12,4", "--location", "Lobby");
});

const show = async () => ok("schedule", "show", JOB, "wifi");
const rows = async (): Promise<Record<string, string>[]> => (await show()).groups.flatMap((group: { rows: { cells: Record<string, string> }[] }) => group.rows.map((row) => row.cells));

describe("the Wi-Fi Schedule carries a survey's radio plan (hub job 154 gap 3)", () => {
  it("lists access points with no radio plan", async () => {
    const table = await show();
    expect(await rows()).toMatchObject([{ Tag: "WAP-1-01", Location: "Lobby", "5 GHz Channel": "" }, { Tag: "WAP-1-02" }]);
    expect(table.sheets).toHaveLength(1);
  });

  it("takes channels, power and antenna on the Device and prints a row for every access point", async () => {
    const set = await ok("device", "set", JOB, "WAP-1-01", "--channel24", "1", "--channel5", "36", "--txPower", "12 dBm", "--antenna", "Omni, down");
    expect(set.label).toContain("WAP-1-01");
    const table = await show();
    expect(table.title).toBe("Wi-Fi Schedule");
    expect(table.section).toBe("G");
    expect(table.sheets.length).toBe(1);
    expect(table.columns).toEqual(["Tag", "Location", "Model", "Ceiling Type", "2.4 GHz Channel", "5 GHz Channel", "Transmit Power", "Antenna", "Switch", "PoE", "Uplink", "Typical", "Page"]);
    const [one, two] = await rows();
    expect(one).toMatchObject({ Tag: "WAP-1-01", Location: "Lobby", "2.4 GHz Channel": "1", "5 GHz Channel": "36", "Transmit Power": "12 dBm", Antenna: "Omni, down", Typical: "W1", Page: "B01" });
    // The model comes from the Typical's access point until one is typed.
    expect(one!.Model).toMatch(/^AP-\d+/);
    expect(two).toMatchObject({ Tag: "WAP-1-02", "5 GHz Channel": "" });
    await ok("device", "set", JOB, "WAP-1-02", "--model", "AP-505");
    expect((await rows())[1]!.Model).toBe("AP-505");
  });

  it("adds a 6 GHz column only once a 6 GHz channel is typed", async () => {
    await ok("device", "set", JOB, "WAP-1-01", "--channel5", "36");
    expect((await show()).columns).not.toContain("6 GHz Channel");
    await ok("device", "set", JOB, "WAP-1-02", "--channel6", "37");
    expect((await show()).columns).toContain("6 GHz Channel");
    expect((await rows())[1]!["6 GHz Channel"]).toBe("37");
  });

  it("takes typing in its white cells and an Excel or CSV import by Tag", async () => {
    await ok("device", "set", JOB, "WAP-1-01", "--channel24", "1");
    const typed = await ok("schedule", "set", JOB, "wifi", "--row", "WAP-1-02", "--col", "5 GHz Channel", "--value", "149");
    expect(typed.label).toBe("Edit WAP-1-02: 5 GHz channel");
    const file = path.join(root(), "wifi.csv");
    writeFileSync(file, "Tag,2.4 GHz Channel,Transmit Power\nWAP-1-01,6,10 dBm\n");
    await ok("schedule", "import", JOB, "wifi", "--file", file);
    const [one, two] = await rows();
    expect(one).toMatchObject({ "2.4 GHz Channel": "6", "Transmit Power": "10 dBm" });
    expect(two!["5 GHz Channel"]).toBe("149");
  });

  it("is listed among the job's tables with its white columns", async () => {
    const list = await ok("schedule", "list", JOB);
    expect(list.find((item: { schedule: string }) => item.schedule === "wifi")).toMatchObject({ title: "Wi-Fi Schedule", key: "Tag" });
  });
});
