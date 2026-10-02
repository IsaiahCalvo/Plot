/**
 * The hosted demo has no local Plot server, so this answers the same `/api/*`
 * calls inside the browser. Projects live in this browser's storage (memory if
 * storage is blocked), the demo job is seeded on first visit, and Issue shows
 * the PDF on screen because the host does not allow downloads.
 */
import { parsePlot, type PlotDocument } from "../document/model.ts";
import { renderIssuePdf, type PrintScope } from "../document/print.ts";
import { inspectIssuePdf } from "../document/pdf-write.ts";
import { parsePrintPaper } from "../document/print-paper.ts";
import seed from "./demo-job.json";
import { showIssuedPdf } from "./demo-preview.ts";
import { emptyTypicalsLibrary, parseTypicalsLibrary, savePartToLibrary, saveTypicalToLibrary, type TypicalsLibrary } from "../document/typicals-library.ts";
import { parseTypical } from "../document/typicals-parse.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { parseCableTypes } from "../document/cable-types.ts";

const LIBRARY_KEY = "plot.demo.typicals-library.v1";

/** The demo's Typicals library lives in this browser, as its jobs do. */
function readLibrary(): TypicalsLibrary {
  try {
    const raw = localStorage.getItem(LIBRARY_KEY);
    return raw ? parseTypicalsLibrary(raw) : emptyTypicalsLibrary();
  } catch {
    return emptyTypicalsLibrary();
  }
}

const STORE_KEY = "plot.demo.plots.v2";
/** Each job's revision, so two demo tabs refuse each other's stale saves as the server does. */
const REVS_KEY = "plot.demo.revisions.v2";
/** The last few saves of each job, as the server's `.plot-backups` folder. */
const BACKUPS_KEY = "plot.demo.backups.v2";
const BACKUPS_KEPT = 3;
const SESSION_KEY = "plot.session.v1";
const JOB = "Demo Office";
const SEED_PATH = `${JOB}/Demo Office.plt`;

type Store = Record<string, PlotDocument>;
type Revs = Record<string, string>;
type Backups = Record<string, { file: string; savedAt: string; document: PlotDocument }[]>;
let memory: Store | null = null;
let seenRevs = "";
let memoryRevs: Revs = {};

function readRevs(): Revs {
  try {
    const raw = localStorage.getItem(REVS_KEY) ?? "{}";
    if (raw !== seenRevs) {
      // Another tab saved: read its store again before answering.
      seenRevs = raw;
      memory = null;
      memoryRevs = JSON.parse(raw) as Revs;
    }
  } catch {
    // Storage blocked: this tab's memory is the only copy.
  }
  return memoryRevs;
}

function writeRevs(revs: Revs): void {
  memoryRevs = revs;
  seenRevs = JSON.stringify(revs);
  try {
    localStorage.setItem(REVS_KEY, seenRevs);
  } catch {
    // Kept in memory.
  }
}

function nextRev(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function readBackups(): Backups {
  try {
    return JSON.parse(localStorage.getItem(BACKUPS_KEY) ?? "{}") as Backups;
  } catch {
    return {};
  }
}

function keepBackup(path: string, document: PlotDocument): void {
  const all = readBackups();
  const now = new Date().toISOString();
  all[path] = [{ file: `${now.replace(/:/g, "-").replace(".", "-")}.plt`, savedAt: now, document }, ...(all[path] ?? [])].slice(0, BACKUPS_KEPT);
  try {
    localStorage.setItem(BACKUPS_KEY, JSON.stringify(all));
  } catch {
    // A full browser store keeps the job, not its backups.
    try {
      localStorage.removeItem(BACKUPS_KEY);
    } catch {
      // Nothing more to do.
    }
  }
}

function load(): Store {
  readRevs();
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    memory = raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    memory = {};
  }
  // A job saved by an older demo is brought up to date the way the server
  // brings up an old .plt, so a new field (Typicals, Cable Types) is never missing.
  for (const [path, document] of Object.entries(memory)) {
    try {
      memory[path] = parsePlot(JSON.stringify(document));
    } catch {
      delete memory[path];
    }
  }
  if (!memory[SEED_PATH]) memory[SEED_PATH] = parsePlot(JSON.stringify(seed));
  return memory;
}

function persist(store: Store): void {
  memory = store;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    // Storage full or blocked: keep working from memory for this visit.
  }
}

/** Start at the demo job, unless this tab already had a Project open. */
function seedSession(): void {
  try {
    if (!sessionStorage.getItem(SESSION_KEY)) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify({ jobFolder: JOB, openPath: SEED_PATH, selectedSheetId: "B1" }));
    }
  } catch {
    // A blocked sessionStorage just means the landing page shows first.
  }
}

function fileNameFor(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "Untitled";
  return `${safe}.plt`;
}

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function folders(store: Store): string[] {
  return [...new Set([JOB, ...Object.keys(store).map((p) => p.split("/")[0]!)])].sort();
}

async function body(init?: RequestInit): Promise<Record<string, unknown>> {
  const raw = init?.body instanceof Blob ? await init.body.text() : init?.body;
  return raw ? (JSON.parse(String(raw)) as Record<string, unknown>) : {};
}

async function handle(url: string, init?: RequestInit): Promise<Response> {
  const method = (init?.method ?? "GET").toUpperCase();
  const store = load();
  if (method === "GET" && url === "/api/jobs-root") return json(200, { jobsRoot: "Demo (saved in this browser)" });
  if (method === "GET" && url === "/api/jobs") return json(200, { jobFolders: folders(store) });
  if (method === "GET" && url === "/api/typicals-library") return json(200, { library: readLibrary() });
  if (method === "POST" && (url === "/api/typicals-library/save" || url === "/api/typicals-library/save-part")) {
    const b = await body(init);
    const part = url.endsWith("save-part") ? parseWiring({ context: {}, parts: [b.part] })?.parts[0] : undefined;
    if (url.endsWith("save-part") && (!part || typeof b.name !== "string" || !b.name.trim())) return json(400, { error: "Plot needs a part and a name" });
    const library = part ? savePartToLibrary(readLibrary(), String(b.name), part) : saveTypicalToLibrary(readLibrary(), parseTypical(b.typical), parseCableTypes(b.cableTypes ?? []));
    try {
      localStorage.setItem(LIBRARY_KEY, JSON.stringify(library));
    } catch {
      return json(400, { error: "This browser keeps no storage, so Plot can't save the library" });
    }
    return json(200, { library });
  }
  if (method === "GET" && url === "/api/plots") {
    const plots = Object.keys(store).sort().map((p) => ({ name: p.split("/")[1], path: p, jobFolder: p.split("/")[0] }));
    return json(200, { plots });
  }
  const jobPlots = /^\/api\/jobs\/([^/]+)\/plots$/.exec(url);
  if (method === "GET" && jobPlots) {
    const folder = decodeURIComponent(jobPlots[1] ?? "");
    const plots = Object.keys(store).filter((p) => p.startsWith(`${folder}/`)).map((p) => ({ name: p.split("/")[1], path: p }));
    return json(200, { plots });
  }
  if (method === "POST" && url === "/api/plots/save") {
    const b = await body(init);
    const document = parsePlot(JSON.stringify(b.document));
    const jobFolder = String(b.jobFolder ?? JOB).trim() || JOB;
    const named = typeof b.fileName === "string" && b.fileName.trim() !== "";
    const fileName = named ? String(b.fileName).trim() : fileNameFor(document.project.name);
    const path = `${jobFolder}/${fileName}`;
    const revs = readRevs();
    if ((!named || b.create === true) && store[path]) return json(409, { error: `A PLT named ${fileName} already exists in this job folder`, code: "exists" });
    if (named && b.create !== true && typeof b.baseRevision === "string") {
      if (!store[path]) return json(409, { error: `${fileName} is no longer in the job folder. Someone moved, renamed or deleted it outside Plot.`, code: "missing" });
      if ((revs[path] ?? "seed") !== b.baseRevision) return json(409, { error: `${fileName} changed in another window since this one last saved.`, code: "stale" });
    }
    if (store[path]) keepBackup(path, store[path]!);
    const revision = nextRev();
    persist({ ...store, [path]: document });
    writeRevs({ ...readRevs(), [path]: revision });
    return json(200, b.lean === true ? { path, revision } : { document, path, revision });
  }
  if (method === "POST" && url === "/api/plots/open") {
    const b = await body(init);
    const document = store[String(b.path)];
    const revision = readRevs()[String(b.path)] ?? "seed";
    return document ? json(200, { document, path: b.path, revision }) : json(404, { error: "That PLT is not in this demo" });
  }
  if (method === "POST" && url === "/api/plots/rename") {
    const b = await body(init);
    const from = String(b.path);
    const document = parsePlot(JSON.stringify(b.document));
    const to = `${from.split("/")[0]}/${fileNameFor(String(b.name))}`;
    const revs = readRevs();
    if (!store[from]) return json(409, { error: `${from.split("/")[1]} is no longer in this demo.`, code: "missing" });
    if (typeof b.baseRevision === "string" && (revs[from] ?? "seed") !== b.baseRevision) return json(409, { error: "This job changed in another window since this one last saved.", code: "stale" });
    if (to !== from && store[to]) return json(409, { error: `A PLT named ${to.split("/")[1]} already exists in this job folder. Pick another name.`, code: "exists" });
    const next = { ...store, [to]: document };
    if (to !== from) delete next[from];
    const revision = nextRev();
    const { [from]: _gone, ...rest } = revs;
    persist(next);
    writeRevs({ ...rest, [to]: revision });
    return json(200, { document, path: to, revision });
  }
  if (method === "POST" && url === "/api/plots/backups") {
    const b = await body(init);
    return json(200, { backups: (readBackups()[String(b.path)] ?? []).map(({ file, savedAt }) => ({ file, savedAt })) });
  }
  if (method === "POST" && url === "/api/plots/restore-backup") {
    const b = await body(init);
    const found = (readBackups()[String(b.path)] ?? []).find((item) => item.file === b.backup);
    if (!found) return json(404, { error: "That is not one of this job's backups" });
    const revision = nextRev();
    persist({ ...store, [String(b.path)]: found.document });
    writeRevs({ ...readRevs(), [String(b.path)]: revision });
    return json(200, { document: found.document, path: b.path, revision });
  }
  if (method === "POST" && url === "/api/plots/issue") {
    const b = await body(init);
    const document = parsePlot(JSON.stringify(b.document));
    const scope = (b.scope as PrintScope | undefined) ?? { kind: "all" };
    const bytes = await renderIssuePdf(document, scope, parsePrintPaper(b.paper));
    const inspection = inspectIssuePdf(bytes);
    void showIssuedPdf(bytes, `${document.project.name}.pdf`);
    return json(200, { path: `${document.project.name}.pdf (shown on screen)`, pageCount: inspection.pageCount, mediaBoxes: inspection.mediaBoxes });
  }
  if (url.startsWith("/api/plots/patching-xlsx")) return json(404, { error: "The demo writes no Excel files" });
  return json(404, { error: "Plot can't find that" });
}

export function installDemoApi(): void {
  seedSession();
  const real = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname + input.search : input.url;
    const path = url.replace(/^https?:\/\/[^/]+/, "");
    if (path.startsWith("/api/")) {
      try {
        return await handle(path, init);
      } catch (error) {
        return json(400, { error: error instanceof Error ? error.message : "Plot's server hit a problem" });
      }
    }
    return real(input, init);
  };
}
