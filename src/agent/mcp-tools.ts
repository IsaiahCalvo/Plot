import { TERMINAL_ROLES } from "../document/typical-gen/types.ts";
import { TYPICAL_KINDS } from "../document/typicals.ts";

type Schema = {
  type: "object" | "array" | "string" | "boolean" | "number" | "integer";
  description?: string;
  properties?: Record<string, Schema>;
  required?: readonly string[];
  additionalProperties?: boolean | Schema;
  items?: Schema;
  minItems?: number;
  anyOf?: readonly { required: readonly string[] }[];
  minLength?: number;
  enum?: readonly string[];
};

const text = (description: string): Schema => ({ type: "string", description, minLength: 1 });
const words = (description: string): Schema => ({ type: "string", description });
const boolean = (description: string): Schema => ({ type: "boolean", description });
const number = (description: string): Schema => ({ type: "number", description });
const array = (items: Schema, minItems?: number): Schema => ({ type: "array", items, ...(minItems ? { minItems } : {}) });
const object = (properties: Record<string, Schema>, required: readonly string[] = []): Schema => ({
  type: "object", properties, required, additionalProperties: false,
});

const typical = text("Typical code such as A1, or its id. Reads also accept library:A1.");
const sheet = text("Drawing number such as B01, or its sheet id.");
const block = text("Block name or id. Use plot_list_symbols to look one up.");
const coordinate = (axis: string) => number(`${axis} in viewport inches from the top left.`);
const metadata = {
  pin: boolean("Keep the Typical on a detail sheet even when no Device uses it."),
  force: boolean("Accept wiring that fails lint."),
  title: words("Words after the Typical code."),
  subtitle: words("Heading below the title."),
  ingress: words("Ingress operation."),
  egress: words("Egress operation."),
  fireAlarm: words("Fire alarm operation."),
  notes: array(words("One note. The array replaces all notes. An empty array clears them.")),
  cableRule: words("Cable label rule."),
  defaultCable: words("Default cable code. Use an empty string to clear it."),
};
const wiringObject = (properties: Record<string, Schema>, required: readonly string[] = []): Schema => ({
  ...object(properties, required), additionalProperties: true,
});
const terminal = wiringObject({ name: text("Terminal name, unique on the part."), role: { ...text("Terminal role."), enum: TERMINAL_ROLES } }, ["name"]);
const landing = object({ part: text("Part id."), terminal: text("Terminal name on that part.") }, ["part", "terminal"]);
const conductor = wiringObject({
  color: text("Conductor color."),
  to: array(landing),
  spare: boolean("The conductor is intentionally left unconnected."),
}, ["color", "to"]);
const wiring: Schema = {
  ...wiringObject({
    context: wiringObject({
      kind: { ...text("Context kind."), enum: ["door", "ceiling", "av", "net", "sensor", "elev"] },
      ceilingIn: number("Finished ceiling height in inches, where applicable."),
    }, ["kind"]),
    code: words("Preferred Typical code."),
    title: words("Wiring title."),
    parts: array(wiringObject({
      id: text("Part id, unique within the wiring spec."),
      kind: text("Plot part type, such as cardReader, doorContact, or camera."),
      label: text("Part label."),
      productId: words("Catalog product id."),
      size: object({ w: number("Width in inches."), h: number("Height in inches."), d: number("Depth in inches.") }, ["w", "h", "d"]),
      mount: object({ heightIn: number("Mounting height in inches."), ref: { ...text("Height reference."), enum: ["floor", "frameTop", "ceiling"] } }, ["heightIn", "ref"]),
      slot: text("Elevation slot, such as wallLatch, frameHead, ceiling, or wall."),
      face: { ...text("Door face."), enum: ["entry", "exit", "both"] },
      terminals: array(terminal),
      ratings: { type: "object", description: "What the maker's sheet says it needs and gives: class, inputVolts, inputKind, inputW, outputs, ports, poeBudgetW, storageTb, taps70 and taps25 (a speaker's watt settings), sheet, pages. Leave out what the sheet does not print." },
    }, ["id", "kind", "label", "terminals"])),
    cables: array(wiringObject({
      id: text("Cable id, unique within the wiring spec."),
      code: words("Cable type code. Use an empty string for an unmarked cord."),
      conductors: array(conductor),
    }, ["id", "conductors"])),
  }, ["context", "parts", "cables"]),
  description: "Use wiringSpec from plot_get_typical, or the JSON returned by plot spec from.",
};
const blockMap: Schema = { type: "object", additionalProperties: words("Block name or id. Use plot_list_symbols to look one up."), description: "Map Walkthru Category names to Plot Blocks. An empty name leaves the Category out." };
const fieldPicks: Schema = { type: "object", additionalProperties: text("Plot Device Tag."), description: "Map a shared Device id to a Plot Tag to resolve an ambiguous field match." };
const accept = text('Use "all" or comma-separated suggestion numbers. Omit to preview.');
const dryRun = boolean("Preview the edit without saving.");

const READ = { readOnlyHint: true, idempotentHint: true, destructiveHint: false };
const ADD = { readOnlyHint: false, idempotentHint: false, destructiveHint: false };
const EDIT = { ...ADD, destructiveHint: true };

function tool(name: string, description: string, inputSchema: Schema, annotations = READ) {
  return { name: `plot_${name}`, description, inputSchema, annotations };
}

export function plotTools(mode: "browser" | "stdio") {
  const stdio = mode === "stdio";
  const target: Record<string, Schema> = stdio ? {
    file: text("Path to a local .plt. Overrides the server's default file."),
    job: text("Job folder or path under the jobs root. Use with PLOT_URL or PLOT_JOBS_ROOT."),
  } : {};
  const jobInput = (properties: Record<string, Schema> = {}, required: readonly string[] = []) =>
    object({ ...target, ...properties }, required);
  const packageInput: Record<string, Schema> = stdio
    ? { packagePath: text("Path to a .kvjob. Relative paths must stay inside the Plot jobs root. With PLOT_URL, the server must be able to read the file.") }
    : { packageBase64: text("Base64 of the .kvjob ZIP file."), pickFile: boolean("Ask the user to choose a .kvjob file. Also opens when base64 is omitted.") };
  const source: Record<string, Schema> = stdio
    ? { sourcePath: text("Source file path readable by the Plot server.") }
    : { fileName: text("Source file name with extension."), fileBase64: text("Base64 of the source file bytes.") };
  const sourceRequired = Object.keys(source);
  const category = text("Category for the new blocks.");
  const name = text("Name for the new block.");
  const dryRun = boolean("Preview without saving.");
  const importInput = (properties: Record<string, Schema>, required: readonly string[] = []) =>
    jobInput({ ...source, dryRun, ...properties }, [...sourceRequired, ...required]);
  const packageRequired = stdio ? ["packagePath"] : [];
  const cloudFile = object({ jobId: text("Cloud job ID from plot_cloud_list_jobs."), file: text("Local .plt path inside the Plot jobs root. Relative paths start in that folder.") }, ["jobId", "file"]);
  return [
    ...(stdio ? [
      tool("cloud_list_jobs", "List Plot jobs shared with this Kal Voe account.", object({})),
      tool("cloud_pull_job", "Download a shared Plot job to a new local .plt file.", cloudFile, ADD),
      tool("cloud_push_job", "Replace a shared Plot job’s cloud file with a local .plt.", cloudFile, EDIT),
    ] : []),
    tool("import_visio_stencil", "Import .vssx or .vsx masters and ports as reusable blocks.", importInput({
      masters: array(text("Exact master name or ID")), category,
    }), ADD),
    tool("import_visio_plan", "Place a .vsdx page as a vector floor plan.", importInput({
      sheet, page: { type: "integer", description: "Page number starting at 1. Defaults to 1." },
    }, stdio ? [] : ["sheet"]), EDIT),
    tool("import_cad_blocks", "Extract reusable blocks from DXF, DWG, or SVG.", importInput({
      blocks: array(text("Exact CAD block name")), category,
    }), ADD),
    tool("create_shape_block", "Make a reusable block from vector primitives on a 24 by 24 grid.", jobInput({
      name, category, dryRun, primitives: array(wiringObject({
        kind: text("path, line, rect, circle, arc, polyline, polygon, or text"),
      }, ["kind"]), 1),
      ports: array(object({ id: text("Port ID"), label: text("Port label"), x: number("Grid X"), y: number("Grid Y") }, ["id", "x", "y"])),
    }, ["name", "category", "primitives"]), ADD),
    tool("block_from_shapes", "Copy drawn shapes on a sheet into a reusable block.", jobInput({
      sheet, name, category, dryRun, shapeIds: array(text("Shape ID"), 1),
    }, ["sheet", "shapeIds", "name", "category"]), ADD),
    tool("block_from_image", "Normalize an image and save it as a reusable block.", importInput({ name, category }, ["name", "category"]), ADD),
    tool("import_tabular", "Import Excel, CSV, or TSV rows into devices, a table, or the bill of materials.", importInput({
      destination: { type: "string", enum: ["devices", "table", "bom"] },
      section: text("Target section letter. Defaults to G."), title: text("Title for the import."),
    }, ["destination"]), ADD),
    tool("list_commands", "List available Plot commands and how to call them.", object({})),
    tool("run_command", "Run a Plot command. Discover names and arguments with plot_list_commands.", stdio
      ? jobInput({ argv: array(words("One CLI argument. Omit the leading plot word."), 1) }, ["argv"])
      : { ...object({
        argv: array(words("One CLI argument, including the job argument when required. Available on the local Plot server. Omit the leading plot word."), 1),
        command: text("A registered desk command id, actions to list model actions, or act to apply them."),
        actions: array({ ...object({ type: text("Plot action type.") }, ["type"]), additionalProperties: true }, 1),
        label: words("History label for act."),
        dryRun,
      }), anyOf: [{ required: ["command"] }, { required: ["argv"] }] }, EDIT),
    tool("list_typicals", "List the Typicals in the project.", jobInput()),
    tool("get_typical", "Read a Typical's parts, operation, notes and wiring.", jobInput({ typical }, ["typical"])),
    tool("create_typical", "Add a blank Typical, a library copy, or a Typical drawn from a wiring spec.", { ...jobInput({
      kind: { ...text("Typical kind. Supply it for a blank Typical or wiring spec."), enum: TYPICAL_KINDS },
      family: text("Typical family letter."),
      fromLibrary: text("Library Typical code or id. Supplies the kind and wiring."),
      wiring, ...metadata,
    }), anyOf: [{ required: ["kind"] }, { required: ["fromLibrary"] }] }, ADD),
    tool("update_typical", "Change a job Typical's fields or replace its wiring.", jobInput({
      typical, ...metadata, wiring,
    }, ["typical"]), EDIT),
    tool("delete_typical", "Delete an unused Typical.", jobInput({ typical }, ["typical"]), EDIT),
    tool("place_typical", "Place a Device on a Section B plan sheet, such as B01, and assign this Typical. Use library:A1 to bring in a library Typical. Plot generates Section L or O detail sheets when a Device uses the Typical or it is pinned.", jobInput({
      typical, sheet, block, x: coordinate("X"), y: coordinate("Y"),
    }, ["typical", "sheet", "block", "x", "y"]), ADD),
    tool("get_project", "Read the project summary.", jobInput()),
    tool("list_sheets", "List Sheets and their drawing numbers.", jobInput()),
    tool("list_devices", "List Devices, optionally filtered by Sheet or Block.", jobInput({ sheet, block })),
    tool("list_symbols", "List Blocks from the project's stencil.", jobInput()),
    tool("export_kvjob", stdio ? "Write a .kvjob for Survey." : "Download the open project as a .kvjob for Survey.", jobInput(
      stdio ? { out: text("Output path. Defaults to a .kvjob beside the PLT.") } : {},
    ), stdio ? EDIT : ADD),
    tool("import_kvjob", "Import a Walkthru .kvjob as plan Sheets and Devices.", jobInput({
      ...packageInput, blocks: blockMap, dryRun,
    }, packageRequired), { ...ADD, idempotentHint: true }),
    tool("apply_field_changes", "Preview or accept changes from a returned Survey or Walkthru .kvjob.", jobInput({
      ...packageInput, accept, picks: fieldPicks, dryRun,
    }, packageRequired), EDIT),
  ];
}

export type ToolMode = Parameters<typeof plotTools>[0];
export type ToolResult = { content: { type: "text"; text: string }[]; isError?: true };

export function toolResult(value: unknown, isError = false): ToolResult {
  return { content: [{ type: "text", text: typeof value === "string" ? value : JSON.stringify(value ?? null) }], ...(isError ? { isError: true } : {}) };
}

export function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function requireNoStdin(argv: readonly string[]): void {
  if (argv.some((word) => word === "-" || (word.startsWith("--") && word.endsWith("=-")))) {
    throw new Error("Use inline JSON or a file path instead of stdin.");
  }
}

function validate(schema: Schema, value: unknown, at: string): void {
  const valid = schema.type === "object" ? record(value) : schema.type === "array" ? Array.isArray(value)
    : schema.type === "number" ? typeof value === "number" && Number.isFinite(value)
    : schema.type === "integer" ? Number.isInteger(value) : typeof value === schema.type;
  if (!valid) throw new Error(`${at} must be a JSON ${schema.type}.`);
  if (typeof value === "string" && (value.length < (schema.minLength ?? 0) || (schema.enum && !schema.enum.includes(value)))) {
    throw new Error(`${at} must be ${schema.enum?.join(", ") ?? "nonempty"}.`);
  }
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) throw new Error(`${at} needs at least ${schema.minItems} item(s).`);
    const items = schema.items;
    if (items) value.forEach((item, index) => validate(items, item, `${at}[${index}]`));
  }
  if (schema.type === "object" && record(value)) {
    if (schema.anyOf && !schema.anyOf.some(({ required }) => required.every((key) => Object.hasOwn(value, key)))) {
      throw new Error(`${at} needs ${schema.anyOf.map(({ required }) => required.join(", ")).join(" or ")}.`);
    }
    for (const key of schema.required ?? []) {
      if (!Object.hasOwn(value, key)) throw new Error(`${at}.${key} is required.`);
    }
    for (const [key, child] of Object.entries(value)) {
      const property = schema.properties && Object.hasOwn(schema.properties, key) ? schema.properties[key] : schema.additionalProperties;
      if (property === false) throw new Error(`${at}.${key} is not an argument.`);
      if (property && property !== true) validate(property, child, `${at}.${key}`);
    }
  }
}

export async function callPlotTool(
  tools: ReturnType<typeof plotTools>, name: string, value: unknown,
  execute: (name: string, args: Record<string, unknown>) => unknown | Promise<unknown>,
): Promise<ToolResult> {
  try {
    const definition = tools.find((item) => item.name === name);
    if (!definition) throw new Error(`Plot has no tool "${name}".`);
    const args = value === undefined ? {} : value;
    validate(definition.inputSchema, args, "arguments");
    if (!record(args)) throw new Error("Tool arguments must be an object.");
    if (name === "plot_create_typical") {
      if (!args.kind && !args.fromLibrary) throw new Error("Give kind or fromLibrary.");
      if (args.fromLibrary && args.wiring) throw new Error("Choose fromLibrary or wiring.");
    }
    if (args.argv && args.command) throw new Error("Choose argv or command.");
    if (args.file && args.job) throw new Error("Choose file or job.");
    return toolResult(await execute(name, args));
  } catch (error) {
    return toolResult(error instanceof Error ? error.message : String(error), true);
  }
}
