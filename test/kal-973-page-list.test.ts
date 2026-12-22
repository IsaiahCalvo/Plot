import { afterEach, expect, it, vi } from "vitest";

/** autoUpdate's own work is async; only the first guess, in the caller's own task, is under test. */
vi.mock("@floating-ui/dom", () => ({ autoUpdate: () => () => undefined }));

const guess = async (options: object): Promise<Record<string, string>> => {
  vi.stubGlobal("Element", class {});
  vi.stubGlobal("window", { innerHeight: 900 });
  const { floatBeside } = await import("../src/shell/float.ts");
  const style: Record<string, string> = {};
  floatBeside({ style, dataset: {} } as unknown as HTMLElement, { x: 100, y: 60 }, options);
  return style;
};

afterEach(() => vi.unstubAllGlobals());

it("caps a long menu at once, so the list of 49 Pages can scroll to the open one", async () => {
  expect(await guess({ fitHeight: true, margin: 4 })).toMatchObject({ top: "60px", maxHeight: "892px" });
});

it("leaves a card that does not fit its height alone", async () => {
  expect((await guess({})).maxHeight).toBeUndefined();
});
