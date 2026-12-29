import { describe, expect, it, vi } from "vitest";
import type { ProjectDetail } from "../src/suite/suite-projects.ts";

/** KAL-1016 (Survey's KAL-1017): both ways to rename a project refuse a name another project has, as New project does. */
const update = vi.hoisted(() => vi.fn());
vi.mock("../src/suite/suite-account.ts", () => ({
  refreshSuite: async () => undefined,
  suiteState: () => ({ userId: "me", projects: [{ id: "a", name: "Oak Hall" }, { id: "b", name: "Elm Hall" }] }),
  suiteClient: () => ({ from: () => ({ update }) }),
}));
const { renameSharedProject, saveProjectSettings } = await import("../src/suite/suite-projects.ts");
const elm = { id: "b", name: "Elm Hall" } as ProjectDetail;

describe("renaming a project to a name in use", () => {
  it("is refused from the title and the menu, whatever the case or spaces", async () => {
    await expect(renameSharedProject("b", "Elm Hall", " oak  hall ")).rejects.toThrow(/already exists/);
    expect(update).not.toHaveBeenCalled();
  });

  it("is refused in Project settings", async () => {
    await expect(saveProjectSettings(elm, { name: "OAK HALL" })).rejects.toThrow(/already exists/);
    expect(update).not.toHaveBeenCalled();
  });

  it("lets a project change the case of its own name", async () => {
    update.mockReturnValue({ eq: () => ({ eq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: "b" }, error: null }) }) }) }) });
    await expect(renameSharedProject("b", "Elm Hall", "ELM Hall")).resolves.toBe("ELM Hall");
  });
});
