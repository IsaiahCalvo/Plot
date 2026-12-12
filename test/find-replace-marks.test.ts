import { describe, expect, it } from "vitest";
import { applyAction, createProject, type PlotAction, type PlotDocument } from "../src/document/index.ts";
import { findReplaceHits } from "../src/document/text-replace.ts";
import { clipPieces, markHit, markSwap, nextAfterReplace, planWordMatches, replacedMessage, replaceHitToFind } from "../src/sheet/find-replace.ts";

const at = (xIn: number, yIn: number) => ({ xIn, yIn });
const run = (document: PlotDocument, ...actions: PlotAction[]): PlotDocument => actions.reduce((current, action) => applyAction({ document: current, action }), document);
const words = (pieces: readonly { text: string; mark: boolean }[]): string => pieces.map((p) => (p.mark ? `[${p.text}]` : p.text)).join("");

function job(): PlotDocument {
  let doc = run(createProject({ name: "Marks" }), { type: "createSheet", section: "B", buildingFloor: 1 });
  doc = run(
    doc,
    { type: "drawText", sheetId: "B1", origin: at(2, 2), widthIn: 2, text: "Run CAT6 to IDF" },
    { type: "addNoteItem", sheetId: "B1", text: "Pull CAT6 per {sheet:cat6}" },
    { type: "dropDevice", sheetId: "B1", blockId: doc.stencil.blocks[0]!.id, xIn: 5, yIn: 5 },
  );
  return run(doc, { type: "editScheduleField", deviceId: doc.devices[0]!.id, field: "location", value: "CAT6 closet" });
}

describe("markSwap", () => {
  it("marks the found words before and the new words after", () => {
    const swap = markSwap("(2) CAT6 drops, cat6 jacks", "cat6", "CAT 6A");
    expect(words(swap.before)).toBe("(2) [CAT6] drops, [cat6] jacks");
    expect(words(swap.after)).toBe("(2) [CAT 6A] drops, [CAT 6A] jacks");
  });

  it("honours Match case and Whole word, as the replace does", () => {
    expect(words(markSwap("CAT6 cat6", "cat6", "x", { matchCase: true }).after)).toBe("CAT6 [x]");
    expect(words(markSwap("CAT6A CAT6", "CAT6", "x", { wholeWord: true }).after)).toBe("CAT6A [x]");
  });

  it("marks an emptied run, and leaves a guarded span unmarked", () => {
    expect(markSwap("TYP", "TYP", "").after).toEqual([]);
    expect(words(markSwap("See {sheet:riser} riser", "riser", "R", {}, /\{sheet:[^}]+\}/g).after)).toBe("See {sheet:riser} [R]");
  });

  it("marks a keynote by its own guard", () => {
    const hit = findReplaceHits(job(), { find: "cat6", with: "C" }).find((h) => h.in === "keynote")!;
    expect(words(markHit(hit, "cat6", "C").after)).toBe("Pull [C] per {sheet:cat6}");
  });
});

describe("clipPieces", () => {
  it("cuts a long run before the first mark and reads line breaks as spaces", () => {
    const clipped = clipPieces(markSwap("A very long line of words before\nthe CAT6 run", "CAT6", "X").before, 10);
    expect(words(clipped)).toBe("…the [CAT6] run");
  });

  it("keeps a short head whole", () => {
    expect(words(clipPieces(markSwap("Run CAT6", "CAT6", "X").after))).toBe("Run [X]");
  });
});

describe("replaceHitToFind", () => {
  it("sends a Text box, a Keynote and a Device where Find sends them", () => {
    const doc = job();
    const hits = findReplaceHits(doc, { find: "CAT6", with: "X" });
    const kinds = hits.map((hit) => replaceHitToFind(hit, doc)?.kind);
    expect(kinds).toEqual(["annotation", "note", "device"]);
    const note = replaceHitToFind(hits[1]!, doc);
    expect(note).toMatchObject({ kind: "note", sheetId: "B1", number: doc.sections.flatMap((s) => s.sheets)[0]!.notes!.notes.at(-1)!.number });
  });
});

describe("the rest of the box", () => {
  it("counts plan words Replace can't change, never Plot's own", () => {
    const box = (text: string, own?: boolean) => ({ text, x0: 0, y0: 0, x1: 1, y1: 1, ...(own ? { own } : {}) });
    const planWords = new Map([["B1", [box("ELEC 104"), box("elec"), box("ELEC", true)]], ["B2", [box("ELECTRICAL")]]]);
    expect(planWordMatches(planWords as never, "ELEC")).toBe(3);
    expect(planWordMatches(planWords as never, "ELEC", { wholeWord: true })).toBe(2);
    expect(planWordMatches(planWords as never, "ELEC", { matchCase: true, wholeWord: true })).toBe(1);
    expect(planWordMatches(planWords as never, "")).toBe(0);
  });

  it("says what it did in plain words", () => {
    expect(replacedMessage(7, 5, "Ctrl+Z")).toBe("Replaced 7 in 5 places. Ctrl+Z undoes it.");
    expect(replacedMessage(1, 1, "⌘Z")).toBe("Replaced 1 in 1 place. ⌘Z undoes it.");
  });

  it("stands on the next row after Replace", () => {
    const h = (id: string) => ({ id }) as never;
    expect(nextAfterReplace([h("a"), h("b"), h("c")], [h("b"), h("c")], 0)).toBe(0);
    expect(nextAfterReplace([h("a"), h("b"), h("c")], [h("a"), h("b"), h("c")], 0)).toBe(1);
    expect(nextAfterReplace([h("a"), h("b")], [h("a")], 1)).toBe(0);
    expect(nextAfterReplace([h("a")], [], 0)).toBe(0);
  });
});
