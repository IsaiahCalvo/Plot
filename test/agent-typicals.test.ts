import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import { plotLocalApi } from "../src/node/local-api.ts";

/**
 * Typicals from the command line: a wiring file in, a generated Typical out,
 * checked by the circuit checker; a wrong landing is caught in plain words;
 * and the same commands answer through the local API.
 */

let root = "";
const JOB = "Cage Doors";

async function ok(...argv: string[]): Promise<any> {
  const reply = await runCommand(root, argv);
  if (!reply.ok) throw new Error(`${argv.join(" ")}: ${reply.error}`);
  return reply.result;
}

beforeEach(async () => {
  root = mkdtempSync(path.join(tmpdir(), "plot-agent-typ-"));
  await ok("job", "new", JOB, "--name", "Cage Doors");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("plot command layer: Typicals", () => {
  it("builds a Typical from a wiring file, links a Device, and passes the checker", async () => {
    const spec = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", spec);
    const step = await ok("typical", "new", JOB, "--kind", "door", "--family", "B", "--wiring", spec, "--subtitle", "Cage door, maglock");
    expect(step.changes.added).toEqual(["Typical B1"]);
    const shown = await ok("typical", "show", JOB, "B1");
    expect(shown.drawing).toBe("generated");
    expect(shown.parts[0]).toMatch(/^1\. Door Contact/);
    expect(shown.wiring.cables.find((c: { code: string }) => c.code === "L4").conductors).toEqual(["Red -> ML.Lock +", "Black -> ML.Lock -"]);
    await ok("device", "add", JOB, "--block", "CR", "--typical", "B1");
    expect((await ok("device", "list", JOB))[0].typical).toBe("B1");
    const check = await ok("check", JOB);
    expect(check).toMatchObject({ pass: true, failing: [] });
  });

  it("catches a lock wired backwards, and the terminal edit that fixes it", async () => {
    const spec = path.join(root, "b4.json");
    await ok("spec", "preset", "Door B4", "--out", spec);
    await ok("typical", "new", JOB, "--kind", "door", "--wiring", spec);
    // L4 is the lock cable; conductor 0 is Red. Land it on the lock's − instead of +.
    await ok("typical", "terminal", JOB, "B1", "--edit", JSON.stringify([{ op: "land", cable: "L4", conductor: 0, to: { part: "ML", terminal: "Lock -" } }, { op: "land", cable: "L4", conductor: 1, to: { part: "ML", terminal: "Lock +" } }]));
    const bad = await ok("check", JOB, "B1");
    expect(bad.pass).toBe(false);
    expect(bad.results[0].circuit.map((p: { text: string }) => p.text)).toContain("Wrong polarity: the maglock's − gets + from the lock power supply on L4 Red.");
    await ok("undo", JOB);
    expect((await ok("check", JOB, "B1")).pass).toBe(true);
  });

  it("refuses a part with a terminal that has no role, and saves one that is complete", async () => {
    const part = path.join(root, "part.json");
    const base = { id: "PS", kind: "powerSupply", label: "Power Supply", productId: "Maker Model", size: { w: 10, h: 12, d: 4 }, mount: { heightIn: 60, ref: "floor" }, slot: "backboard", face: "exit" };
    writeFileSync(part, JSON.stringify({ ...base, terminals: [{ name: "+DC" }] }));
    expect(await runCommand(root, ["part", "save", part, "--name", "Test supply"])).toMatchObject({ ok: false, error: expect.stringMatching(/terminal \+DC has no role/) });
    writeFileSync(part, JSON.stringify({ ...base, terminals: [{ name: "+DC", role: "source+" }, { name: "-DC", role: "source-" }] }));
    expect(await ok("part", "save", part, "--name", "Test supply")).toMatchObject({ saved: "test-supply", version: 1 });
    expect((await ok("library", "list")).parts.map((p: { id: string }) => p.id)).toContain("test-supply");
  });

  it("writes the detail as SVG an agent can look at", async () => {
    await ok("typical", "new", JOB, "--from-library", "A1");
    const svg = path.join(root, "a1.svg");
    const out = await ok("typical", "render", JOB, "A1", "--out", svg);
    expect(existsSync(svg)).toBe(true);
    expect(readFileSync(svg, "utf8")).toMatch(/^<svg[^>]+viewBox/);
    expect(out.widthIn).toBeGreaterThan(3);
  });
});

describe("the same commands through the local API", () => {
  let server: Server;
  afterEach(() => server?.close());

  it("POST /api/agent/run answers like the CLI, and /api/agent/revision names the last step", async () => {
    process.env.PLOT_JOBS_ROOT = root;
    let handler: ((req: any, res: any, next: () => void) => void) | null = null;
    (plotLocalApi() as any).configureServer({ middlewares: { use: (fn: typeof handler) => (handler = fn) } });
    server = createServer((req, res) => handler!(req, res, () => res.end()));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
    const post = (argv: string[]) => fetch(`${base}/api/agent/run`, { method: "POST", body: JSON.stringify({ argv }) }).then((r) => r.json());
    const reply = await post(["sheet", "add", JOB, "--section", "B", "--name", "Ground Floor"]);
    expect(reply).toMatchObject({ ok: true, command: "sheet add", result: { label: "Add Sheet B01" } });
    const head = await fetch(`${base}/api/agent/revision?path=${encodeURIComponent("Cage Doors/Cage Doors.plt")}`).then((r) => r.json());
    expect(head).toEqual({ revision: reply.result.revision, label: "Add Sheet B01" });
    expect(await post(["sheet", "nope", JOB])).toMatchObject({ ok: false, error: expect.stringMatching(/no command "sheet nope"/) });
  });
});
