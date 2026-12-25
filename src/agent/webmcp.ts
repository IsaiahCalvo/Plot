import { callPlotTool, plotTools, type ToolResult } from "./mcp-tools.ts";

type BrowserTool = ReturnType<typeof plotTools>[number] & { execute: (input: unknown) => Promise<ToolResult> };
type ModelContext = {
  registerTool: (tool: BrowserTool, options?: { signal: AbortSignal }) => void | Promise<unknown>;
  unregisterTool?: (name: string) => void;
  waitForToolsUntil?: (ready: Promise<unknown>) => void;
};
type Environment = { navigator?: object; document?: object; localStorage?: Pick<Storage, "getItem"> };
type Execute = Parameters<typeof callPlotTool>[3];
type Installation = { dispose: () => void };
const installations = new WeakMap<ModelContext, Installation>();
const retiring = new WeakMap<ModelContext, Promise<void>>();
const tools = plotTools("browser");
const noop = () => {};

function modelContext(owner: object | undefined): ModelContext | undefined {
  if (!owner || !("modelContext" in owner)) return;
  const context = owner.modelContext;
  if (context && typeof context === "object" && "registerTool" in context && typeof context.registerTool === "function") {
    return context as ModelContext;
  }
}

function unregister(context: ModelContext, name: string): void {
  try {
    context.unregisterTool?.(name);
  } catch {
    // Newer implementations may have already removed it when the signal aborted.
  }
}

/** Older Chrome builds use explicit removal. Current drafts take an AbortSignal. */
export function installWebMcp(execute: Execute, environment: Environment = globalThis): () => void {
  let disabled = false;
  try {
    disabled = environment.localStorage?.getItem("plot.webmcp") === "off";
  } catch {
    // Storage can be disabled even in a browser that supports WebMCP.
  }
  const context = modelContext(environment.navigator) ?? modelContext(environment.document);
  if (!context) return noop;
  const existing = installations.get(context);
  if (disabled) {
    existing?.dispose();
    return noop;
  }
  if (existing) return existing.dispose;

  const controller = new AbortController();
  const registered = new Set<string>();
  let pending = 0;
  let ready: Promise<void>;
  const dispose = () => {
    if (controller.signal.aborted) return;
    controller.abort();
    installations.delete(context);
    if (pending) {
      retiring.set(context, ready);
      void ready.then(() => {
        if (retiring.get(context) === ready) retiring.delete(context);
      });
    }
    for (const name of registered) unregister(context, name);
    registered.clear();
  };
  const register = async (definition: BrowserTool): Promise<void> => {
    const result = context.registerTool(definition, { signal: controller.signal });
    if (result) {
      pending += 1;
      try {
        await result;
      } finally {
        pending -= 1;
      }
    }
    if (controller.signal.aborted) {
      unregister(context, definition.name);
      return;
    }
    registered.add(definition.name);
  };
  const registerTools = () => Promise.allSettled(tools.map((definition) => register({
    ...definition,
    execute: async (input) => {
      if (controller.signal.aborted) return { isError: true, content: [{ type: "text", text: "Plot tools are disabled." }] };
      return callPlotTool(tools, definition.name, input, execute);
    },
  }))).then((results) => {
    results.forEach((result, index) => {
      if (result.status === "rejected" && !controller.signal.aborted) {
        console.warn(`Plot could not register ${tools[index]?.name}.`, result.reason);
      }
    });
  });
  installations.set(context, { dispose });
  const wait = retiring.get(context);
  ready = wait ? wait.then(() => controller.signal.aborted ? undefined : registerTools()) : registerTools();
  context.waitForToolsUntil?.(ready);
  return dispose;
}
