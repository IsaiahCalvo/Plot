import { afterEach, expect, it, vi } from "vitest";
import { uploadJobFile, fileWords, openFileWords } from "../src/suite/suite-account.ts";

const invoke = vi.hoisted(() => vi.fn());
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ functions: { invoke } }) }));

afterEach(() => vi.unstubAllGlobals());

it("reserves the exact UTF-8 byte count sent to R2", async () => {
  invoke.mockResolvedValueOnce({ data: { stored: true, url: "https://files.example/put", key: "one" } })
    .mockResolvedValueOnce({ data: { stored: true } });
  const put = vi.fn<typeof fetch>().mockResolvedValue(new Response());
  vi.stubGlobal("fetch", put);
  const text = '{"name":"École 東京"}';
  const reserved = new TextEncoder().encode(text).byteLength;
  expect(await uploadJobFile("job", "rev", text)).toEqual({ stored: true, bytes: reserved });
  expect(invoke).toHaveBeenNthCalledWith(1, "plot-job-file", { body: { op: "upload", jobId: "job", revision: "rev", bytes: reserved } });
  const request = put.mock.calls[0]?.[1];
  expect(request?.headers).toEqual({ "Content-Type": "application/octet-stream" });
  expect(request?.body).toBeInstanceOf(Uint8Array);
  expect((request?.body as Uint8Array).byteLength).toBe(reserved);
});

it("stops retrying after the file store rejects the session", () => {
  expect(fileWords("not_signed_in")).toEqual({ problem: "Sign in again.", stop: true });
});

it("reads neither list again after an upload, so each one costs the database less (KAL-996)", async () => {
  invoke.mockReset();
  invoke.mockResolvedValueOnce({ data: { stored: true, url: "https://files.example/put", key: "jobs/job/rev.plt" } })
    .mockResolvedValueOnce({ data: { stored: true } });
  vi.stubGlobal("fetch", vi.fn<typeof fetch>().mockResolvedValue(new Response()));
  // The client here has no `rpc`: a list read would throw, and the answer would be "not stored".
  expect(await uploadJobFile("job", "rev", "{}")).toMatchObject({ stored: true });
  expect(invoke).toHaveBeenCalledTimes(2);
});

it("a file that doesn't open says what to do, not that Plot tries again", () => {
  expect(openFileWords("unavailable", false)).toBe("You're offline, and this computer has no copy of that file. Open it when you're back online.");
  expect(openFileWords("unavailable", true)).toBe("Plot couldn't reach its online file store. Try again in a minute.");
  for (const reason of ["no_file", "full", "off", "not_allowed", "unavailable"]) expect(openFileWords(reason, true)).not.toMatch(/tries again later|stays on this computer/);
});
