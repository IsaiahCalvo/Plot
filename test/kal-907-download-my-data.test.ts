import { strFromU8, unzipSync } from "fflate";
import { describe, expect, it, vi } from "vitest";
import {
  ACCOUNT_EXPORT_ERROR_TEXT,
  ACCOUNT_EXPORT_NETWORK_ERROR_TEXT,
  accountExportDoneText,
  accountExportFileName,
  buildAccountExportZips,
  downloadMyData,
  exportButtonLabel,
  planExportPaths,
  requestAccountExport,
  type ExportManifest,
} from "../src/suite/account-export.ts";
import { jobsFileName } from "../src/demo/jobs-download.ts";

// KAL-907: Plot's Download my data is Survey's: Survey's export-account (all
// three apps' rows and file links), zipped here, plus the jobs this browser
// keeps. Every call here is mocked; nothing reaches a real account.

const USER = "11111111-1111-4111-8111-111111111111";
const WALK = "22222222-2222-4222-8222-222222222222";
const JOB = "44444444-4444-4444-8444-444444444444";
const R2 = `https://acct.r2.cloudflarestorage.com/plot-files/jobs/${JOB}/r3.plt?X-Amz-Signature=s`;

function manifest(overrides: Partial<ExportManifest> = {}): ExportManifest {
  return {
    format: 1,
    exported_at: "2026-12-17T12:00:00.000Z",
    account: { id: USER, email: "owner@example.com" },
    tables: {
      projects: [{ id: "p1", name: "Tower A" }],
      documents: [{ id: "d1", name: "Level 2.pdf", project_id: "p1", file_path: `${USER}/d1.pdf` }],
      walkthru: { walkthroughs: [{ id: WALK, name: "Lobby walk" }] },
      plot: {
        jobs: [{ id: JOB, project_id: "p1", project_name: "Tower A", name: "Level 2 devices", file_key: `jobs/${JOB}/r3.plt` }],
        job_labels: [{ job_id: JOB, label: "Bid" }],
        job_opens: [],
      },
    },
    files: [
      { bucket: "plot-files", path: `jobs/${JOB}/r3.plt`, url: R2, source: "r2", job_id: JOB },
      { bucket: "walkthrough-assets", path: `${USER}/walkthroughs/${WALK}/recordings/r1.webm`, url: "https://db.example.co/storage/v1/object/sign/a?token=1" },
      { bucket: "documents", path: `${USER}/d1.pdf`, url: "https://db.example.co/storage/v1/object/sign/b?token=2" },
      { bucket: "survey-media", path: "d1/m1/photo.jpg", url: "https://db.example.co/storage/v1/object/sign/c?token=3" },
    ],
    ...overrides,
  };
}

const fetchOk = vi.fn(async (url: string) => ({ ok: true, status: 200, arrayBuffer: async () => new TextEncoder().encode(`bytes of ${url.slice(-7)}`).buffer as ArrayBuffer }));

describe("requestAccountExport", () => {
  it("calls Survey's export-account with an empty body; Storage links on the app's host, R2 links as signed", async () => {
    const invoke = vi.fn(async () => ({ data: manifest(), error: null }));
    const result = await requestAccountExport({ invoke }, { storageBase: "http://127.0.0.1:54321/" });
    expect(invoke).toHaveBeenCalledTimes(1);
    expect(invoke).toHaveBeenCalledWith("export-account", { body: {} });
    expect(result.files[0]!.url).toBe(R2);
    expect(result.files[1]!.url).toBe("http://127.0.0.1:54321/storage/v1/object/sign/a?token=1");
  });

  it("Survey's words for each failure", async () => {
    const status = (code: number) => ({ invoke: async () => ({ data: null, error: { context: { status: code } } }) });
    await expect(requestAccountExport(status(401))).rejects.toThrow("You were signed out. Sign in again, then download your data.");
    await expect(requestAccountExport(status(403))).rejects.toThrow(ACCOUNT_EXPORT_ERROR_TEXT[403]);
    await expect(requestAccountExport(status(502))).rejects.toThrow("Your data couldn't be gathered. Try again in a minute.");
    await expect(requestAccountExport({ invoke: async () => ({ data: null, error: new Error("Failed to fetch") }) })).rejects.toThrow(ACCOUNT_EXPORT_NETWORK_ERROR_TEXT);
    await expect(requestAccountExport({ invoke: async () => ({ data: { format: 2 }, error: null }) })).rejects.toThrow(ACCOUNT_EXPORT_ERROR_TEXT[500]);
  });
});

describe("planExportPaths", () => {
  it("Plot jobs by project and job name, Walkthru files by walk, Survey's by project and document (as Survey and Walkthru)", () => {
    expect(planExportPaths(manifest()).map((f) => f.zipPath)).toEqual([
      "Plot jobs/Tower A/Level 2 devices.plt",
      "Walkthru files/Lobby walk/recordings/r1.webm",
      "Survey documents/Tower A/Level 2.pdf",
      "Survey media/Level 2/m1/photo.jpg",
    ]);
  });

  it("a job without its row goes to Other files; two with one name are kept apart", () => {
    const m = manifest();
    m.tables.plot!.jobs!.push({ id: "j2", project_id: "p1", name: "Level 2 devices.plt", file_key: "jobs/j2/r1.plt" });
    m.files = [
      { bucket: "plot-files", path: `jobs/${JOB}/r3.plt`, url: R2, source: "r2" },
      { bucket: "plot-files", path: "jobs/j2/r1.plt", url: "u", source: "r2" },
      { bucket: "plot-files", path: "jobs/gone/r1.plt", url: "u", source: "r2" },
    ];
    expect(planExportPaths(m).map((f) => f.zipPath)).toEqual([
      "Plot jobs/Tower A/Level 2 devices.plt",
      "Plot jobs/Tower A/Level 2 devices (2).plt",
      "Other files/plot-files/jobs/gone/r1.plt",
    ]);
  });
});

describe("buildAccountExportZips", () => {
  it("README, every record, every file and the jobs saved in this browser, with progress", async () => {
    const progress: { done: number; total: number }[] = [];
    const parts: Uint8Array[] = [];
    const result = await buildAccountExportZips(manifest(), {
      fetchImpl: fetchOk,
      onProgress: (p) => progress.push(p),
      onPart: (bytes) => { parts.push(bytes); },
      deviceJobs: { name: "plot-jobs-2026-12-17.json", data: '{"kind":"plot-jobs-move"}' },
    });
    expect(result).toEqual({ parts: 1, failures: [] });
    expect(progress[0]).toEqual({ done: 0, total: 4 });
    expect(progress.at(-1)).toEqual({ done: 4, total: 4 });
    const zip = unzipSync(parts[0]!);
    expect(Object.keys(zip).sort()).toEqual([
      "Plot jobs on this device/plot-jobs-2026-12-17.json",
      "Plot jobs/Tower A/Level 2 devices.plt",
      "README.txt",
      "Survey documents/Tower A/Level 2.pdf",
      "Survey media/Level 2/m1/photo.jpg",
      "Walkthru files/Lobby walk/recordings/r1.webm",
      "data.json",
    ]);
    expect(strFromU8(zip["Plot jobs on this device/plot-jobs-2026-12-17.json"]!)).toBe('{"kind":"plot-jobs-move"}');
    expect(strFromU8(zip["Plot jobs/Tower A/Level 2 devices.plt"]!)).toBe("bytes of ature=s");
    const data = JSON.parse(strFromU8(zip["data.json"]!));
    expect(data.plot.job_labels).toEqual([{ job_id: JOB, label: "Bid" }]);
    expect(data.walkthru.walkthroughs[0].name).toBe("Lobby walk");
    expect(data.files.every((f: Record<string, unknown>) => !("url" in f))).toBe(true);
    const readme = strFromU8(zip["README.txt"]!);
    expect(readme).toContain("Plot jobs/         The Plot job files (.plt)");
    expect(readme).toContain("Plot jobs on this device/");
  });

  it("no jobs in this browser: no such folder; a file that fails is listed in errors.txt", async () => {
    const parts: Uint8Array[] = [];
    const fetchSome = vi.fn(async (url: string) => (url === R2 ? { ok: false, status: 403, arrayBuffer: async () => new ArrayBuffer(0) } : fetchOk(url)));
    const result = await buildAccountExportZips(manifest(), { fetchImpl: fetchSome, onPart: (b) => { parts.push(b); } });
    expect(result.failures).toEqual([`plot-files/jobs/${JOB}/r3.plt: HTTP 403`]);
    const zip = unzipSync(parts[0]!);
    expect(Object.keys(zip).some((name) => name.startsWith("Plot jobs on this device/"))).toBe(false);
    expect(strFromU8(zip["README.txt"]!)).not.toContain("Plot jobs on this device/");
    expect(strFromU8(zip["errors.txt"]!)).toContain("HTTP 403");
  });

  it("splits a big account into parts, data.json and this browser's jobs in the first", async () => {
    const fetchTen = vi.fn(async () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array(10).buffer as ArrayBuffer }));
    const parts: Uint8Array[] = [];
    const result = await buildAccountExportZips(manifest(), { fetchImpl: fetchTen, partBytes: 15, onPart: (b) => { parts.push(b); }, deviceJobs: { name: "plot-jobs.json", data: "0123456789" } });
    expect(result.parts).toBe(5);
    expect(Object.keys(unzipSync(parts[0]!)).sort()).toEqual(["Plot jobs on this device/plot-jobs.json", "README.txt", "data.json"]);
    expect(Object.keys(unzipSync(parts[1]!))).toEqual(["Plot jobs/Tower A/Level 2 devices.plt"]);
  });
});

describe("downloadMyData", () => {
  it("saves each part as Plot data <day>.zip, with this browser's jobs read once", async () => {
    const saved: string[] = [];
    const deviceJobs = vi.fn(async () => ({ name: "plot-jobs-2026-12-17.json", data: "{}" }));
    const result = await downloadMyData({
      functionsClient: { invoke: async () => ({ data: manifest(), error: null }) },
      fetchImpl: fetchOk,
      deviceJobs,
      save: (_bytes, name) => { saved.push(name); },
      now: new Date("2026-12-17T12:00:00Z"),
    });
    expect(result).toEqual({ parts: 1, fileCount: 4, failures: [] });
    expect(deviceJobs).toHaveBeenCalledTimes(1);
    expect(saved).toEqual(["Plot data 2026-12-17.zip"]);
    expect(accountExportFileName(new Date("2026-12-17T12:00:00Z"), 1)).toBe("Plot data 2026-12-17 part 2.zip");
    // The day on his own clock, late in the evening too.
    expect(accountExportFileName(new Date(2026, 11, 31, 23, 30))).toBe("Plot data 2026-12-31.zip");
  });

  it("Survey's words on the button and when it is done; the jobs file keeps its name", () => {
    expect(exportButtonLabel(null)).toBe("Download my data");
    expect(exportButtonLabel({ done: 0, total: 0 })).toBe("Gathering your data…");
    expect(exportButtonLabel({ done: 2, total: 5 })).toBe("Downloading files 2 of 5…");
    expect(accountExportDoneText({ parts: 1, failures: [] })).toBe("Your data was saved as a ZIP file.");
    expect(accountExportDoneText({ parts: 3, failures: ["a", "b"] })).toBe("Your data was saved as 3 ZIP files. 2 file(s) could not be downloaded; the list is in errors.txt.");
    expect(jobsFileName(new Date(2026, 11, 7))).toBe("plot-jobs-2026-12-07.json");
  });
});
