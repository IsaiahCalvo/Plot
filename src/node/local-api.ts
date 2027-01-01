import { mkdirSync, readdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { LABOR_RATES_FILE } from "../document/labor/rates.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import type { Plugin } from "vite";
import { existsSync, readFileSync } from "node:fs";
import {
  listPlotsInJobFolder,
  parsePlotValue,
  patchingXlsxPathFor,
  plotFileName,
  preparePlotForSave,
  resolveJobsRoot,
  resolveUnderRoot,
  issuePlot,
  inspectIssuePdf,
  assertSafeRelativeName,
  type PrintScope,
} from "../document/index.ts";
import {
  inspectPlot,
  listBackups,
  PlotDamaged,
  PlotSaveRefused,
  readPlot,
  renamePlot,
  patchingExcelHoldsEdits,
  acknowledgePatchingExcel,
  patchingExcelCopies,
  patchingExcelIds,
  revisionOf,
  restoreBackup,
  writePlot,
} from "../document/plot-store.ts";
import {
  emptyTypicalsLibrary,
  parseTypicalsLibrary,
  savePartToLibrary,
  saveTypicalToLibrary,
  TYPICALS_LIBRARY_FILE,
  type TypicalsLibrary,
} from "../document/typicals-library.ts";
import { parseTypical } from "../document/typicals-parse.ts";
import { parseToolSettings, TOOL_SETTINGS_FILE, type ToolSettings } from "../document/tool-settings.ts";
import { parseWiring } from "../document/typical-wiring-parse.ts";
import { parseCableTypes } from "../document/cable-types.ts";
import { readVendorArt, vendorArtDir } from "./vendor-art.ts";
import { handleMapApi } from "./map-api.ts";
import { notesLibraryRoute } from "../document/notes-library-api.ts";
import { jobTemplatesRoute } from "../document/job-template-api.ts";
import { JOB_TEMPLATES_FOLDER } from "../document/job-template.ts";
import { jobTemplatesStore } from "./job-templates-store.ts";
import { emptyNotesLibrary, NOTES_LIBRARY_FILE, parseNotesLibrary, type NotesLibrary } from "../document/notes-library.ts";
import { COMMANDS, commandsFor, runCommand } from "../agent/commands.ts";
import { lastStepFor } from "../agent/journal.ts";
import { readRevision } from "../document/plot-store.ts";
import { parseSuiteLink } from "../document/suite-link.ts";
import { settlePatchingRooms } from "../agent/patching-rooms.ts";

/** The open job's revision, read again only when the file's time or size moves (the desk asks every few seconds). */
const revisionCache = new Map<string, { key: string; revision: string | null }>();
function cheapRevision(filePath: string): string | null {
  let key: string;
  try {
    const stat = statSync(filePath);
    key = `${stat.mtimeMs}:${stat.size}`;
  } catch {
    return null;
  }
  const hit = revisionCache.get(filePath);
  if (hit?.key === key) return hit.revision;
  const revision = readRevision(filePath)?.revision ?? null;
  revisionCache.set(filePath, { key, revision });
  return revision;
}

/**
 * The EDC Typicals library file sits in the jobs root beside the job folders
 * (a file, so it is never listed as a job). Missing means nothing saved yet.
 */
function readTypicalsLibrary(root: string): TypicalsLibrary {
  const file = path.join(root, TYPICALS_LIBRARY_FILE);
  return existsSync(file) ? parseTypicalsLibrary(readFileSync(file, "utf8")) : emptyTypicalsLibrary();
}

function writeTypicalsLibrary(root: string, library: TypicalsLibrary): void {
  const file = path.join(root, TYPICALS_LIBRARY_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(library, null, 2)}\n`);
  renameSync(temp, file);
}

/** The EDC notes library: a file in the jobs root beside the Typicals library (notes-library.ts). */
function readNotesLibrary(root: string): NotesLibrary {
  const file = path.join(root, NOTES_LIBRARY_FILE);
  try {
    return existsSync(file) ? parseNotesLibrary(readFileSync(file, "utf8")) : emptyNotesLibrary();
  } catch {
    return emptyNotesLibrary();
  }
}

function writeNotesLibrary(root: string, library: NotesLibrary): void {
  const file = path.join(root, NOTES_LIBRARY_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(library, null, 2)}\n`);
  renameSync(temp, file);
}

/** His paint per tool and Tool sets: a file beside the job folders, like the Typicals library. */
function readToolSettings(root: string): ToolSettings {
  const file = path.join(root, TOOL_SETTINGS_FILE);
  try {
    return parseToolSettings(existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null);
  } catch {
    return parseToolSettings(null);
  }
}

function writeToolSettings(root: string, settings: ToolSettings): void {
  const file = path.join(root, TOOL_SETTINGS_FILE);
  const temp = `${file}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(settings, null, 2)}\n`);
  renameSync(temp, file);
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(body));
}

function readBytes(req: IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function readJson(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      chunks.push(chunk);
    });
    req.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8");
      if (text.trim().length === 0) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(text));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jobsRoot(): string {
  const root = resolveJobsRoot();
  mkdirSync(root, { recursive: true });
  return root;
}

function listJobFolders(root: string): string[] {
  return readdirSync(root)
    .filter((name) => {
      // Job templates sit in their own folder; it is not a job.
      if (name === JOB_TEMPLATES_FOLDER) return false;
      try {
        return statSync(path.join(root, name)).isDirectory();
      } catch {
        return false;
      }
    })
    .sort();
}

export function plotLocalApi(): Plugin {
  return {
    name: "plot-local-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url ?? "";
        if (!url.startsWith("/api/")) {
          next();
          return;
        }

        try {
          const root = jobsRoot();

          if (url.startsWith("/api/map/") && (await handleMapApi({ req, res, url, root, send: sendJson, body: () => readJson(req) }))) {
            return;
          }

          if (req.method === "GET" && url === "/api/jobs-root") {
            sendJson(res, 200, { jobsRoot: root });
            return;
          }

          // The agent command layer (docs/agents/plot-for-agents.md): the same commands as the `plot` CLI.
          if (req.method === "GET" && (url === "/api/agent/commands" || url === "/api/agent/commands?all=1")) {
            const all = url.endsWith("?all=1");
            const standard = new Set(COMMANDS);
            const commands = (all ? commandsFor(true) : COMMANDS).map((command) => ({
              name: command.name, usage: command.usage, summary: command.summary,
              ...(all ? { nightly: !standard.has(command) } : {}),
            }));
            sendJson(res, 200, { commands });
            return;
          }

          // The desk asks this every few seconds, to follow edits made from the command line.
          const outside = /^\/api\/agent\/revision\?path=(.+)$/.exec(url);
          if (req.method === "GET" && outside) {
            const filePath = resolveUnderRoot(root, decodeURIComponent(outside[1] ?? ""));
            const revision = cheapRevision(filePath);
            const last = revision ? lastStepFor(filePath, revision) : null;
            sendJson(res, 200, { revision, label: last?.label ?? null });
            return;
          }

          if (req.method === "POST" && url === "/api/agent/run") {
            const body = await readJson(req);
            if (!isRecord(body) || !Array.isArray(body.argv) || !body.argv.every((word) => typeof word === "string")) {
              sendJson(res, 400, { ok: false, error: "Send the command's words as argv, a list of strings" });
              return;
            }
            const reply = await runCommand(root, body.argv as string[]);
            sendJson(res, reply.ok ? 200 : 422, reply);
            return;
          }

          if (req.method === "GET" && url === "/api/vendor-art") {
            // Makers' stencil art from the repo's vendor-art/ folder (or PLOT_VENDOR_ART); empty when there is none.
            sendJson(res, 200, { dir: vendorArtDir(), ...readVendorArt() });
            return;
          }

          // Plot Nightly's company labor rates (labor/job.ts): a file beside the job folders, read and saved whole.
          if (req.method === "GET" && url === "/api/labor-rates") {
            const file = path.join(root, LABOR_RATES_FILE);
            let rates: unknown = {};
            try {
              rates = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
            } catch {
              sendJson(res, 400, { error: `${LABOR_RATES_FILE} is not JSON Plot can read` });
              return;
            }
            sendJson(res, 200, { rates });
            return;
          }

          if (req.method === "POST" && url === "/api/labor-rates") {
            const body = await readJson(req);
            const rates = isRecord(body) && isRecord(body.rates) ? body.rates : {};
            const file = path.join(root, LABOR_RATES_FILE);
            const temp = `${file}.${process.pid}.tmp`;
            writeFileSync(temp, `${JSON.stringify(rates, null, 2)}\n`);
            renameSync(temp, file);
            sendJson(res, 200, { rates });
            return;
          }

          if (req.method === "GET" && url === "/api/tool-settings") {
            sendJson(res, 200, { settings: readToolSettings(root) });
            return;
          }

          if (req.method === "POST" && url === "/api/tool-settings") {
            const body = await readJson(req);
            const settings = parseToolSettings(isRecord(body) ? body.settings : null);
            writeToolSettings(root, settings);
            sendJson(res, 200, { settings });
            return;
          }

          const templates = await jobTemplatesRoute(req.method ?? "GET", url, () => readJson(req), jobTemplatesStore(root));
          if (templates) {
            sendJson(res, templates.status, templates.body);
            return;
          }

          const notes = await notesLibraryRoute(req.method ?? "GET", url, () => readJson(req), { read: () => readNotesLibrary(root), write: (library) => writeNotesLibrary(root, library) });
          if (notes) {
            sendJson(res, notes.status, notes.body);
            return;
          }

          if (req.method === "GET" && url === "/api/typicals-library") {
            sendJson(res, 200, { library: readTypicalsLibrary(root) });
            return;
          }

          if (req.method === "POST" && url === "/api/typicals-library/save") {
            const body = await readJson(req);
            if (!isRecord(body) || !isRecord(body.typical)) {
              sendJson(res, 400, { error: "typical is required" });
              return;
            }
            const library = saveTypicalToLibrary(readTypicalsLibrary(root), parseTypical(body.typical), parseCableTypes(body.cableTypes ?? []));
            writeTypicalsLibrary(root, library);
            sendJson(res, 200, { library });
            return;
          }

          if (req.method === "POST" && url === "/api/typicals-library/save-part") {
            const body = await readJson(req);
            const part = isRecord(body) ? parseWiring({ context: {}, parts: [body.part] })?.parts[0] : undefined;
            if (!isRecord(body) || typeof body.name !== "string" || !body.name.trim() || !part) {
              sendJson(res, 400, { error: "Plot needs a part and a name" });
              return;
            }
            const library = savePartToLibrary(readTypicalsLibrary(root), body.name, part);
            writeTypicalsLibrary(root, library);
            sendJson(res, 200, { library });
            return;
          }

          if (req.method === "GET" && url === "/api/jobs") {
            sendJson(res, 200, { jobFolders: listJobFolders(root) });
            return;
          }

          if (req.method === "GET" && url === "/api/plots") {
            const plots = listJobFolders(root).flatMap((jobFolder) => {
              try {
                const folder = resolveUnderRoot(root, assertSafeRelativeName(jobFolder, "Job folder"));
                // A damaged file is listed with its reason, not hidden and not
                // left to fail after he picks it (critique 6, leftover a).
                return listPlotsInJobFolder({ folder }).map((filePath) => ({
                  name: path.basename(filePath),
                  path: path.relative(root, filePath),
                  jobFolder,
                  ...inspectPlot(filePath),
                }));
              } catch {
                return [];
              }
            });
            sendJson(res, 200, { plots });
            return;
          }

          const jobPlots = /^\/api\/jobs\/([^/]+)\/plots$/.exec(url);
          if (req.method === "GET" && jobPlots) {
            const jobFolder = decodeURIComponent(jobPlots[1] ?? "");
            const folder = resolveUnderRoot(root, assertSafeRelativeName(jobFolder, "Job folder"));
            mkdirSync(folder, { recursive: true });
            sendJson(res, 200, {
              plots: listPlotsInJobFolder({ folder }).map((filePath) => ({
                name: path.basename(filePath),
                path: path.relative(root, filePath),
              })),
            });
            return;
          }

          if (req.method === "POST" && url === "/api/plots/save") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.jobFolder !== "string" || !("document" in body)) {
              sendJson(res, 400, { error: "Plot needs a job folder and a document" });
              return;
            }
            const document = preparePlotForSave(parsePlotValue(body.document));
            const jobFolder = assertSafeRelativeName(body.jobFolder, "Job folder");
            const named = typeof body.fileName === "string" && body.fileName.trim().length > 0;
            const fileName = named ? assertSafeRelativeName(String(body.fileName), "File name") : plotFileName(document.project.name);
            const filePath = resolveUnderRoot(root, path.join(jobFolder, fileName));
            // No file name, or `create`, is a new job file: never written over one.
            const saved = writePlot({
              document,
              path: filePath,
              create: !named || body.create === true,
              baseRevision: typeof body.baseRevision === "string" ? body.baseRevision : null,
            });
            // A lean save (the desk's autosave) keeps the document it sent.
            const reply = { path: path.relative(root, filePath), revision: saved.revision, modifiedAt: saved.modifiedAt, ...(saved.patchingExcelKept ? { patchingExcelKept: true } : {}) };
            sendJson(res, 200, body.lean === true ? reply : { ...reply, document });
            // After the reply, so a save never waits on a PDF: the job's Excel gets the rooms its plans show.
            void settlePatchingRooms();
            return;
          }

          if (req.method === "POST" && url === "/api/plots/rename") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string" || typeof body.name !== "string" || !("document" in body)) {
              sendJson(res, 400, { error: "Plot needs a path, a name and a document" });
              return;
            }
            const from = resolveUnderRoot(root, body.path);
            const document = preparePlotForSave(parsePlotValue(body.document));
            const to = resolveUnderRoot(root, path.join(path.dirname(path.relative(root, from)), plotFileName(body.name)));
            const saved = renamePlot({
              document,
              from,
              to,
              baseRevision: typeof body.baseRevision === "string" ? body.baseRevision : null,
            });
            sendJson(res, 200, { document, path: path.relative(root, to), revision: saved.revision, modifiedAt: saved.modifiedAt, ...(saved.patchingExcelKept ? { patchingExcelKept: true } : {}) });
            return;
          }

          if (req.method === "POST" && url === "/api/plots/backups") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string") {
              sendJson(res, 400, { error: "path is required" });
              return;
            }
            sendJson(res, 200, { backups: listBackups(resolveUnderRoot(root, body.path)) });
            return;
          }

          if (req.method === "POST" && url === "/api/plots/restore-backup") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string" || typeof body.backup !== "string") {
              sendJson(res, 400, { error: "Plot needs a path and a backup" });
              return;
            }
            const filePath = resolveUnderRoot(root, body.path);
            const restored = restoreBackup({ path: filePath, backup: body.backup });
            sendJson(res, 200, { ...restored, path: path.relative(root, filePath) });
            return;
          }

          // The job's Excel he just applied counts as seen, so the next save writes it from the job (bughunt 9).
          if (req.method === "POST" && url === "/api/plots/patching-xlsx-applied") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string" || typeof body.stamp !== "string") {
              sendJson(res, 400, { error: "Plot needs a path and the workbook's stamp" });
              return;
            }
            sendJson(res, 200, { seen: acknowledgePatchingExcel(resolveUnderRoot(root, body.path), body.stamp) });
            return;
          }

          const editsAsk = /^\/api\/plots\/patching-xlsx-edits\?path=(.+)$/.exec(url);
          if (req.method === "GET" && editsAsk) {
            const filePath = resolveUnderRoot(root, decodeURIComponent(editsAsk[1] ?? ""));
            const edits = existsSync(filePath) ? patchingExcelHoldsEdits(filePath, readPlot(filePath).document) : false;
            sendJson(res, 200, { edits });
            return;
          }

          const sidecar = /^\/api\/plots\/patching-xlsx\?path=(.+)$/.exec(url);
          if (req.method === "GET" && sidecar) {
            const relative = decodeURIComponent(sidecar[1] ?? "");
            const filePath = resolveUnderRoot(root, relative);
            const xlsxPath = patchingXlsxPathFor(filePath.endsWith(".xlsx") ? filePath.replace(/ Patching Schedule\.xlsx$/i, ".plt") : filePath);
            if (!existsSync(xlsxPath)) {
              sendJson(res, 404, { error: "That Patching Schedule workbook is not on disk" });
              return;
            }
            const bytes = readFileSync(xlsxPath);
            sendJson(res, 200, {
              path: path.relative(root, xlsxPath),
              bytesBase64: bytes.toString("base64"),
              stamp: revisionOf(bytes),
              // Each tag's Device as Plot wrote it, so a row follows its Device through a renumber (bughunt 30).
              ids: patchingExcelIds(xlsxPath.replace(/ Patching Schedule\.xlsx$/i, ".plt")) ?? undefined,
              // The cells as Plot wrote them: Apply weighs his edits against these (bughunt nov17).
              copies: patchingExcelCopies(xlsxPath.replace(/ Patching Schedule\.xlsx$/i, ".plt")) ?? undefined,
            });
            return;
          }

          // The issued set, shown in the browser's own PDF viewer from the
          // Issue toast's Open PDF (critique 6, finding 9). Only a .pdf under the root.
          const issuedPdf = /^\/api\/plots\/pdf\?path=(.+)$/.exec(url);
          if (req.method === "GET" && issuedPdf) {
            const filePath = resolveUnderRoot(root, decodeURIComponent(issuedPdf[1] ?? ""));
            if (!filePath.toLowerCase().endsWith(".pdf") || !existsSync(filePath)) {
              sendJson(res, 404, { error: "That PDF is not in the job folder" });
              return;
            }
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `inline; filename="${path.basename(filePath).replace(/"/g, "")}"`);
            res.end(readFileSync(filePath));
            return;
          }

          // The desk has drawn the PDF already: it lands in the job folder as drawn, with no second
          // draw here. That second draw was 16 of the 34 seconds a 45-Sheet Issue took (Nov 9 walk).
          if (req.method === "POST" && url.startsWith("/api/plots/issue-pdf?")) {
            const query = new URL(url, "http://plot.local").searchParams;
            const jobFolder = assertSafeRelativeName(query.get("jobFolder") ?? "", "Job folder");
            const fileName = assertSafeRelativeName(query.get("fileName") ?? "", "File name");
            const bytes = await readBytes(req);
            if (bytes.subarray(0, 5).toString("latin1") !== "%PDF-") {
              sendJson(res, 400, { error: "That is not a PDF" });
              return;
            }
            const inspection = inspectIssuePdf(bytes);
            const filePath = resolveUnderRoot(root, path.join(jobFolder, fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`));
            mkdirSync(path.dirname(filePath), { recursive: true });
            writeFileSync(filePath, bytes);
            sendJson(res, 200, { path: path.relative(root, filePath), pageCount: inspection.pageCount, mediaBoxes: inspection.mediaBoxes });
            return;
          }

          if (req.method === "POST" && url === "/api/plots/issue") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.jobFolder !== "string" || !("document" in body)) {
              sendJson(res, 400, { error: "Plot needs a job folder and a document" });
              return;
            }
            const document = preparePlotForSave(parsePlotValue(body.document));
            const jobFolder = assertSafeRelativeName(body.jobFolder, "Job folder");
            const fileName =
              typeof body.fileName === "string" && body.fileName.trim().length > 0
                ? assertSafeRelativeName(body.fileName, "File name")
                : plotFileName(document.project.name).replace(/\.plt$/i, ".pdf");
            const filePath = resolveUnderRoot(root, path.join(jobFolder, fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`));
            const scope = isRecord(body.scope) ? (body.scope as PrintScope) : { kind: "all" as const };
            const draftSheetId = typeof body.draftSheetId === "string" && body.draftSheetId ? body.draftSheetId : undefined;
            const issuedPath = await issuePlot({ document, path: filePath, scope, ...(draftSheetId ? { draftSheetId } : {}) });
            const inspection = inspectIssuePdf(readFileSync(issuedPath));
            sendJson(res, 200, {
              path: path.relative(root, issuedPath),
              pageCount: inspection.pageCount,
              mediaBoxes: inspection.mediaBoxes,
            });
            return;
          }

          // KAL-580: put a job in a Survey Project, or take it out. Only the
          // link in the file changes; the rest of the job is written back as it was.
          if (req.method === "POST" && url === "/api/plots/share") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string" || !("link" in body)) {
              sendJson(res, 400, { error: "Plot needs a PLT and where to share it" });
              return;
            }
            const link = body.link === null ? null : parseSuiteLink(body.link);
            if (body.link !== null && !link) {
              sendJson(res, 400, { error: "That Project link is damaged. Pick the Project again." });
              return;
            }
            const filePath = resolveUnderRoot(root, body.path);
            const opened = readPlot(filePath);
            const { suite: _old, ...project } = opened.document.project;
            const document = { ...opened.document, project: link ? { ...project, suite: link } : project };
            const saved = writePlot({ document, path: filePath, baseRevision: opened.revision });
            sendJson(res, 200, { path: path.relative(root, filePath), revision: saved.revision, modifiedAt: saved.modifiedAt, suite: link });
            return;
          }

          // KAL-581: the job file as it is on disk, for Plot's online file store.
          if (req.method === "POST" && url === "/api/plots/raw") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string" || !/\.plt$/i.test(body.path)) {
              sendJson(res, 400, { error: "path is required" });
              return;
            }
            const text = readFileSync(resolveUnderRoot(root, body.path), "utf8");
            res.statusCode = 200;
            res.setHeader("Content-Type", "application/octet-stream");
            res.end(text);
            return;
          }

          if (req.method === "POST" && url === "/api/plots/open") {
            const body = await readJson(req);
            if (!isRecord(body) || typeof body.path !== "string") {
              sendJson(res, 400, { error: "path is required" });
              return;
            }
            const filePath = resolveUnderRoot(root, body.path);
            const opened = readPlot(filePath);
            sendJson(res, 200, { ...opened, path: path.relative(root, filePath) });
            return;
          }

          sendJson(res, 404, { error: "Plot can't find that" });
        } catch (error) {
          if (error instanceof PlotSaveRefused) {
            sendJson(res, 409, { error: error.message, code: error.code, current: error.current });
            return;
          }
          if (error instanceof PlotDamaged) {
            sendJson(res, 422, { error: error.message, code: error.code, fileName: error.fileName, backup: error.backup, detail: error.detail });
            return;
          }
          const message = error instanceof Error ? error.message : "Plot's server hit a problem";
          const missing = message.includes("ENOENT");
          sendJson(res, missing ? 404 : 400, {
            error: missing ? "That PLT is not on disk" : message,
          });
        }
      });
    },
  };
}
