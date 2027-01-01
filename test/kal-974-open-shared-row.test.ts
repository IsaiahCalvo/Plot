import { afterEach, beforeEach, expect, it, vi } from "vitest";

// KAL-974: a drawing shared from another computer took no double-click, and in the tile view it had no way to open at all.

const J1 = "20000000-0000-4000-8000-000000000001";

vi.mock("../src/suite/suite-account.ts", () => ({
  suiteState: () => ({ ready: true, email: "b@example.com", online: true, problem: "", projects: [], jobs: [{ id: J1, name: "Collier", fileName: "Collier.plt", revision: "r1" }] }),
  onSuiteChange: () => () => undefined,
  startSuite: async () => undefined,
  refreshSuite: async () => undefined,
  downloadJobFile: async () => ({ text: "{}" }),
}));

type Listener = (event: { target: unknown }) => void;
const row = () => {
  const heard = new Map<string, Listener>();
  return { heard, dataset: { elsewhereJob: J1 }, addEventListener: (kind: string, fn: Listener) => void heard.set(kind, fn) };
};
const rootWith = (tile: ReturnType<typeof row>) => ({ querySelectorAll: (selector: string) => (selector === "[data-elsewhere-job]" ? [tile] : []) }) as unknown as ParentNode;

beforeEach(() => {
  vi.stubGlobal("window", { addEventListener: () => undefined, setInterval: () => 0 });
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined });
  vi.stubGlobal("Element", class {});
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ path: "Collier/Collier.plt" }), { status: 200 }));
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["opens it", false, ["Collier/Collier.plt"]],
  ["leaves a job opened meanwhile alone", true, []],
])("a double-click fetches the shared drawing and %s", async (_what, jobOpen, expected) => {
  const { bindCopyButtons, startSuiteLanding } = await import("../src/suite/suite-main.ts");
  const opened: string[] = [];
  const said: string[] = [];
  void startSuiteLanding({ paint: () => undefined, plots: () => [], refreshPlots: async () => undefined, open: async (path) => void opened.push(path), status: (words) => void said.push(words), jobOpen: () => jobOpen });
  const tile = row();
  bindCopyButtons(rootWith(tile));
  tile.heard.get("dblclick")!({ target: null });
  await vi.waitFor(() => expect(said.at(-1)).toContain("is on this computer now"));
  await new Promise((done) => setTimeout(done, 0));
  expect(opened).toEqual(expected);
});
