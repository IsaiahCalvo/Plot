/**
 * The hosted demo has no local Plot server, so this answers the same `/api/*`
 * calls inside the browser. Projects live in this browser's storage (memory if
 * storage is blocked), the demo job is seeded on first visit, and Issue shows
 * the PDF on screen because the host does not allow downloads.
 */
import { parsePlot, type PlotDocument } from "../document/model.ts";
import { renderIssuePdf, type PrintScope } from "../document/print.ts";
import { inspectIssuePdf } from "../document/pdf-write.ts";
import seed from "./demo-job.json";
import { showIssuedPdf } from "./demo-preview.ts";

const STORE_KEY = "plot.demo.plots.v1";
const SESSION_KEY = "plot.session.v1";
const JOB = "Demo Office";
const SEED_PATH = `${JOB}/Demo Office.plt`;

type Store = Record<string, PlotDocument>;
let memory: Store | null = null;

function load(): Store {
  if (memory) return memory;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    memory = raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    memory = {};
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
    const fileName = typeof b.fileName === "string" && b.fileName.trim() ? b.fileName.trim() : fileNameFor(document.project.name);
    const path = `${jobFolder}/${fileName}`;
    persist({ ...store, [path]: document });
    return json(200, b.lean === true ? { path } : { document, path });
  }
  if (method === "POST" && url === "/api/plots/open") {
    const b = await body(init);
    const document = store[String(b.path)];
    return document ? json(200, { document, path: b.path }) : json(404, { error: "That PLT is not in this demo" });
  }
  if (method === "POST" && url === "/api/plots/issue") {
    const b = await body(init);
    const document = parsePlot(JSON.stringify(b.document));
    const scope = (b.scope as PrintScope | undefined) ?? { kind: "all" };
    const bytes = await renderIssuePdf(document, scope);
    const inspection = inspectIssuePdf(bytes);
    void showIssuedPdf(bytes, `${document.project.name}.pdf`);
    return json(200, { path: `${document.project.name}.pdf (shown on screen)`, pageCount: inspection.pageCount, mediaBoxes: inspection.mediaBoxes });
  }
  if (url.startsWith("/api/plots/patching-xlsx")) return json(404, { error: "Excel files are not written in the demo" });
  return json(404, { error: "Not found" });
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
        return json(400, { error: error instanceof Error ? error.message : "Request failed" });
      }
    }
    return real(input, init);
  };
}
