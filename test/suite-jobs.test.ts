import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createProject, parsePlot, serializePlot } from "../src/document/model.ts";
import { writePlot } from "../src/document/plot-store.ts";
import { jobIdFor, parseSuiteLink } from "../src/document/suite-link.ts";
import { plotLocalApi } from "../src/node/local-api.ts";
import { filesToUpload, folderFor, jobsElsewhere, jobsToSend, jobsToTakeOut, plotFileKey, readSuiteJob, sharedInName, type LocalJob, type SuiteJob, type SuiteProject } from "../src/suite/suite-jobs.ts";

/**
 * KAL-580: Plot jobs in Survey Projects. A job keeps where it is shared in its
 * own file; Plot sends a shared job to Survey's list once per save, never as a
 * second row; a job taken out offline leaves the list when Plot is back online.
 */

const P1 = "10000000-0000-4000-8000-000000000001";
const P2 = "10000000-0000-4000-8000-000000000002";
const J1 = "20000000-0000-4000-8000-000000000001";
const projects: SuiteProject[] = [
  { id: P1, name: "Collier NYC", role: "editor" },
  { id: P2, name: "Read only", role: "viewer" },
];

function local(name: string, suite: { jobId: string; projectId: string } | null, revision = "r1", modifiedAt = "2026-11-17T10:00:00Z", projectId = J1): LocalJob {
  return { path: `Job/${name}.plt`, name: `${name}.plt`, projectName: name, modifiedAt, share: { projectId, suite: suite ? { ...suite, projectName: "Collier NYC" } : null, sheets: 3, devices: 7, revision } };
}

function remote(id: string, projectId: string, revision: string | null, fileKey: string | null = null): SuiteJob {
  return { id, projectId, name: "x", fileName: "x.plt", sheets: 0, devices: 0, revision, savedAt: null, updatedAt: "2026-11-17T09:00:00Z", fileKey };
}

describe("the link kept in the .plt", () => {
  it("survives a save and a reopen, and a damaged one opens the job unshared", () => {
    const made = createProject({ name: "Collier" });
    const suite = { jobId: jobIdFor(made.project), projectId: P1, projectName: "Collier NYC" };
    const back = parsePlot(serializePlot({ ...made, project: { ...made.project, suite } }));
    expect(back.project.suite).toEqual(suite);
    expect(suite.jobId).toBe(made.project.id);
    const damaged = JSON.parse(serializePlot(made));
    damaged.project.suite = { jobId: "nope", projectId: P1 };
    expect(parsePlot(JSON.stringify(damaged)).project.suite).toBeUndefined();
    expect(parseSuiteLink({ jobId: J1.toUpperCase(), projectId: P1 })).toEqual({ jobId: J1, projectId: P1, projectName: "" });
  });

  it("an old job whose own id isn't one Survey can use gets a new one, once", () => {
    expect(jobIdFor({ id: "project-1" }, () => J1)).toBe(J1);
    expect(jobIdFor({ id: "project-1", suite: { jobId: J1, projectId: P1, projectName: "" } }, () => "other")).toBe(J1);
  });
});

describe("what Plot sends to Survey's list", () => {
  it("sends a shared job Survey doesn't have, with its size and save", () => {
    const sent = jobsToSend([local("Collier", { jobId: J1, projectId: P1 })], [], projects);
    expect(sent).toEqual([{ path: "Job/Collier.plt", row: { p_id: J1, p_project_id: P1, p_name: "Collier", p_file_name: "Collier.plt", p_sheets: 3, p_devices: 7, p_revision: "r1", p_saved_at: "2026-11-17T10:00:00Z" } }]);
  });

  it("says which walks and Survey jobs it was made from, so a colleague who opens the same one finds it (KAL-1055)", () => {
    const job = local("Collier", { jobId: J1, projectId: P1 });
    const [sent] = jobsToSend([{ ...job, share: { ...job.share!, walkIds: ["AB-1"], surveyIds: ["s-2"] } }], [], projects);
    expect(sent!.madeFrom).toEqual(["walkthru:ab-1", "survey:s-2"]);
    expect(sent!.row).not.toHaveProperty("madeFrom");
  });

  it("sends nothing when Survey already has this save, so a second look sends no second row", () => {
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 })], [remote(J1, P1, "r1")], projects)).toEqual([]);
  });

  it("sends again after a new save, or after a move to another Project", () => {
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 }, "r2")], [remote(J1, P1, "r1")], projects)).toHaveLength(1);
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 })], [remote(J1, P2, "r1")], projects)).toHaveLength(1);
  });

  it("never sends unshared jobs, or jobs in a Project you can only view", () => {
    expect(jobsToSend([local("Mine", null)], [], projects)).toEqual([]);
    expect(jobsToSend([local("Theirs", { jobId: J1, projectId: P2 })], [], projects)).toEqual([]);
  });

  it("leaves a job in Archive there, however far this copy's save is from the one Survey has (KAL-1016)", () => {
    const archived = { ...remote(J1, P1, "r1"), archivedAt: "2026-12-29T00:45:04Z" };
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 }, "r2")], [archived], projects, new Map([[J1, "r1"]]))).toEqual([]);
    // Plot keeps the archived ones in a list of their own: every send reads both.
    const sends = readFileSync("src/suite/suite-main.ts", "utf8").match(/jobsToSend\(local, [^)]*\)?/g)!;
    // The fourth is Settings > Sync, which counts what still waits (KAL-1088).
    expect(sends).toHaveLength(4);
    for (const send of sends) expect(send).toContain("listed(");
  });

  it("never puts back a job someone took out or deleted forever, unless this copy has new work in it (KAL-1016)", () => {
    const known = new Map([[J1, "r1"]]);
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 }, "r1")], [], projects, known)).toEqual([]);
    expect(jobsToSend([local("Collier", { jobId: J1, projectId: P1 }, "r2")], [], projects, known)).toHaveLength(1);
  });

  it("two files holding one job (a my-copy save) send only the newer", () => {
    const older = local("Collier", { jobId: J1, projectId: P1 }, "old", "2026-11-17T09:00:00Z");
    const newer = { ...local("Collier (my copy)", { jobId: J1, projectId: P1 }, "new", "2026-11-17T11:00:00Z") };
    const sent = jobsToSend([older, newer], [], projects);
    expect(sent.map((job) => job.row.p_revision)).toEqual(["new"]);
  });

  it("a job taken out of its Project while offline leaves Survey's list later", () => {
    expect(jobsToTakeOut([local("Collier", null)], [remote(J1, P1, "r1")], projects)).toEqual([J1]);
    expect(jobsToTakeOut([local("Collier", { jobId: J1, projectId: P1 })], [remote(J1, P1, "r1")], projects)).toEqual([]);
  });
});

describe("what the Projects page lists", () => {
  it("lists shared jobs that are only on other computers, with their Project's name", () => {
    const other = remote("30000000-0000-4000-8000-000000000003", P1, "r9");
    const listed = jobsElsewhere([local("Collier", { jobId: J1, projectId: P1 })], [remote(J1, P1, "r1"), other], projects);
    expect(listed.map((job) => [job.id, job.projectName])).toEqual([[other.id, "Collier NYC"]]);
  });

  it("a job just taken out here while offline isn't listed as on another computer", () => {
    expect(jobsElsewhere([local("Collier", null)], [remote(J1, P1, "r1")], projects)).toEqual([]);
  });

  it("names the Project from the file when offline, and today's name when signed in", () => {
    const job = local("Collier", { jobId: J1, projectId: P1 });
    expect(sharedInName(job, [])).toBe("Collier NYC");
    expect(sharedInName(job, [{ id: P1, name: "Collier NYC, renamed", role: "owner" }])).toBe("Collier NYC, renamed");
    expect(sharedInName(local("Mine", null), projects)).toBe("");
  });
});

describe("job files online (KAL-581)", () => {
  it("names a save the way Survey's plot-job-file does", () => {
    // Same answer as Survey's tests/plotJobFile.test.mjs.
    expect(plotFileKey(J1.toUpperCase(), "r1:abc/..")).toBe(`jobs/${J1}/r1_abc_...plt`);
    expect(plotFileKey(J1, null)).toBe(`jobs/${J1}/file.plt`);
  });

  it("uploads the save Survey lists once, and not again when its file is there", () => {
    const job = local("Collier", { jobId: J1, projectId: P1 });
    expect(filesToUpload([job], [remote(J1, P1, "r1")], projects)).toEqual([{ path: "Job/Collier.plt", jobId: J1, revision: "r1" }]);
    expect(filesToUpload([job], [remote(J1, P1, "r1", plotFileKey(J1, "r1"))], projects)).toEqual([]);
    // An older file for the same job (a my-copy save) never uploads over the listed one.
    expect(filesToUpload([local("Collier (my copy)", { jobId: J1, projectId: P1 }, "old")], [remote(J1, P1, "r1")], projects)).toEqual([]);
  });

  it("uploads nothing that isn't sent yet, unshared, or in a Project you can only view", () => {
    expect(filesToUpload([local("Collier", { jobId: J1, projectId: P1 })], [], projects)).toEqual([]);
    expect(filesToUpload([local("Mine", null)], [remote(J1, P1, "r1")], projects)).toEqual([]);
    expect(filesToUpload([local("Theirs", { jobId: J1, projectId: P2 })], [remote(J1, P2, "r1")], projects)).toEqual([]);
  });

  it("reads the file's key from Survey's list, and makes a safe folder name for a copy", () => {
    expect(readSuiteJob({ id: J1, project_id: P1, name: "Collier", file_key: "jobs/a/r1.plt" })?.fileKey).toBe("jobs/a/r1.plt");
    expect(readSuiteJob({ id: J1, project_id: P1, name: "Collier" })?.fileKey).toBeNull();
    expect(folderFor("Collier / NYC: Phase 2?")).toBe("Collier - NYC- Phase 2-");
    expect(folderFor("..")).toBe("Shared job");
  });
});

describe("POST /api/plots/share", () => {
  let root = "";
  let server: Server;
  let base = "";
  beforeEach(async () => {
    root = mkdtempSync(path.join(tmpdir(), "plot-share-"));
    process.env.PLOT_JOBS_ROOT = root;
    let handler: ((req: any, res: any, next: () => void) => void) | null = null;
    (plotLocalApi() as any).configureServer({ middlewares: { use: (fn: typeof handler) => (handler = fn) } });
    server = createServer((req, res) => handler!(req, res, () => res.end()));
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterEach(() => {
    server?.close();
    rmSync(root, { recursive: true, force: true });
  });

  it("writes the link into the file, lists it, and takes it out again", async () => {
    const made = createProject({ name: "Collier" });
    writePlot({ document: made, path: path.join(root, "Collier", "Collier.plt"), create: true });
    const post = (link: unknown) => fetch(`${base}/api/plots/share`, { method: "POST", body: JSON.stringify({ path: "Collier/Collier.plt", link }) });
    const link = { jobId: made.project.id, projectId: P1, projectName: "Collier NYC" };
    expect((await post(link)).status).toBe(200);
    expect(parsePlot(readFileSync(path.join(root, "Collier", "Collier.plt"), "utf8")).project.suite).toEqual(link);
    const listed = (await fetch(`${base}/api/plots`).then((r) => r.json())).plots[0];
    expect(listed.share).toMatchObject({ projectId: made.project.id, suite: link, sheets: 0 });
    expect((await post({ jobId: "bad", projectId: P1 })).status).toBe(400);
    expect((await post(null)).status).toBe(200);
    expect(parsePlot(readFileSync(path.join(root, "Collier", "Collier.plt"), "utf8")).project.suite).toBeUndefined();
  });

  it("hands back the job file as it is on disk, and only a .plt under the jobs folder", async () => {
    const made = createProject({ name: "Collier" });
    writePlot({ document: made, path: path.join(root, "Collier", "Collier.plt"), create: true });
    const raw = (body: unknown) => fetch(`${base}/api/plots/raw`, { method: "POST", body: JSON.stringify(body) });
    const reply = await raw({ path: "Collier/Collier.plt" });
    expect(reply.status).toBe(200);
    expect(await reply.text()).toBe(readFileSync(path.join(root, "Collier", "Collier.plt"), "utf8"));
    expect((await raw({ path: "Collier/notes.txt" })).status).toBe(400);
    expect((await raw({ path: "../../etc/passwd.plt" })).status).not.toBe(200);
  });
});
