import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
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
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, "sat_example", mock)).resolves.toEqual([{ id: "job" }]);
  await expect(cloudJobTool("plot_cloud_list_jobs", {}, "Bearer jwt", mock)).resolves.toEqual([{ id: "job" }]);
  expect(mock.mock.calls[0]).toEqual([expect.stringMatching(/\/plot-job-file$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer sat_example" }),
    body: '{"op":"list"}',
  })]);
  expect(mock.mock.calls[1]).toEqual([expect.stringMatching(/\/rpc\/plot_list_jobs$/), expect.objectContaining({
    headers: expect.objectContaining({ Authorization: "Bearer jwt" }),
  })]);
  await expect(cloudJobTool("plot_cloud_list_jobs", {})).rejects.toThrow("KALVOE_AGENT_TOKEN");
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
    await cloudJobTool("plot_cloud_pull_job", { jobId: "job", file }, "sat_example", mock);
    expect(await readFile(file)).toEqual(bytes);
    await writeFile(file, bytes);
    await cloudJobTool("plot_cloud_push_job", { jobId: "job", file }, "sat_example", mock);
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
