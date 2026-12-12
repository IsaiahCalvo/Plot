// Mt Vernon gap 2 (Nov 13): an owner's Schlage BE467F ENGAGE in basic mode stands alone, on four AA batteries.
// Its Type C1 drew no gateway, and Issue asked 30 times for a gateway and a voltage.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { setWarnings, setWarningText } from "../src/document/issue-checks.ts";
import { parsePlot } from "../src/document/model.ts";
import { isStandaloneLock } from "../src/document/panel-layout/wireless.ts";
import { parseWiring } from "../src/document/typical-wiring-parse.ts";

let root = "";
async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}
const SPEC = path.resolve("test/fixtures/c1-engage-standalone.json");

beforeAll(() => {
  root = mkdtempSync(path.join(tmpdir(), "plot-standalone-lock-"));
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe("a standalone battery lock", () => {
  it("reads as standalone from its notes", () => {
    expect(isStandaloneLock(parseWiring(JSON.parse(readFileSync(SPEC, "utf8"))) ?? undefined)).toBe(true);
  });

  it("asks for no gateway and no voltage", async () => {
    const job = "Units";
    await ok("job", "new", job, "--name", job);
    const made = await ok("typical", "new", job, "--kind", "door", "--wiring", SPEC);
    const code = (made.changes.added as string[]).find((name) => name.startsWith("Typical "))!.slice(8);
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "5,5", "--at", "7,5", "--typical", code);
    const doc = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const words = setWarnings(doc as never).map((w) => setWarningText(w as never));
    expect(words.filter((text) => /No gateway|No voltage/.test(text))).toEqual([]);
    // Nor a reader port: with a panel on the job, the two locks land nowhere and buy no board.
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "9,5", "--model", "MP1502");
    const panel = (await ok("panel", "list", job))[0] ?? (await ok("panel", "list", job)).panels?.[0];
    const shown = await ok("panel", "show", job, panel.panel ?? panel.tag ?? panel);
    expect(shown.landings).toEqual([]);
  });
});

describe("a call-only intercom on a door Typical (Mt Vernon gap 1)", () => {
  it("takes no reader port: one network plug, no lock, reader or wires to a panel", async () => {
    const { isCallOnlyIntercom } = await import("../src/document/panel-layout/doors.ts");
    const station = { id: "IC", kind: "intercom", terminals: [] } as never;
    const plug = { id: "A1", code: "A1", conductors: [], plugTo: "IC" } as never;
    expect(isCallOnlyIntercom({ wiring: { parts: [station], cables: [plug] } as never })).toBe(true);
    const relay = { id: "A2", code: "A2", conductors: [{ color: "Red", to: [] }] } as never;
    expect(isCallOnlyIntercom({ wiring: { parts: [station], cables: [plug, relay] } as never })).toBe(false);
    expect(isCallOnlyIntercom({ wiring: { parts: [station, { id: "LK", kind: "lock", terminals: [] }], cables: [plug] } as never })).toBe(false);
  });
});

describe("an intercom whose relay goes into another door's input (Mt Vernon gap 1)", () => {
  it("joins that door: no port and no door of its own, and I01 says so", async () => {
    const job = "Relay";
    await ok("job", "new", job, "--name", job);
    await ok("typical", "new", job, "--from-library", "A9");
    await ok("typical", "new", job, "--from-library", "A1");
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "9,5", "--model", "MP1502");
    const doc0 = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const a1 = doc0.typicals.find((t) => t.library?.id === "lib-door-a1")!;
    const a9 = doc0.typicals.find((t) => t.library?.id === "lib-door-a9")!;
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "5,5", "--typical", `${a1.family}${a1.number}`);
    const door = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8")).devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === a1.id)!.name;
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "7,5", "--typical", `${a9.family}${a9.number}`);
    const doc1 = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    const ic = doc1.devices.find((d) => d.typical?.kind === "ref" && d.typical.typicalId === a9.id)!.name;
    await ok("device", "set", job, ic, "--door", door);
    const panel = (await ok("panel", "list", job)).panels[0];
    expect(panel.doors).toEqual([door]);
    const shown = await ok("panel", "show", job, panel.panel);
    expect(shown.landings.map((l: { devices: string[] }) => l.devices)).toEqual([[door, ic]]);
    const { accessSchedule } = await import("../src/document/set-schedules/access.ts");
    const doc2 = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8"));
    expect(JSON.stringify(accessSchedule(doc2 as never))).toContain(`${ic} relay into this door's REX input`);
  });
});

describe("a Door Block's typed tag is its door name (Adelphi gap 1)", () => {
  it("prints D-AHE-01 on the panel, not D-1-01", async () => {
    const job = "Campus";
    await ok("job", "new", job, "--name", job);
    await ok("typical", "new", job, "--from-library", "A1");
    const a1 = parsePlot(readFileSync(path.join(root, job, `${job}.plt`), "utf8")).typicals.find((t) => t.library?.id === "lib-door-a1")!;
    await ok("device", "add", job, "--block", "ACP", "--sheet", "B01", "--at", "9,5", "--model", "MP1502");
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "5,5", "--typical", `${a1.family}${a1.number}`, "--tag", "D-AHE-01");
    await ok("device", "add", job, "--block", "D", "--sheet", "B01", "--at", "6,5", "--typical", `${a1.family}${a1.number}`);
    const panel = (await ok("panel", "list", job)).panels[0];
    expect(panel.doors).toContain("D-AHE-01");
    expect(panel.doors).not.toContain("");
  });
});
