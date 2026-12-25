import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { expect, it, vi } from "vitest";
import { cloudJobTool } from "../src/cli/cloud-jobs.ts";
import { bindTurnstile, signInCredentials } from "../src/suite/turnstile.ts";

it("includes the captcha token only when supplied", async () => {
  expect(signInCredentials(" a@example.test ", "secret", "challenge"))
    .toEqual({ email: "a@example.test", password: "secret", options: { captchaToken: "challenge" } });
  expect(signInCredentials("a@example.test", "secret"))
    .toEqual({ email: "a@example.test", password: "secret" });
  await expect(bindTurnstile(null)).resolves.toBeUndefined();
});

it("uses the correct list route for each bearer type", async () => {
  const mock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json({ jobs: [{ id: "job" }] }))
    .mockResolvedValueOnce(Response.json([{ id: "job" }]));
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, ".", "sat_example", mock)).resolves.toEqual([{ id: "job" }]);
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, ".", "Bearer jwt", mock)).resolves.toEqual([{ id: "job" }]);
  expect(mock.mock.calls[0]).toEqual([expect.stringMatching(/\/plot-job-file$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer sat_example" }),
    body: '{"op":"list"}',
  })]);
  expect(mock.mock.calls[1]).toEqual([expect.stringMatching(/\/rpc\/plot_list_jobs$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer jwt" }),
  })]);
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, ".")).rejects.toThrow("KALVOE_AGENT_TOKEN");
});

it("transfers the exact PLT bytes and commits only after PUT", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "plot-cloud-test-"));
  const file = path.join(dir, "job.plt");
  const bytes = Buffer.from("Drawing 📝");
  const link = { stored: true, url: "https://test.r2.cloudflarestorage.com/job.plt", key: "job.plt" };
  const mock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(link))
    .mockResolvedValueOnce(new Response(bytes))
    .mockResolvedValueOnce(Response.json(link))
    .mockResolvedValueOnce(new Response(null))
    .mockResolvedValueOnce(Response.json({ stored: true }));
  try {
    await cloudJobTool("plot_cloud_pull_job", { jobId: "job", file: "job.plt" }, dir, "sat_example", mock);
    expect(await readFile(file)).toEqual(bytes);
    await writeFile(file, bytes);
    await cloudJobTool("plot_cloud_push_job", { jobId: "job", file }, dir, "sat_example", mock);
    expect(JSON.parse(String(mock.mock.calls[2]?.[1]?.body))).toMatchObject({ op: "upload", bytes: bytes.length });
    expect(mock.mock.calls[3]?.[1]).toMatchObject({
      method: "PUT",
      body: bytes,
      headers: { "Content-Length": String(bytes.length) },
    });
    expect(JSON.parse(String(mock.mock.calls[4]?.[1]?.body))).toEqual({ op: "commit", jobId: "job", key: link.key });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

it.each(["plot_cloud_pull_job", "plot_cloud_push_job"])("%s rejects traversal and symlink escapes before using the network", async (tool) => {
  const temp = await mkdtemp(path.join(tmpdir(), "plot-cloud-paths-"));
  const root = path.join(temp, "jobs");
  const mock = vi.fn<typeof fetch>();
  try {
    await mkdir(root);
    await writeFile(path.join(temp, "private.plt"), "private");
    await symlink(temp, path.join(root, "other"), "dir");
    await symlink(path.join(temp, "private.plt"), path.join(root, "linked.plt"), "file");
    for (const file of ["../outside.plt", "/etc/escape.plt", "nested/../job.plt", "other/private.plt", "linked.plt"]) {
      await expect(cloudJobTool(tool, { jobId: "job", file }, root, "jwt", mock))
        .rejects.toThrow("Use a .plt file inside the Plot jobs folder.");
    }
    expect(mock).not.toHaveBeenCalled();
  } finally {
    await rm(temp, { recursive: true, force: true });
  }
});

it.each([
  { status: 401, body: { error: "not_signed_in", detail: "private backend text" }, message: "Sign in again with a valid Kal Voe token." },
  { status: 403, body: { error: "insufficient_scope" }, message: "This token doesn't have permission for that Plot cloud action." },
  { status: 404, body: { error: "not_found" }, message: "Plot couldn't find that cloud job or file." },
  { status: 200, body: { reason: "full" }, message: "Plot's online file space for this month is used up, so the file stays on this computer." },
  { status: 413, body: { error: "too_large" }, message: "The job file is over 200 MB, too big to keep online." },
  { status: 500, body: { error: "raw backend message with sat_private_token" }, message: "Plot couldn't reach its online file store. Try again." },
])("uses a safe message for cloud response $status", async ({ status, body, message }) => {
  const mock = vi.fn<typeof fetch>().mockResolvedValueOnce(Response.json(body, { status }));
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, ".", "private-token", mock))
    .rejects.toMatchObject({ message });
});
