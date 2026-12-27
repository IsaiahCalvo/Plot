import { describe, expect, it } from "vitest";
import { newProjectDocument } from "../src/document/new-project.ts";
import { FIT_SPECS, clampedDrawingTitle, drawingTitleClipIn, drawingTitleLineLimit, fittedStyle, titleFieldFit } from "../src/document/title-block-fit.ts";
import { widthIn, lineIn, PX, TB_CSS } from "../src/document/print-title-block-css.ts";
import { titleBlockPrintLayout, type TitleBlockPrintValues } from "../src/document/print-title-block-layout.ts";
import { PROJECT_TITLE_HEIGHT_IN, STRIP_HEIGHT_IN } from "../src/sheet/title-block-layout.ts";
import { titleStripHtml } from "../src/sheet/title-block.ts";
import { PLACE_NOTE_MS, flashPlaceNote, missesPlanFrame, renderPlacingStackHtml, setPlacing } from "../src/shell/place-bar.ts";
import { splitSlots } from "../src/shell/paint-slots.ts";
import { renderSchedulesListHtml } from "../src/sheet/schedule-ui.ts";
import { createBackupWriter } from "../src/demo/demo-backups.ts";
import { readStyle } from "./styles.ts";

/** Bughunt 3's leftovers (docs/ui/build-v4/BUGHUNT-3.md, findings 6 to 9). */

const LONG = `2ND FLOOR — ÜBER ${Array.from({ length: 14 }, () => "CORRIDOR").join(" ")}`;

function printValues(drawingTitle: string): TitleBlockPrintValues {
  return {
    systemsDescription: "Security", sheetInSet: "1 of 1", drawingSize: "Arch D", drawingNumber: "B01", drawingScale: "NTS",
    projectName: "Maple", site: "", address: "", drawingTitle, forRecord: false, revisions: [],
    companyAddress: "", companyPhone: "", companySite: "", legalLine: "",
  };
}

describe("finding 6: a long Sheet title keeps its box", () => {
  it("prints a long title on two lines at most, the last ending in …, each inside its box", () => {
    expect(titleFieldFit("drawingTitle", LONG).overflows).toBe(true);
    const lines = clampedDrawingTitle(LONG).split("\n");
    expect(lines).toHaveLength(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
    const style = fittedStyle("drawingTitle", LONG);
    for (const line of lines) expect(widthIn(line, style)).toBeLessThanOrEqual(FIT_SPECS.drawingTitle.widthIn);
  });

  it("leaves a title that fits alone, and cuts one word wider than the box", () => {
    expect(clampedDrawingTitle("FIRST FLOOR")).toBe("FIRST FLOOR");
    expect(drawingTitleLineLimit("FIRST FLOOR")).toBe(1);
    const word = "Ü".repeat(140);
    const cut = clampedDrawingTitle(word);
    expect(cut.endsWith("…")).toBe(true);
    expect(widthIn(cut, fittedStyle("drawingTitle", word))).toBeLessThanOrEqual(FIT_SPECS.drawingTitle.widthIn);
  });

  it("never prints the title below its box in the PDF", () => {
    const layout = titleBlockPrintLayout(printValues(LONG));
    const style = fittedStyle("drawingTitle", LONG);
    const title = layout.texts.filter((text) => text.baseline > STRIP_HEIGHT_IN - PROJECT_TITLE_HEIGHT_IN && text.sizePt === style.sizePt);
    expect(title.map((text) => text.text)).toEqual(clampedDrawingTitle(LONG).split("\n"));
    // The last line's descenders stay above the strip's bottom rule.
    expect(Math.max(...title.map((text) => text.baseline)) + (style.sizePt * 0.212) / 72).toBeLessThan(STRIP_HEIGHT_IN - PX);
  });

  it("clamps the screen's title to the same lines, hiding what is under them", () => {
    const doc = newProjectDocument({ name: "Maple" });
    const b1 = doc.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;
    const sheet = { ...b1, titleBlock: { ...b1.titleBlock, drawingTitle: LONG } };
    const html = titleStripHtml({ sheet, document: doc });
    expect(html).toMatch(/class="proj-title is-cut"[^>]*-webkit-line-clamp:2/);
    // A title that fits is never clipped (design spec §6, item 34).
    expect(titleStripHtml({ sheet: b1, document: doc })).toMatch(/class="proj-title" data-field="drawingTitle">/);
    const style = fittedStyle("drawingTitle", LONG);
    const kept = PX + TB_CSS.titlePad.top + 2 * lineIn(style);
    expect(drawingTitleClipIn(LONG)).toBeCloseTo(PROJECT_TITLE_HEIGHT_IN - kept, 6);
    const css = readStyle("title-block");
    const ruleOf = (selector: string) => css.slice(css.indexOf(`${selector} {`), css.indexOf("}", css.indexOf(`${selector} {`)));
    expect(ruleOf(".proj-title")).toContain("height: var(--tb-title-h)");
    expect(ruleOf(".proj-title")).not.toContain("overflow");
    expect(ruleOf(".proj-title.is-cut")).toContain("overflow: hidden");
    expect(ruleOf(".proj-title.is-cut")).toContain("clip-path: inset(0 0 var(--tb-title-clip, 0) 0)");
  });
});

describe("finding 7: a click off the plan frame while placing says so", () => {
  const sheetOf = (doc: ReturnType<typeof newProjectDocument>) => doc.sections.flatMap((section) => section.sheets).find((item) => item.id === "B1")!;

  it("shows the note in the prompt's own slot, then the prompt again", () => {
    const doc = newProjectDocument({ name: "Loop" });
    setPlacing(doc, sheetOf(doc), "block-c");
    const before = splitSlots(renderPlacingStackHtml());
    flashPlaceNote("Click inside the plan frame");
    const during = splitSlots(renderPlacingStackHtml());
    expect(during.slots.get("place-prompt")).toContain("Click inside the plan frame");
    // Only the slot changes, so the bar patches in place.
    expect(during.skeleton).toBe(before.skeleton);
    flashPlaceNote("Click inside the plan frame", performance.now() - PLACE_NOTE_MS - 1);
    expect(splitSlots(renderPlacingStackHtml()).slots.get("place-prompt")).toContain("C-1-01");
    setPlacing(null, null, null);
  });

  it("counts a press on the paper or desk, not on the plan frame or a control", () => {
    const at = (inside: Record<string, boolean>) =>
      ({ closest: (selector: string) => (Object.entries(inside).some(([key, on]) => on && selector.includes(key)) ? {} : null) }) as unknown as Element;
    expect(missesPlanFrame(at({ '[data-desk="sheet"]': true }))).toBe(true);
    expect(missesPlanFrame(at({ '[data-desk="sheet"]': true, "[data-viewport]": true }))).toBe(false);
    expect(missesPlanFrame(at({ '[data-desk="sheet"]': true, button: true }))).toBe(false);
    expect(missesPlanFrame(at({}))).toBe(false);
  });
});

describe("finding 8: the test site's backup copy waits for idle", () => {
  function memoryStorage() {
    const data = new Map<string, string>();
    let writes = 0;
    const storage = {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes += 1;
        data.set(key, value);
      },
      removeItem: (key: string) => void data.delete(key),
    } as unknown as Storage;
    return { storage, writes: () => writes };
  }

  it("writes nothing on the save, then every noted backup in one write when idle", () => {
    const mem = memoryStorage();
    const queue: (() => void)[] = [];
    const writer = createBackupWriter({ storageKey: () => "b", kept: 3, storage: () => mem.storage, schedule: (run) => void queue.push(run) });
    const doc = newProjectDocument({ name: "Backups" });
    for (let i = 0; i < 5; i += 1) writer.keep("Job/Job.plt", doc, new Date(Date.UTC(2026, 9, 3, 0, 0, i)));
    expect(mem.writes()).toBe(0);
    expect(writer.waiting).toBe(3);
    expect(queue).toHaveLength(1);
    queue.shift()!();
    expect(mem.writes()).toBe(1);
    const kept = writer.read()["Job/Job.plt"]!;
    expect(kept.map((item) => item.savedAt)).toEqual(["2026-10-03T00:00:04.000Z", "2026-10-03T00:00:03.000Z", "2026-10-03T00:00:02.000Z"]);
  });

  it("writes what is waiting before anyone reads the backups", () => {
    const mem = memoryStorage();
    const writer = createBackupWriter({ storageKey: () => "b", kept: 3, storage: () => mem.storage, schedule: () => {} });
    writer.keep("Job/Job.plt", newProjectDocument({ name: "Backups" }));
    expect(writer.read()["Job/Job.plt"]).toHaveLength(1);
    expect(writer.waiting).toBe(0);
  });
});

describe("finding 9: the door schedule card never reads as Wi-Fi", () => {
  it("names it Access Control Point Schedule with card readers under it", () => {
    const html = renderSchedulesListHtml({ document: newProjectDocument({ name: "Doors" }), open: null });
    expect(html).toContain("Access Control Point Schedule");
    expect(html).toContain("Card readers · 0 doors");
    expect(html).not.toMatch(/>Access Point Schedule</);
  });
});
