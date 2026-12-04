import { strToU8, zipSync } from "fflate";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it, vi } from "vitest";
import { actionCatalog } from "../src/agent/actions-catalog.ts";
import { browserToolExecutor } from "../src/agent/browser-tools.ts";
import { plotTools, type ToolResult } from "../src/agent/mcp-tools.ts";
import { installWebMcp } from "../src/agent/webmcp.ts";
import { newProjectDocument } from "../src/document/new-project.ts";
import { builtinTypicalsLibrary } from "../src/document/typicals-builtin.ts";

type BrowserTool = ReturnType<typeof plotTools>[number] & { execute: (args?: unknown) => Promise<ToolResult> };

function modelContext() {
  const tools = new Map<string, BrowserTool>();
  return {
    tools,
    registerTool: vi.fn((tool: BrowserTool) => { tools.set(tool.name, tool); }),
    unregisterTool: vi.fn((name: string) => { tools.delete(name); }),
  };
}

function desk(pickJobFile?: () => Promise<File | null>) {
  let document = newProjectDocument({ name: "WebMCP School" });
  const context = modelContext();
  const run = vi.fn((id: string) => ({ id }));
  const runCli = vi.fn(async (argv: readonly string[]) => ({ argv }));
  const commit = vi.fn(async (_before: typeof document, after: typeof document, _label: string) => { document = after; });
  const exportJob = vi.fn(() => Promise.resolve({ file: "WebMCP School.kvjob" }));
  installWebMcp(browserToolExecutor({
    document: () => document,
    ...(pickJobFile ? { pickJobFile } : {}),
    library: async () => builtinTypicalsLibrary(),
    commands: () => [{ id: "undo" }],
    actions: async () => actionCatalog(),
    run,
    cliCommands: async () => [{ name: "job show" }],
    runCli,
    commit,
    exportJob,
    withRooms: async (doc) => doc,
    measureWalk: async () => [],
    nightly: () => false,
  }), { navigator: { modelContext: context } });
  const call = (name: string, args?: unknown) => context.tools.get(name)!.execute(args);
  const result = async (name: string, args?: unknown): Promise<unknown> => {
    const reply = await call(name, args);
    expect(reply.isError, reply.content[0]?.text).toBeUndefined();
    return JSON.parse(reply.content[0]!.text);
  };
  return { call, result, commit, run, runCli, exportJob };
}

describe("Browser WebMCP", () => {
  it("prefers navigator, registers the full catalog once and removes its tools", async () => {
    const modern = modelContext();
    const legacy = modelContext();
    const env = { navigator: { modelContext: modern }, document: { modelContext: legacy } };
    const execute = vi.fn(async (name, args) => ({ name, args }));
    const stop = installWebMcp(execute, env);
    expect(installWebMcp(execute, env)).toBe(stop);
    expect([...modern.tools.keys()]).toEqual(plotTools("browser").map(({ name }) => name));
    for (const name of ["import_visio_stencil", "import_visio_plan", "import_cad_blocks", "create_shape_block",
      "block_from_shapes", "block_from_image", "import_tabular"]) {
      expect(modern.tools.has(`plot_${name}`)).toBe(true);
    }
    expect(legacy.registerTool).not.toHaveBeenCalled();
    expect(modern.tools.get("plot_get_project")).toMatchObject({
      inputSchema: { type: "object", additionalProperties: false },
      annotations: { readOnlyHint: true, idempotentHint: true, destructiveHint: false },
    });
    expect(modern.tools.get("plot_delete_typical")?.annotations.destructiveHint).toBe(true);
    const run = modern.tools.get("plot_get_project")!;
    expect(await run.execute()).toEqual({ content: [{ type: "text", text: '{"name":"plot_get_project","args":{}}' }] });
    stop();
    stop();
    expect(modern.tools.size).toBe(0);
    expect(modern.unregisterTool).toHaveBeenCalledTimes(plotTools("browser").length);
    expect((await run.execute()).isError).toBe(true);
    expect(execute).toHaveBeenCalledTimes(1);
    installWebMcp(execute, env)();
    expect(modern.registerTool).toHaveBeenCalledTimes(2 * plotTools("browser").length);
  });

  it("honors opt-out, supports the document alias and tolerates blocked storage", () => {
    const legacy = modelContext();
    const storage = { getItem: vi.fn(() => "off" as string | null) };
    const env = { navigator: { modelContext: {} }, document: { modelContext: legacy }, localStorage: storage };
    installWebMcp(vi.fn(), env)();
    expect(storage.getItem).toHaveBeenCalledWith("plot.webmcp");
    expect(legacy.tools.size).toBe(0);
    storage.getItem.mockImplementation(() => { throw new Error("Blocked"); });
    installWebMcp(vi.fn(), env);
    expect(legacy.tools.size).toBe(22);
    storage.getItem.mockReturnValue("off");
    installWebMcp(vi.fn(), env);
    expect(legacy.tools.size).toBe(0);
    expect(() => installWebMcp(vi.fn(), {})()).not.toThrow();
  });

  it("keeps successful tools after a rejection and removes them through AbortSignal", async () => {
    const registered = new Map<string, BrowserTool>();
    let ready: Promise<unknown> | undefined;
    const context = {
      async registerTool(tool: BrowserTool, options?: { signal: AbortSignal }) {
        if (tool.name === "plot_delete_typical") throw new Error("Registration refused");
        registered.set(tool.name, tool);
        options?.signal.addEventListener("abort", () => registered.delete(tool.name));
      },
      waitForToolsUntil(promise: Promise<unknown>) { ready = promise; },
    };
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const stop = installWebMcp(() => "active", { navigator: { modelContext: context } });
    try {
      await ready;
      expect(registered.size).toBe(21);
      expect(registered.has("plot_delete_typical")).toBe(false);
      expect((await registered.get("plot_get_project")!.execute()).content[0]?.text).toBe("active");
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("plot_delete_typical"), expect.any(Error));
    } finally {
      stop();
      warn.mockRestore();
    }
    expect(registered.size).toBe(0);
  });

  it("cleans up late legacy registrations before reinstalling the same names", async () => {
    const legacy = modelContext();
    let ready: Promise<unknown> | undefined;
    let finish: () => void = () => {};
    const first = new Promise<void>((resolve) => { finish = resolve; });
    const context = {
      unregisterTool: legacy.unregisterTool,
      registerTool: async (tool: BrowserTool) => {
        await first;
        if (legacy.tools.has(tool.name)) throw new Error("Duplicate registration");
        legacy.registerTool(tool);
      },
      waitForToolsUntil(promise: Promise<unknown>) { ready = promise; },
    };
    const env = { document: { modelContext: context } };
    installWebMcp(vi.fn(), env)();
    const stop = installWebMcp(async () => "new registration", env);
    finish();
    await ready;
    expect(legacy.tools.size).toBe(22);
    expect((await legacy.tools.get("plot_get_project")!.execute()).content[0]?.text).toBe("new registration");
    stop();
    expect(legacy.tools.size).toBe(0);
  });

  it("exposes the desk catalog and validates actions before any commit", async () => {
    const { call, result, commit, run, runCli } = desk();
    expect(await result("plot_list_commands")).toEqual(expect.arrayContaining([{ id: "undo" }, { name: "job show" }, expect.objectContaining({ id: "act" })]));
    expect(await result("plot_run_command", { command: "actions" })).toEqual(expect.arrayContaining([expect.objectContaining({ type: "createSheet" })]));
    await result("plot_run_command", { command: "undo" });
    expect(run).toHaveBeenCalledWith("undo");
    await result("plot_run_command", { argv: ["job", "show", "School"] });
    expect(runCli).toHaveBeenCalledWith(["job", "show", "School"]);
    expect((await call("plot_place_typical", { typical: "A1" })).content[0]?.text).toMatch(/sheet is required/);
    expect((await call("plot_run_command", { command: "act", actions: [{ type: "missingAction" }] })).isError).toBe(true);
    const actions = [{ type: "createSheet", name: "Second Floor", section: "B" }];
    expect(await result("plot_run_command", { command: "act", actions, dryRun: true })).toMatchObject({ changed: true, dryRun: true });
    expect(commit).not.toHaveBeenCalled();
    await result("plot_run_command", { command: "act", actions, label: "New plan" });
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.lastCall?.[2]).toBe("New plan");
    expect(await result("plot_list_sheets")).toEqual(expect.arrayContaining([expect.objectContaining({ sheet: "B02", title: "Second Floor" })]));
  });

  it("creates, reads, edits, places and deletes through the document model", async () => {
    const { call, result, commit } = desk();
    expect(await result("plot_get_project")).toMatchObject({ project: "WebMCP School", devices: 0 });
    expect(await result("plot_list_symbols")).toEqual(expect.arrayContaining([expect.objectContaining({ id: "block-c" })]));
    const a1 = await result("plot_get_typical", { typical: "library:A1" }) as { wiringSpec: unknown };
    const created = await result("plot_create_typical", { kind: "door", wiring: a1.wiringSpec, notes: ["Use the west entrance"] }) as { typical: { id: string } };
    const typical = created.typical.id;
    expect(await result("plot_list_typicals")).toEqual(expect.arrayContaining([expect.objectContaining({ id: typical })]));
    await result("plot_update_typical", { typical, subtitle: "Updated", notes: [] });
    expect(await result("plot_get_typical", { typical })).toMatchObject({ heading: expect.stringContaining("Updated"), notes: [] });
    const spare = await result("plot_create_typical", { kind: "camera" }) as { typical: { id: string } };
    await result("plot_delete_typical", { typical: spare.typical.id });
    await result("plot_place_typical", { typical, sheet: "B01", block: "CR", x: 5, y: 6 });
    expect(await result("plot_list_devices", { sheet: "B01", block: "CR" })).toEqual([expect.objectContaining({ at: [5, 6] })]);
    expect((await call("plot_delete_typical", { typical })).isError).toBe(true);
    expect(commit).toHaveBeenCalledTimes(5);
  });

  it("copies a library Typical on first placement and reuses it on the next", async () => {
    const { result, commit } = desk();
    const placement = { typical: "library:A1", sheet: "B01", block: "CR", x: 5, y: 6 };
    await result("plot_place_typical", placement);
    await result("plot_place_typical", { ...placement, x: 7 });
    const after = commit.mock.lastCall![1];
    expect(after.typicals).toHaveLength(1);
    expect(after.devices).toHaveLength(2);
  });

  it("pins and unpins Typicals and accepts lint failures only when forced", async () => {
    const { call, result, commit } = desk();
    const { wiringSpec } = await result("plot_get_typical", { typical: "library:A1" }) as {
      wiringSpec: { cables: { conductors: { to: { part: string; terminal: string }[] }[] }[] };
    };
    wiringSpec.cables[0]!.conductors[0]!.to.push({ part: "missing-part", terminal: "P1" });
    const input = { kind: "door", pin: true, wiring: wiringSpec };
    expect((await call("plot_create_typical", input)).isError).toBe(true);
    const created = await result("plot_create_typical", { ...input, force: true }) as { typical: { id: string } };
    expect(commit.mock.lastCall![1].typicals[0]?.pinned).toBe(true);
    await result("plot_update_typical", { typical: created.typical.id, wiring: wiringSpec, force: true, pin: false });
    expect(commit.mock.lastCall![1].typicals[0]?.pinned).toBeFalsy();
  });

  it("imports Walkthru once and previews or applies a Survey return", async () => {
    const pickJobFile = vi.fn<() => Promise<File | null>>();
    const { result, exportJob } = desk(pickJobFile);
    const pdf = await PDFDocument.create();
    pdf.addPage([1224, 792]);
    const page = { pageId: "P1", file: "pages/plan.pdf", widthPt: 1224, heightPt: 792, title: "West plan" };
    const item = { suiteId: "walk-camera", pageId: "P1", tag: "C-1-01", position: { x: 0.4, y: 0.4 }, library: { categoryName: "Cameras", typeName: "Verkada CD43" } };
    const pack = (sourceApp: string, items: unknown[], pages: unknown[], files = {}) => Buffer.from(zipSync({
      "package.json": strToU8(JSON.stringify({ format: "kalvoe.job", version: 1, sourceApp, pages, items })),
      ...files,
    })).toString("base64");
    const packageBase64 = pack("walkthru", [item], [page], { [page.file]: await pdf.save() });
    pickJobFile.mockResolvedValueOnce(new File([Buffer.from(packageBase64, "base64")], "walk.kvjob"));
    expect(await result("plot_import_kvjob", { pickFile: true, dryRun: true })).toMatchObject({ devices: 1, dryRun: true });
    expect(await result("plot_get_project")).toMatchObject({ devices: 0 });
    expect(await result("plot_import_kvjob", { packageBase64 })).toMatchObject({ devices: 1, changed: true });
    expect(await result("plot_import_kvjob", { packageBase64 })).toMatchObject({ devices: 0, changed: false, alreadyHere: { count: 1 } });
    await result("plot_export_kvjob");
    expect(exportJob).toHaveBeenCalledTimes(1);
    const returned = pack("survey", [{ ...item, pageId: "B02", position: undefined, location: "Gym" }], [{ ...page, pageId: "B02" }]);
    pickJobFile.mockResolvedValueOnce(new File([Buffer.from(returned, "base64")], "return.kvjob"));
    expect(await result("plot_apply_field_changes")).toMatchObject({ suggestions: [expect.objectContaining({ kind: "location", n: 1 })] });
    expect(await result("plot_apply_field_changes", { packageBase64: returned, accept: "1" })).toMatchObject({ changed: true });
    expect(await result("plot_list_devices")).toEqual([expect.objectContaining({ fields: expect.objectContaining({ location: "Gym" }) })]);
  });
});

it("reports no change for a browser tabular dry-run", async () => {
  const { result, commit } = desk();
  const source = { fileName: "parts.csv", fileBase64: btoa("Part Number,Description,Qty\nCD53,Speaker,3"), destination: "bom" };
  expect(await result("plot_import_tabular", { ...source, dryRun: true })).toMatchObject({ changed: false, dryRun: true });
  expect(commit).not.toHaveBeenCalled();
  expect(await result("plot_import_tabular", source)).toMatchObject({ changed: true });
});
