import { beforeEach, expect, it, vi } from "vitest";

const P1 = "11111111-1111-4111-8111-111111111111", P2 = "22222222-2222-4222-8222-222222222222";
const id = (n: number) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, "0")}`;
const rpc = vi.fn();
let pages: unknown[][] = [];
vi.mock("../src/suite/suite-account.ts", async (real) => ({
  ...(await real<object>()),
  suiteRpc: (...args: unknown[]) => rpc(...args),
  suiteTable: () => {
    const query: Record<string, unknown> = {};
    for (const name of ["select", "not", "is", "eq", "order"]) query[name] = () => query;
    query.range = async (from: number) => ({ data: pages[from / 500] ?? [], error: null });
    return query;
  },
}));
const { readAppAssets } = await import("../src/suite/suite-transfer.ts");
beforeEach(() => { rpc.mockReset(); pages = []; });

it("asks once for the walks of every Project, in the Projects' order (KAL-1082)", async () => {
  rpc.mockImplementation(async (name: string) => name === "suite_list_walks"
    ? { data: [{ id: id(1), project_id: P2, name: "Walk 10" }, { id: id(2), project_id: P2, name: "Walk 2" }, { id: id(3), project_id: P1, name: "Zed" }, { id: "bad", project_id: P1, name: "x" }] }
    : { data: [{ id: id(9), project_id: P1, source_app: "walkthru", target_app: "plot", created_at: "2026-12-30T10:00:00Z", metadata: { sourceId: id(3) } }, { id: id(8), project_id: P2, source_app: "walkthru", target_app: "survey", metadata: { sourceId: id(1) } }] });
  const rows = await readAppAssets("walkthru", [P1, P2]);
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rows.map(({ name }) => name)).toEqual(["Zed", "Walk 2", "Walk 10"]);
  expect(rows[0]).toMatchObject({ projectId: P1, transferId: id(9), sentAt: "2026-12-30T10:00:00Z" });
  expect(rows[1]).not.toHaveProperty("transferId");
});

it("reads every page of Survey documents, keeps the older copy's rule, and works without the copies", async () => {
  const doc = (n: number, project: string) => ({ id: id(n), project_id: project, name: `Doc ${n}` });
  pages = [Array.from({ length: 500 }, (_, n) => doc(n + 10, P1)), [doc(600, P2)]];
  rpc.mockResolvedValue({ data: [{ id: id(9), project_id: P2, source_app: "survey", target_app: "plot", metadata: { mode: "import" } }, { id: id(8), project_id: P1, source_app: "survey", target_app: "plot", metadata: { mode: "import" } }] });
  const rows = await readAppAssets("survey", [P1, P2]);
  expect(rows).toHaveLength(501);
  expect(rows.at(-1)).toMatchObject({ projectId: P2, transferId: id(9) });
  // Two documents or more: nothing says which one the copy is of.
  expect(rows.filter((row) => row.projectId === P1 && row.transferId)).toHaveLength(0);
  rpc.mockRejectedValue(new Error("no"));
  expect(await readAppAssets("survey", [P2])).toEqual([{ id: id(600), app: "survey", name: "Doc 600", projectId: P2 }]);
});

it("fails when the list itself does not come, and asks nothing with no Project", async () => {
  rpc.mockResolvedValue({ data: null, error: new Error("down") });
  await expect(readAppAssets("walkthru", [P1])).rejects.toThrow("down");
  rpc.mockClear();
  expect(await readAppAssets("walkthru", [])).toEqual([]);
  expect(rpc).not.toHaveBeenCalled();
});
