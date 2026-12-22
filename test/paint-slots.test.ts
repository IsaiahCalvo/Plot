import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { changedSlots, markSlotDirty, slot, splitSlots } from "../src/shell/paint-slots.ts";
import { jsonBody } from "../src/document/save-body.ts";

describe("patch painting (feel audit 14)", () => {
  it("splits a paint into a skeleton and its slots", () => {
    const html = `<div>${slot("shapes", "<svg>1</svg>")}<p>x</p>${slot("toast", "")}</div>`;
    const paint = splitSlots(html);
    expect(paint.skeleton).toBe("<div><!--[shapes--><!--shapes]--><p>x</p><!--[toast--><!--toast]--></div>");
    expect(paint.slots.get("shapes")).toBe("<svg>1</svg>");
    expect(paint.slots.get("toast")).toBe("");
  });

  it("the same skeleton with a moved Shape changes only that slot", () => {
    const a = splitSlots(`<main>${slot("shapes", "<svg>1</svg>")}${slot("props", "W 2")}</main>`);
    const b = splitSlots(`<main>${slot("shapes", "<svg>2</svg>")}${slot("props", "W 2")}</main>`);
    expect(b.skeleton).toBe(a.skeleton);
    expect(changedSlots(a.slots, b.slots)).toEqual(["shapes"]);
  });

  it("a slot a gesture painted by hand is swapped even when its HTML is unchanged", () => {
    const a = splitSlots(slot("devices", "<b>1</b>"));
    markSlotDirty("devices");
    expect(changedSlots(a.slots, a.slots)).toEqual(["devices"]);
    expect(changedSlots(a.slots, a.slots)).toEqual([]);
  });
});

describe("a select that takes another list of choices (KAL-972)", () => {
  it("keeps the choice the new list has on: it is read before its options move over", () => {
    const morph = readFileSync("src/shell/paint-slots.ts", "utf8");
    const read = morph.indexOf("const chosen = next instanceof HTMLSelectElement ? next.value : null;");
    const move = morph.indexOf("morphChildren(old, next.childNodes);");
    const write = morph.indexOf("old.value = chosen;");
    expect(read).toBeGreaterThan(0);
    expect(move).toBeGreaterThan(read);
    expect(write).toBeGreaterThan(move);
  });
});

describe("save body", () => {
  it("is the same JSON as JSON.stringify, with the big strings spliced back in", async () => {
    const big = "QUJD".repeat(40_000);
    const value = { name: "Woodland", underlay: { bytesBase64: big }, list: [1, 2, "x"] };
    const text = await jsonBody(value).text();
    expect(text).toBe(JSON.stringify(value));
    const again = await jsonBody({ ...value, name: "Other" }).text();
    expect(JSON.parse(again).underlay.bytesBase64).toBe(big);
  });
});
