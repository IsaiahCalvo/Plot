import { describe, expect, it } from "vitest";
import { transferProjectOptions } from "../src/shell/transfer-project-pick.ts";

describe("the Send box's Projects (KAL-1005)", () => {
  it("picks none for him, so Send waits for his choice", () => {
    const html = transferProjectOptions([{ id: "p1", name: "Oak & Elm" }, { id: "p2", name: "Pine" }]);
    expect(html.match(/<option[^>]*selected[^>]*>[^<]*/g)).toEqual(['<option value="" selected>Pick a Project']);
    expect(html).toContain('<option value="p1">Oak &amp; Elm</option><option value="p2">Pine</option>');
  });
});
