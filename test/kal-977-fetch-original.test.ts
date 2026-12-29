import { afterEach, beforeEach, expect, it, vi } from "vitest";

// KAL-977: Survey's changes opened on a computer without the Plot document only said to copy it down first. Plot now
// fetches it and goes on, so copyHere answers with where the copy is, or null once it has said why there is none.

const J1 = "20000000-0000-4000-8000-000000000001";
const download = vi.fn();

vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => ({ ready: true, email: "b@example.com", online: true, problem: "", projects: [], jobs: [{ id: J1, name: "Collier", fileName: "Collier.plt", revision: "r1" }] }),
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  refreshSuite: async () => undefined,
  downloadJobFile: () => download(),
}));

const start = async () => {
  const suite = await import("../src/suite/suite-main.ts");
  const opened: string[] = [];
  const said: string[] = [];
  const again: ({ label: string; run: () => void } | null | undefined)[] = [];
  void suite.startSuiteLanding({ paint: () => undefined, plots: () => [], refreshPlots: async () => undefined, open: async (path) => void opened.push(path), status: (words, _kind, action) => { said.push(words); again.push(action); }, jobOpen: () => false });
  return { copyHere: suite.copyHere, opened, said, again };
};

beforeEach(() => {
  vi.stubGlobal("window", { addEventListener: () => undefined, setInterval: () => 0 });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ path: "Collier/Collier.plt" }), { status: 200 }));
});
afterEach(() => vi.unstubAllGlobals());

it("answers with the copy's path and leaves the opening to the caller", async () => {
  download.mockResolvedValue({ text: "{}" });
  const { copyHere, opened } = await start();
  expect(await copyHere(J1)).toBe("Collier/Collier.plt");
  expect(opened).toEqual([]);
});

it("says why there is no copy, and answers null so the review stops there", async () => {
  download.mockResolvedValue({ problem: "The computer that shared this job hasn't put its file online yet." });
  const { copyHere, said, again } = await start();
  expect(await copyHere(J1)).toBeNull();
  expect(said.at(-1)).toBe("Collier wasn't copied. The computer that shared this job hasn't put its file online yet.");
  expect(again.at(-1)).toBeNull();
});

it("a store that did not answer names the job and offers Try again, which opens it (KAL-1016)", async () => {
  download.mockResolvedValueOnce({ problem: "Plot couldn't reach its online file store. Try again in a minute.", again: true }).mockResolvedValue({ text: "{}" });
  const { copyHere, said, again, opened } = await start();
  expect(await copyHere(J1, true)).toBeNull();
  expect(said.at(-1)).toBe("Collier didn't open. Plot couldn't reach its online file store. Try again in a minute.");
  expect(again.at(-1)?.label).toBe("Try again");
  again.at(-1)!.run();
  await vi.waitFor(() => expect(opened).toEqual(["Collier/Collier.plt"]));
});

it("a damaged file is not saved", async () => {
  download.mockResolvedValue({ text: "{" });
  const { copyHere, said } = await start();
  expect(await copyHere(J1)).toBeNull();
  expect(said.at(-1)).toContain("came back damaged");
});

it("says so when the newest save's file isn't online yet, and never counts the older copy as that save (KAL-996)", async () => {
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) });
  download.mockResolvedValue({ text: "{}", key: `jobs/${J1}/r0.plt` });
  const { copyHere, said } = await start();
  expect(await copyHere(J1)).toBe("Collier/Collier.plt");
  expect(said.at(-1)).toContain("last changes aren't online yet");
  expect(JSON.parse(kept.get("plot.suite.knownSaves")!)).toEqual({ [J1]: "r0" });

  download.mockResolvedValue({ text: "{}", key: `jobs/${J1}/r1.plt` });
  await copyHere(J1);
  expect(said.at(-1)).toBe("Collier is on this computer now, in the Collier folder.");
  expect(JSON.parse(kept.get("plot.suite.knownSaves")!)).toEqual({ [J1]: "r1" });
});
