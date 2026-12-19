import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { commandPrompt } from "../src/sheet/draw-ui.ts";
import { parseTypedLength } from "../src/sheet/canvas-feedback.ts";
import { refusedWords } from "../src/sheet/wall-command.ts";
import { formatSpan } from "../src/sheet/wall-units.ts";
import { openingPrompt, setOpeningSwingNext, wallDraft } from "../src/sheet/wall-focus.ts";

// UI audit 41 (docs/ui/audit-ui/ROUND-41.md).
/** 3/64" = 1'-0", the Sample School's B01: paper inches per building inch. */
const SCALE = 3 / 64 / 12;

afterEach(() => {
  wallDraft.openingKind = "door";
  wallDraft.thicknessIn = null;
  wallDraft.openingWidthIn = null;
  setOpeningSwingNext(false);
});

describe("the Opening prompt follows the kind (UI audit 41)", () => {
  it("a door asks for the wall, then the side it swings to", () => {
    expect(commandPrompt("opening", 0)).toBe("Click a wall to place the opening, or drag along it for the width, then the side it swings to");
    setOpeningSwingNext(true);
    expect(commandPrompt("opening", 0)).toBe("Click the side the door opens to");
  });

  it("a window goes in with one click and never speaks of a swing", () => {
    wallDraft.openingKind = "window";
    expect(openingPrompt()).toBe("Click a wall to place the window, or drag along it for the width");
    expect(commandPrompt("opening", 0)).not.toMatch(/swing|side/);
  });

  it("a sliding door slides", () => {
    wallDraft.openingKind = "sliding";
    expect(openingPrompt()).toBe("Click a wall to place the door, or drag along it for the width, then the side it slides on");
    setOpeningSwingNext(true);
    expect(openingPrompt()).toBe("Click the side the door slides on");
  });
});

describe("a refused Thickness or Width says why (UI audit 41)", () => {
  it("names the unit and gives an example, in the Sheet's own units", () => {
    expect(refusedWords("thickness", null, SCALE)).toBe('Type the wall thickness in inches, like 6".');
    expect(refusedWords("width", null, SCALE)).toBe(`Type the width in feet and inches, like 3'-0".`);
    expect(refusedWords("width", null, null)).toMatch(/^Type the width in inches, like [\d.]+"\.$/);
  });

  it("gives the limit a too thin, too thick or too narrow value missed", () => {
    expect(refusedWords("thickness", 0.001, SCALE)).toBe('Type a thickness of 2 5/8" or more.');
    // The limit named is one Plot takes: 2.56" rounds up, not down to 2 1/2".
    expect(refusedWords("thickness", 5, SCALE)).toBe('Type a thickness of 512" or less.');
    expect(refusedWords("width", 0.01, SCALE)).toBe(`Type a width of 1'-0 7/8" or more.`);
  });

  it("tells him through the app's message, and the red shows", () => {
    const source = readFileSync("src/sheet/wall-command.ts", "utf8");
    expect(source).toContain('showStatus.peek()?.(words, "error")');
    const css = readFileSync("src/styles/walls.css", "utf8");
    // #app .arg-pill input sets the ink, so the refused colour needs #app too.
    expect(css).toContain("#app .arg-pill input.is-refused");
    expect(css).toContain(".arg-pill:has(> input.is-refused)");
  });
});

describe("Add note with an empty last note (UI audit 41)", () => {
  it("puts the caret in the empty note instead of making a second blank, as Enter does", () => {
    const source = readFileSync("src/sheet/notes-list-bind.ts", "utf8");
    const click = source.slice(source.indexOf('closest("[data-nl-add]")'), source.indexOf('closest("[data-nl-add]")') + 500);
    expect(click).toMatch(/value\.trim\(\) === ""/);
    expect(click.indexOf("focusNoteRow(blank)")).toBeLessThan(click.indexOf(".add()"));
  });
});

describe("a length under an inch past the foot (UI audit 41)", () => {
  it(`reads 1'-0 7/8", as the Drawing Scale label does, and types back to the same length`, () => {
    const paper = 12.875 * SCALE;
    expect(formatSpan(paper, SCALE)).toBe(`1'-0 7/8"`);
    expect(formatSpan(0.5 * SCALE, SCALE)).toBe(`0'-0 1/2"`);
    expect(formatSpan(150 * SCALE, SCALE)).toBe(`12'-6"`);
    expect(parseTypedLength(formatSpan(paper, SCALE), SCALE)).toBeCloseTo(paper, 9);
  });
});
