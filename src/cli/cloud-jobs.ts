import { randomUUID } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { SURVEY_KEY, SURVEY_URL } from "../suite/suite-config.ts";

export async function cloudJobTool(name: string, args: Record<string, unknown>, token?: string, request = fetch): Promise<unknown> {
  const bearer = token?.trim().replace(/^Bearer\s+/i, "");
  if (!bearer) throw new Error("Set KALVOE_AGENT_TOKEN or pass --token to use Plot cloud tools.");
  const scoped = bearer.startsWith("sat_");

  async function call(endpoint: string, body: object) {
    const response = await request(SURVEY_URL + endpoint, {
      method: "POST",
      redirect: "error",
      headers: { Authorization: `Bearer ${bearer}`, apikey: SURVEY_KEY, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const reply = await response.json().catch(() => null);
    if (!response.ok || reply === null || reply.stored === false) {
      const reason = reply?.error ?? reply?.reason ?? response.status;
      const hint = scoped && [400, 401, 404].includes(response.status)
        ? " Scoped tokens require Survey's Plot cloud endpoint to support sat_ tokens. Check deployment and token expiry." : "";
      throw new Error(`Plot cloud request failed (${reason}).${hint}`);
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
  const localPath = path.resolve(file);
  if (name === "plot_cloud_pull_job") {
    const link = await fileCall({ op: "download", jobId });
    const response = await request(signedUrl(link));
    if (!response.ok) throw new Error(`Plot cloud download failed (${response.status}).`);
    const bytes = new Uint8Array(await response.arrayBuffer());
    await writeFile(localPath, bytes, { flag: "wx" });
    return { jobId, file: localPath, bytes: bytes.byteLength };
  }

  const bytes = await readFile(localPath);
  const link = await fileCall({ op: "upload", jobId, revision: randomUUID(), bytes: bytes.byteLength });
  const url = signedUrl(link);
  if (typeof link.key !== "string") throw new Error("Plot cloud did not return an upload key.");
  const put = await request(url, {
    method: "PUT",
    redirect: "error",
    headers: { "Content-Type": "application/octet-stream", "Content-Length": String(bytes.byteLength) },
    body: bytes,
  });
  if (!put.ok) throw new Error(`Plot cloud upload failed (${put.status}).`);
  const committed = await fileCall({ op: "commit", jobId, key: link.key });
  if (committed.stored !== true) throw new Error("Plot cloud did not confirm the upload.");
  return { jobId, file: localPath, bytes: bytes.byteLength };
}

function signedUrl(link: { stored?: boolean; url?: string }): URL {
  if (link.stored !== true || typeof link.url !== "string") throw new Error("Plot cloud did not return a file link.");
  const url = new URL(link.url);
  if (url.protocol !== "https:" || !url.hostname.endsWith(".r2.cloudflarestorage.com")) {
    throw new Error("Plot cloud returned an invalid R2 link.");
  }
  return url;
}
