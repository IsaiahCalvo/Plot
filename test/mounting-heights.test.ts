import { describe, expect, it } from "vitest";
import { DOOR_A1, resolveHeights } from "../src/document/typical-gen/index.ts";
import { findHeightKind, heightProblem, mountWords, withJobHeights } from "../src/document/mounting-heights.ts";
import { applyMountingHeightAction, parseMountingHeights } from "../src/document/mounting-heights-actions.ts";
import { conflictWords, moveWords, specHeightReport, typicalHeightReport } from "../src/document/height-words.ts";
import { generatedColumn } from "../src/document/typical-drawing.ts";
import { BUILTIN_A1 } from "../src/document/typicals-builtin.ts";
import { typicalGenInput } from "../src/document/typical-gen-input.ts";

/** T14 and T15: the job's mounting heights move every Typical's parts, and Plot says what it moved. */

const reader = DOOR_A1.parts.find((p) => p.kind === "cardReader")!;

describe("job mounting heights (T14)", () => {
  it("moves the card reader in every Typical that has one", () => {
    expect(resolveHeights(DOOR_A1).aff[reader.id]).toBe(42);
    const spec = withJobHeights(DOOR_A1, { cardReader: { heightIn: 44, ref: "floor" } });
    expect(resolveHeights(spec).aff[reader.id]).toBe(44);
    // A height measured another way leaves the part alone.
    expect(withJobHeights(DOOR_A1, { cardReader: { heightIn: 10, ref: "ceiling" } })).toBe(DOOR_A1);
  });

  it("redraws the generated column with the new height", () => {
    const a1 = { ...BUILTIN_A1, drawing: { kind: "generated" as const, generator: "typical-gen" as const, spec: null } };
    const before = generatedColumn(a1);
    const after = generatedColumn(a1, { cardReader: { heightIn: 46, ref: "floor" } });
    expect(before?.ok && after?.ok).toBe(true);
    if (!before?.ok || !after?.ok) return;
    expect(after.column.hash).not.toBe(before.column.hash);
    const spec = typicalGenInput(BUILTIN_A1, { cardReader: { heightIn: 46, ref: "floor" } })!;
    const id = spec.parts.find((p) => p.kind === "cardReader")!.id;
    expect(resolveHeights(spec).aff[id]).toBe(46);
    // The same heights object draws from the cache.
    expect(generatedColumn(a1, undefined)).toBe(before);
  });

  it("sets, resets and refuses heights in plain words", () => {
    const set = applyMountingHeightAction(undefined, { type: "setMountingHeight", kind: "cardReader", heightIn: 44 });
    expect(set).toEqual({ cardReader: { heightIn: 44, ref: "floor" } });
    expect(applyMountingHeightAction(set, { type: "resetMountingHeight", kind: "cardReader" })).toBeUndefined();
    // Back to the default is no height of its own.
    expect(applyMountingHeightAction(set, { type: "setMountingHeight", kind: "cardReader", heightIn: 42 })).toBeUndefined();
    expect(() => applyMountingHeightAction(undefined, { type: "setMountingHeight", kind: "cardReader", heightIn: 900 })).toThrow("The card reader height must be between 0 and 240 in above the floor.");
    expect(heightProblem("strobe", Number.NaN, "floor")).toBe("Type the strobe height in inches, like 42.");
    expect(findHeightKind("Card-Reader")?.kind).toBe("cardReader");
    expect(findHeightKind("rex motion sensor")?.kind).toBe("rex");
    expect(mountWords({ heightIn: 4, ref: "frameTop" })).toBe("4 in above the door frame");
  });

  it("reads a PLT's heights; an old PLT has none; a bad one says which to fix", () => {
    expect(parseMountingHeights(undefined)).toBeUndefined();
    expect(parseMountingHeights({ cardReader: { heightIn: 44, ref: "floor" }, someNewKind: { heightIn: 1 } })).toEqual({ cardReader: { heightIn: 44, ref: "floor" } });
    expect(() => parseMountingHeights({ horn: { heightIn: "high" } })).toThrow("This job's horn height is wrong. Type the horn height in inches, like 42.");
    expect(() => parseMountingHeights([1])).toThrow(/not readable/);
  });
});

describe("showing the ADA moves (T15)", () => {
  it("says when Plot moved a part to keep it in reach", () => {
    const spec = withJobHeights(DOOR_A1, { cardReader: { heightIn: 52, ref: "floor" } });
    const result = resolveHeights(spec);
    expect(result.aff[reader.id]).toBe(48);
    expect(result.moves.map((m) => moveWords(spec, m))).toContain("Plot moved the card reader down to 48 in so it stays within reach range.");
    expect(typicalHeightReport(BUILTIN_A1, { cardReader: { heightIn: 52, ref: "floor" } }).moves).toContain("Plot moved the card reader down to 48 in so it stays within reach range.");
  });

  it("says what a part cleared, and warns when no legal spot exists", () => {
    const cr = { ...reader, id: "CR2", label: "Card Reader", operable: true };
    const crowded = { ...DOOR_A1, parts: [...DOOR_A1.parts, { ...cr, priority: -1 }] };
    const report = specHeightReport(crowded);
    expect(report.moves.some((m) => /^Plot moved the card reader (up|down) to [\d.]+ in so it clears the card reader\.$/.test(m))).toBe(true);
    const pinned = { ...DOOR_A1, overrides: { [reader.id]: { heightIn: 60, ref: "floor" as const } } };
    const warn = resolveHeights(pinned).conflicts.map((c) => conflictWords(pinned, c));
    expect(warn).toContain("This Typical pins the card reader at a height that breaks ADA: at 60 in it is out of reach range (15 to 48 in).");
  });
});
