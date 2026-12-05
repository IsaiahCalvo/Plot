import { afterEach, expect, it, vi } from "vitest";
import { fetchWalkTransfer, readWalkTransfer, walkTransferJobId } from "../src/suite/walk-transfer.ts";

const projectId = "4fb6c1c0-6a6e-49b3-9a30-f50b44d03d71";
const walkId = "90beda6e-053e-4dd0-a5c9-01f829ce76cd";

afterEach(() => vi.unstubAllGlobals());

it("uses the same Plot job ID for a retry and a different ID in another project", async () => {
  const link = readWalkTransfer(`?project=${projectId}&walk=${walkId}`)!;
  expect(link).toEqual({ projectId, walkId });
  expect(readWalkTransfer(`?project=${projectId}&walk=another-app`)).toBeNull();
  const job = await walkTransferJobId(link);
  expect(await walkTransferJobId({ ...link })).toBe(job);
  expect(await walkTransferJobId({ ...link, projectId: walkId })).not.toBe(job);
});

it("requests the package without cookies or redirects and carries export warnings into the review", async () => {
  const fetchStub = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2]), {
    headers: { "Content-Type": "application/zip", "X-Kvjob-Media-Left-Out": "all" },
  }));
  vi.stubGlobal("fetch", fetchStub);
  const result = await fetchWalkTransfer({ projectId, walkId }, "local-test-token");
  expect(result.bytes).toEqual(new Uint8Array([1, 2]));
  expect(result.warnings).toEqual(["Walkthru left out some photos or videos."]);
  const [url, options] = fetchStub.mock.calls[0]!;
  expect(url.pathname).toBe(`/api/walkthroughs/${walkId}/kvjob`);
  expect(url.searchParams.get("plotProject")).toBe(projectId);
  expect(options).toMatchObject({ headers: { Authorization: "Bearer local-test-token" }, credentials: "omit", redirect: "error" });
});
