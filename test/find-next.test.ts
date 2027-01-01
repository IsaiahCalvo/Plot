import { describe, expect, it } from "vitest";
import { hitLabel } from "../src/sheet/find-ui.ts";
import { keyText } from "../src/shell/keymap.ts";
import { shortcutGroups } from "../src/shell/shortcuts.ts";

describe("Find next", () => {
  it("names each hit in the toast by its tag, keynote or words", () => {
    expect(hitLabel({ kind: "device", deviceId: "d", tag: "C-1-04" } as never)).toBe("C-1-04");
    expect(hitLabel({ kind: "note", number: 3 } as never)).toBe("Keynote 3");
    expect(hitLabel({ kind: "plan", text: "CONFERENCE 110" } as never)).toBe("“CONFERENCE 110”");
    expect(hitLabel({ kind: "annotation", text: "x".repeat(60) } as never)).toBe(`“${"x".repeat(39)}…”`);
  });

  it("uses Excel's find again keys, since F3 is Snap, and lists them with Find", () => {
    expect(keyText("find-next")).toMatch(/F4/);
    expect(keyText("find-prev")).toMatch(/F4/);
    const rows = shortcutGroups().flatMap((group) => group.rows);
    expect(rows).toEqual(expect.arrayContaining([["Next match", ["Shift+F4"]], ["Previous match", ["$mod+Shift+F4"]]]));
  });
});
