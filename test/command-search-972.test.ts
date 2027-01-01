import { beforeEach, expect, it } from "vitest";
import { forgetCommands, rememberCommand } from "../src/shell/command-history.ts";
import { registerCommand, searchCommands } from "../src/shell/command-registry.ts";

beforeEach(() => forgetCommands());

it("a word in a command's name comes before one only in its hidden words (KAL-972)", () => {
  registerCommand({ id: "t-wipeout", label: "Wipeout test", icon: "x", words: "cover picture", run: () => {} });
  registerCommand({ id: "t-place", label: "Place a very long Picture name", icon: "x", run: () => {} });
  const first = (): string | undefined => searchCommands("picture").map((c) => c.id).find((id) => id.startsWith("t-"));
  expect(first()).toBe("t-place");
  // Even when he ran the other one last: "picture" is not on the Wipeout row.
  rememberCommand("t-wipeout");
  expect(first()).toBe("t-place");
});

it("finds Callout by the name AutoCAD gives it", () => {
  expect(searchCommands("leader")[0]?.label).toBe("Callout");
});
