import { randomUUID } from "node:crypto";
import { constants, lstatSync } from "node:fs";
import { open, realpath, writeFile } from "node:fs/promises";
import path from "node:path";
import { SURVEY_KEY, SURVEY_URL } from "../suite/suite-config.ts";

const unavailable = "Plot couldn't reach its online file store. Try again.";
const jobsFolderOnly = "Use a .plt file inside the Plot jobs folder. Give a path relative to that folder or an absolute path inside it.";

function cloudProblem(status: number, reason: unknown): string {
  if (status === 401 || reason === "not_signed_in") return "Sign in again with a valid Kal Voe token.";
  if (status === 403 || reason === "not_allowed" || reason === "insufficient_scope") {
    return "This token doesn't have permission for that Plot cloud action.";
  }
  if (status === 404 || reason === "not_found" || reason === "no_job") {
    return reason === "no_file"
      ? "The computer that shared this job hasn't put its file online yet."
      : "Plot couldn't find that cloud job or file.";
  }
  if (reason === "full") return "Plot's online file space for this month is used up, so the file stays on this computer.";
  if (status === 413 || reason === "too_large" || reason === "too_big") return "The job file is over 200 MB, too big to keep online.";
  if (reason === "off") return "Plot's online file store isn't set up yet.";
  return unavailable;
}

function outsideRoot(root: string, file: string): boolean {
  const relative = path.relative(root, file);
  return relative === ".." || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative);
}

async function checkedCloudPath(root: string, file: string): Promise<string> {
  const resolved = path.resolve(root, file);
  if (file.split(/[\\/]/).includes("..") || outsideRoot(root, resolved) || resolved === path.resolve(root)) {
    throw new Error(jobsFolderOnly);
  }
  const [realRoot, parent] = await Promise.all([realpath(root), realpath(path.dirname(resolved))])
    .catch(() => { throw new Error("Choose an existing folder inside the Plot jobs folder for your .plt file."); });
  if (outsideRoot(realRoot, parent)) throw new Error(jobsFolderOnly);
  const target = path.join(parent, path.basename(resolved));
  const entry = lstatSync(target, { throwIfNoEntry: false });
  if (entry && !entry.isFile()) throw new Error(jobsFolderOnly);
  return target;
}

export async function cloudJobTool(name: string, args: Record<string, unknown>, root: string, token?: string, request = fetch): Promise<unknown> {
  const bearer = token?.trim().replace(/^Bearer\s+/i, "");
  if (!bearer) throw new Error("Set KALVOE_AGENT_TOKEN or pass --token to use Plot cloud tools.");
  const scoped = bearer.startsWith("sat_");

  const send: typeof fetch = (url, init) => request(url, init)
    .catch(() => { throw new Error(unavailable); });

  async function call(endpoint: string, body: object) {
    const response = await send(SURVEY_URL + endpoint, {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${bearer}`, apikey: SURVEY_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const reply = await response.json().catch(() => null);
    const reason = reply?.reason ?? reply?.error;
    if (!response.ok || reply === null || reply.stored === false || typeof reason === "string") {
      const hint = scoped && [400, 401, 404].includes(response.status)
        ? " Scoped tokens need support from Survey's Plot cloud endpoint." : "";
      throw new Error(cloudProblem(response.status, reason) + hint);
    }
    return reply;
  }

  const fileCall = (body: object) => call("/functions/v1/plot-job-file", body);
  if (name === "plot_cloud_list_jobs") {
    const reply = scoped ? await fileCall({ op: "list" }) : await call("/rest/v1/rpc/plot_list_jobs", {});
    const jobs = scoped ? reply.jobs : reply;
    if (!Array.isArray(jobs)) throw new Error("Plot cloud did not return a job list.");
    return jobs;
  }

  const { jobId, file } = args;
  if (typeof jobId !== "string" || !jobId || typeof file !== "string" || !/\.plt$/i.test(file)) {
    throw new Error("Give a cloud job ID and a local path ending in .plt.");
  }
  const localPath = await checkedCloudPath(root, file);
  if (name === "plot_cloud_pull_job") {
    const link = await fileCall({ op: "download", jobId });
    const response = await send(signedUrl(link), { redirect: "error" });
    if (!response.ok) throw new Error(cloudProblem(response.status, undefined));
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (await checkedCloudPath(root, file) !== localPath) throw new Error(jobsFolderOnly);
    await writeFile(localPath, bytes, { flag: "wx" });
    return { jobId, file: localPath, bytes: bytes.byteLength };
  }

  const source = await open(localPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  let bytes: Buffer<ArrayBuffer>;
  try {
    if (!(await source.stat()).isFile()) throw new Error(jobsFolderOnly);
    bytes = await source.readFile();
  } finally {
    await source.close();
  }
  const link = await fileCall({ op: "upload", jobId, revision: randomUUID(), bytes: bytes.byteLength });
  const url = signedUrl(link);
  if (typeof link.key !== "string") throw new Error("Plot cloud did not return an upload key.");
  const put = await send(url, {
    method: "PUT",
    redirect: "error",
    headers: { "Content-Type": "application/octet-stream", "Content-Length": String(bytes.byteLength) },
    body: bytes,
  });
  if (!put.ok) throw new Error(cloudProblem(put.status, undefined));
  const committed = await fileCall({ op: "commit", jobId, key: link.key });
  if (committed.stored !== true) throw new Error("Plot cloud did not confirm the upload.");
  return { jobId, file: localPath, bytes: bytes.byteLength };
}

function signedUrl(link: { stored?: boolean; url?: string }): URL {
  if (link.stored !== true || typeof link.url !== "string") throw new Error("Plot cloud did not return a file link.");
  if (!URL.canParse(link.url)) throw new Error("Plot cloud returned an invalid R2 link.");
  const url = new URL(link.url);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".r2.cloudflarestorage.com")) {
    throw new Error("Plot cloud returned an invalid R2 link.");
  }
  return url;
}
