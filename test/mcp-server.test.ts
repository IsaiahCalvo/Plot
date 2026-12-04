import { execFile } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable, Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { runCommand } from "../src/agent/commands.ts";
import type { ToolResult } from "../src/agent/mcp-tools.ts";
import { serveMcp } from "../src/cli/mcp-server.ts";
import { readPlot } from "../src/document/plot-store.ts";

const cli = fileURLToPath(new URL("../bin/plot.mjs", import.meta.url));
const request = (id: number | string, method: string, params?: unknown) => ({ jsonrpc: "2.0", id, method, params });
const call = (id: number, name: string, args?: unknown) => request(id, "tools/call", { name, arguments: args });
const line = (value: unknown) => JSON.stringify(value) + "\n";
const framed = (value: unknown) => {
  const body = JSON.stringify(value);
  return Buffer.from("Content-Length: " + Buffer.byteLength(body) + "\r\n\r\n" + body);
};
type Reply = { id: number | string | null; result?: ToolResult; error?: { code: number } };

let root: string;
let file: string;
beforeEach(() => { root = mkdtempSync(path.join(tmpdir(), "plot-mcp-test-")); });
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function fixture(folder: string, name: string): Promise<string> {
  const reply = await runCommand(root, ["job", "new", folder, "--name", name]);
  if (!reply.ok) throw new Error(reply.error);
  return path.join(root, folder, name + ".plt");
}

async function exchange(chunks: (string | Buffer)[], options = { root, file: undefined as string | undefined }): Promise<Buffer> {
  const replies: Buffer[] = [];
  const output = new Writable({ write(chunk, _encoding, done) { replies.push(Buffer.from(chunk)); done(); } });
  await serveMcp(Readable.from(chunks), output, options);
  return Buffer.concat(replies);
}

async function lines(messages: unknown[], defaultFile?: string, jobsRoot = root): Promise<Reply[]> {
  const raw = await exchange(messages.map(line), { root: jobsRoot, file: defaultFile });
  return raw.toString().trim().split("\n").filter(Boolean).map((reply) => JSON.parse(reply));
}

function value(reply: Reply | undefined): unknown {
  expect(reply?.result?.isError, reply?.result?.content?.[0]?.text).toBeUndefined();
  return JSON.parse(reply!.result!.content[0]!.text);
}

describe("plot mcp", () => {
  it("negotiates, lists every tool, ignores notifications and reports protocol errors", async () => {
    const raw = await exchange([
      line(request(1, "initialize", { protocolVersion: "2025-06-18" })),
      line({ jsonrpc: "2.0", method: "notifications/initialized" }),
      line(request("liveness", "ping")),
      line(request(2, "tools/list")),
      "{broken\n",
      line({ jsonrpc: "1.0", id: 0, method: "ping" }),
      line(request(3, "bogus")),
      line(request(4, "tools/call", {})),
      line(call(5, "plot_missing")),
      line(request(6, "initialize", { protocolVersion: "unknown-version" })),
    ]);
    const replies = raw.toString().trim().split("\n").map((reply) => JSON.parse(reply));
    expect(replies.map(({ id }) => id)).toEqual([1, "liveness", 2, null, null, 3, 4, 5, 6]);
    expect(replies[0].result).toMatchObject({ protocolVersion: "2025-06-18", capabilities: { tools: {} }, serverInfo: { name: "plot" } });
    expect(replies[1].result).toEqual({});
    const tools = replies[2].result.tools;
    expect(tools).toHaveLength(25);
    expect(tools).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "plot_import_visio_stencil", inputSchema: expect.objectContaining({ required: ["sourcePath"] }) }),
      expect.objectContaining({ name: "plot_import_tabular", inputSchema: expect.objectContaining({ required: ["sourcePath", "destination"] }) }),
    ]));
    expect(tools.find(({ name }: { name: string }) => name === "plot_place_typical")).toMatchObject({
      inputSchema: { type: "object", required: ["typical", "sheet", "block", "x", "y"] },
      annotations: { readOnlyHint: false, idempotentHint: false, destructiveHint: false },
    });
    expect(replies.slice(3, 7).map(({ error }) => error.code)).toEqual([-32700, -32600, -32601, -32602]);
    expect(replies[7].result.isError).toBe(true);
    expect(replies[8].result.protocolVersion).toBe("2025-11-25");
  });

  it("uses UTF-8 byte lengths for split and combined Content-Length frames", async () => {
    const frame = framed(request("학교 📝", "ping"));
    const at = frame.indexOf(Buffer.from("학")) + 1;
    const input = [frame.subarray(0, 9), frame.subarray(9, at), Buffer.concat([
      frame.subarray(at), framed(request(2, "ping")), Buffer.from(line(request(3, "ping"))),
    ])];
    const expected = Buffer.concat([
      framed({ jsonrpc: "2.0", id: "학교 📝", result: {} }),
      framed({ jsonrpc: "2.0", id: 2, result: {} }),
      Buffer.from(line({ jsonrpc: "2.0", id: 3, result: {} })),
    ]);
    expect(await exchange(input)).toEqual(expected);
    expect(await exchange(["Content-Length: 20\r\n\r\n{}"])).toEqual(
      framed({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Incomplete Content-Length message." } }),
    );
  });

  it("reports malformed lengths and continues with the next frame", async () => {
    for (const length of ["oops", "-1", "0", "999999999999999999", "1\r\nContent-Length: 2"]) {
      const next = framed(request(1, "ping"));
      expect(await exchange([`Content-Length: ${length}\r\n\r\n`, next])).toEqual(Buffer.concat([
        framed({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid Content-Length." } }),
        framed({ jsonrpc: "2.0", id: 1, result: {} }),
      ]));
    }
  });

  it("keeps explicit job slots and fills omitted or empty slots for a bound file", async () => {
    const bound = await fixture("Bound", "Bound School");
    await fixture("Other", "Other School");
    const replies = await lines([
      call(1, "plot_run_command", { argv: ["job", "show"] }),
      call(2, "plot_run_command", { argv: ["job", "show", "Other"] }),
      call(3, "plot_run_command", { argv: ["job", "show", ""] }),
      call(4, "plot_run_command", { argv: ["typical", "new", "--kind", "door", "--pin", "true"] }),
      call(5, "plot_run_command", { argv: ["typical", "edit", "Bound", "A1", "--pin", "false"] }),
      call(6, "plot_create_typical", { kind: "door", pin: true, force: true }),
      call(7, "plot_update_typical", { typical: "A2", pin: false }),
    ], bound);
    expect(replies.slice(0, 3).map((reply) => value(reply))).toMatchObject([
      { project: "Bound School" }, { project: "Other School" }, { project: "Bound School" },
    ]);
    value(replies[3]);
    for (const reply of replies.slice(4)) value(reply);
  });

  it("accepts an equals-sign file argument", async () => {
    const bound = await fixture("Bound", "Bound School");
    const child = promisify(execFile)(process.execPath, [cli, "mcp", `--file=${bound}`, "--root", root], { timeout: 25000 });
    child.child.stdin!.end(line(call(1, "plot_get_project")));
    const { stdout } = await child;
    expect(value(JSON.parse(stdout))).toMatchObject({ project: "Bound School" });
  }, 30_000);

  it("acts on the selected PLT, supports individual overrides and leaves rejected writes out", async () => {
    file = await fixture("First", "First School");
    const second = await fixture("Second", "Second School");
    const before = readPlot(second).revision;
    const replies = await lines([
      call(0, "plot_get_project"),
      call(1, "plot_get_project", { file: second }),
      call(2, "plot_create_typical", { kind: "camera", notes: ["MCP note"] }),
      call(3, "plot_list_typicals"),
      call(4, "plot_list_sheets"),
      call(5, "plot_list_symbols"),
      call(6, "plot_run_command", { argv: ["sheet", "add", "--section", "B"] }),
      call(7, "plot_run_command", { argv: ["act", "--actions", "-"] }),
      call(8, "plot_get_project", { file: second, job: "First" }),
      call(9, "plot_get_project", { file: "nope.pdf" }),
      call(10, "plot_list_commands"),
      call(11, "plot_get_typical", { typical: "library:A1" }),
    ], file, path.join(root, "elsewhere"));
    expect(value(replies[0])).toMatchObject({ project: "First School" });
    expect(value(replies[1])).toMatchObject({ project: "Second School" });
    expect(value(replies[2])).toMatchObject({ changed: true });
    expect(value(replies[4])).toEqual(expect.arrayContaining([expect.objectContaining({ sheet: "B01" })]));
    expect(value(replies[5])).toEqual(expect.arrayContaining([expect.objectContaining({ id: "block-c" })]));
    expect(value(replies[6])).toMatchObject({ changed: true });
    expect(replies.slice(7, 10).map((reply) => reply.result?.isError)).toEqual([true, true, true]);
    expect(value(replies[10])).toEqual(expect.arrayContaining([
      expect.objectContaining({ name: "sheet title", nightly: false }), expect.objectContaining({ name: "labor show", nightly: true }),
    ]));
    expect(value(replies[11])).toMatchObject({ wiringSpec: { context: { kind: "door" }, parts: expect.any(Array) } });
    expect(readPlot(second).revision).toBe(before);
    const typical = readPlot(file).document.typicals.find((item) => item.notes.includes("MCP note"))!.id;
    expect(value(replies[3])).toEqual(expect.arrayContaining([expect.objectContaining({ id: typical })]));
    const next = await lines([
      call(0, "plot_update_typical", { typical, notes: [], subtitle: "New title" }),
      call(1, "plot_get_typical", { typical }),
      call(2, "plot_place_typical", { typical, sheet: "B01", block: "C", x: 5, y: 6 }),
      call(3, "plot_list_devices", { sheet: "B01", block: "C" }),
      call(4, "plot_delete_typical", { typical }),
      call(5, "plot_run_command", { argv: ["undo"] }),
      call(6, "plot_delete_typical", { typical }),
    ], file);
    expect(value(next[0])).toMatchObject({ changed: true });
    expect(value(next[1])).toMatchObject({ notes: [], heading: expect.stringContaining("New title") });
    expect(value(next[2])).toMatchObject({ changed: true });
    expect(value(next[3])).toEqual([expect.objectContaining({ at: [5, 6] })]);
    expect(next[4]?.result?.isError).toBe(true);
    value(next[5]);
    expect(value(next[6])).toMatchObject({ changed: true });
  }, 30_000);

  it("routes .kvjob files through Walkthru import, Survey export and field review", async () => {
    file = await fixture("Suite", "Suite School");
    const pdf = await PDFDocument.create();
    pdf.addPage([1224, 792]);
    const walk = path.join(root, "walk.kvjob");
    const manifest = {
      format: "kalvoe.job", version: 1, sourceApp: "walkthru",
      pages: [{ pageId: "P1", file: "pages/plan.pdf", widthPt: 1224, heightPt: 792 }],
      items: [{ suiteId: "camera-mcp", tag: "C-1-01", pageId: "P1", position: { x: 0.5, y: 0.5 }, library: { categoryName: "Cameras", typeName: "Verkada CD43" } }],
    };
    writeFileSync(walk, zipSync({ "package.json": strToU8(JSON.stringify(manifest)), "pages/plan.pdf": await pdf.save() }));
    const out = path.join(root, "for-survey.kvjob");
    const results = await lines([
      call(0, "plot_import_kvjob", { packagePath: walk, dryRun: true }),
      call(1, "plot_get_project"),
      call(2, "plot_import_kvjob", { packagePath: walk }),
      call(3, "plot_import_kvjob", { packagePath: walk }),
      call(4, "plot_export_kvjob", { out }),
    ], file);
    expect(value(results[0])).toMatchObject({ dryRun: true, devices: 1 });
    expect(value(results[1])).toMatchObject({ devices: 0 });
    expect(value(results[2])).toMatchObject({ devices: 1, changed: true });
    expect(value(results[3])).toMatchObject({ devices: 0, changed: false });
    expect(value(results[4])).toMatchObject({ kvjob: out, items: 1 });
    const exported = JSON.parse(strFromU8(unzipSync(readFileSync(out))["package.json"]!));
    expect(exported).toMatchObject({ sourceApp: "plot", items: [expect.objectContaining({ suiteId: "camera-mcp" })] });
    const returned = path.join(root, "from-survey.kvjob");
    exported.sourceApp = "survey";
    exported.items[0].location = "Gym Annex";
    writeFileSync(returned, zipSync({ "package.json": strToU8(JSON.stringify(exported)) }));
    const reviewed = await lines([
      call(0, "plot_apply_field_changes", { packagePath: returned }),
      call(1, "plot_apply_field_changes", { packagePath: returned, accept: "1", dryRun: true }),
      call(2, "plot_apply_field_changes", { packagePath: returned }),
      call(3, "plot_apply_field_changes", { packagePath: returned, accept: "1" }),
      call(4, "plot_apply_field_changes", { packagePath: returned }),
    ], file);
    for (const index of [0, 2]) expect(value(reviewed[index])).toMatchObject({ from: "survey", suggestions: [expect.objectContaining({ kind: "location" })] });
    expect(value(reviewed[1])).toMatchObject({ dryRun: true });
    expect(value(reviewed[3])).toMatchObject({ changed: true });
    expect(value(reviewed[4])).toMatchObject({ suggestions: [] });
  }, 120_000);

  it("starts through bin/plot.mjs and uses PLOT_URL for jobs and a local file when requested", async () => {
    file = await fixture("Local", "Local School");
    const seen: unknown[] = [];
    const server = createServer(async (req, res) => {
      let body = "";
      for await (const chunk of req) body += chunk;
      seen.push({ method: req.method, url: req.url, body: JSON.parse(body) });
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true, result: { project: "Live School" } }));
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("No server address");
      const child = promisify(execFile)(process.execPath, [cli, "mcp"], {
        env: { ...process.env, PLOT_URL: "http://127.0.0.1:" + address.port, PLOT_JOBS_ROOT: root },
        timeout: 25_000,
      });
      child.child.stdin!.end([
        call(1, "plot_get_project", { job: "Live" }),
        call(2, "plot_get_project", { file }),
        call(3, "plot_apply_field_changes", { job: "Live", packagePath: "return.kvjob", picks: { "shared-id": "C-1-01" } }),
      ].map(line).join(""));
      const { stdout, stderr } = await child;
      expect(stderr).toBe("");
      const replies = stdout.trim().split("\n").map((reply) => JSON.parse(reply));
      expect(value(replies[0])).toEqual({ project: "Live School" });
      expect(value(replies[1])).toMatchObject({ project: "Local School" });
      expect(seen).toEqual([
        { method: "POST", url: "/api/agent/run", body: { argv: ["job", "show", "Live"] } },
        { method: "POST", url: "/api/agent/run", body: { argv: ["job", "field-changes", "Live", path.resolve("return.kvjob"), "--pick=shared-id=C-1-01"] } },
      ]);
    } finally {
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    }
  }, 30_000);
});
