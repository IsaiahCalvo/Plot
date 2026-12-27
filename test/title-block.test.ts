import { describe, expect, it } from "vitest";
import { applyAction, createProject } from "../src/document/index.ts";
import { titleBlockEditFields, titleStripHtml } from "../src/sheet/title-block.ts";
import { titleBlockCameraPolicy } from "../src/sheet/title-block-camera.ts";
import { STRIP_FIELD_ORDER, fieldSpec, revisionFieldName } from "../src/sheet/title-block-layout.ts";
import { collapseToSingleLine, overflowLineCount, overflowSentence } from "../src/sheet/title-block-fields.ts";
import { readStyle } from "./styles.ts";

function sheetWithTitleBlock() {
  const document = applyAction({
    document: createProject({ name: "Boogie Bakery" }),
    action: { type: "createSheet", section: "B", name: "Sheet B1" },
  });
  const sheet = document.sections[1]?.sheets[0];
  expect(sheet).toBeTruthy();
  return { document, sheet: sheet! };
}

describe("title strip", () => {
  it("renders the designed two-panel HTML, not stacked labeled boxes", () => {
    const { document, sheet } = sheetWithTitleBlock();
    const html = titleStripHtml({ sheet, document });
    expect(html).toContain('class="tb-main"');
    expect(html).toContain('class="tb-brand"');
    expect(html).toContain('class="tb-project"');
    expect(html).toContain("EASTERN DATACOMM, LLC");
    expect(html).toContain("REVISION");
    // The words are HTML; the lines layer at the printed weights (2026-10-04) and a floor plan's north arrow (KAL-1019) are SVG.
    const words = html.replace(/<svg class="tb-(lines|north)"[\s\S]*?<\/svg>/g, "");
    expect(words).not.toContain("<svg");
    expect(words).not.toContain("<text");
    expect(html).not.toMatch(/labelText|Project<\/text>/);
    expect(html).not.toContain(">Project<");
    expect(html).not.toContain(">Address<");
    expect(html).not.toContain(">Legal<");
  });

  it("keeps the prototype title-block CSS contract on the desk", () => {
    const css = readStyle("title-block");
    expect(css).toContain(".tb-inner");
    expect(css).toContain("border-radius: 0.25in");
    expect(css).toContain("flex: 0 0 4.05in");
    expect(css).toContain("grid-template-columns: 8% 20% 60% 12%");
  });

  it("marks every field it prints, so editing has something to attach to", () => {
    const { document, sheet } = sheetWithTitleBlock();
    const html = titleStripHtml({ sheet, document });
    for (const spec of STRIP_FIELD_ORDER) {
      expect(html, spec.label).toContain(`data-field="${spec.name}"`);
    }
    expect(html).toContain(`data-field="${revisionFieldName(0, "description")}"`);
    for (const readOnly of ["sheetInSet", "drawingNumber", "drawingSize", "drawingScale"]) {
      expect(html, readOnly).toContain(`data-field="${readOnly}" data-tb-readonly`);
    }
  });

  it("prints the same text in both states, so entering the mode has nothing to redraw", () => {
    const { document, sheet } = sheetWithTitleBlock();
    const painted = titleStripHtml({ sheet, document });
    // The painted strip takes no editing flag at all: one argument list, one
    // output. Whatever entering the mode does, it cannot reformat this.
    expect(titleStripHtml({ sheet, document })).toBe(painted);
    const edit = titleBlockEditFields({ sheet, document });
    // TB-4: version 1 painted a second, differently typed copy of every value
    // over the top. What is left is a bridge that carries values and no type.
    expect(edit).not.toMatch(/0\.14in|font|class="(?!tb-commit)/);
    for (const element of edit.matchAll(/<(input|button)[^>]*>/g)) {
      expect(element[0]).toContain('class="tb-commit"');
      expect(element[0]).toContain('tabindex="-1"');
    }
  });

  it("holds the camera when the title block takes and loses focus", () => {
    expect(titleBlockCameraPolicy()).toBe("hold");
  });

  it("dresses the active field only, and never by changing its box", () => {
    const css = readStyle("title-block");
    // TB-6 and TB-9: no hidden print text and nothing that shortens a value.
    expect(css).not.toContain("visibility: hidden");
    expect(css).not.toContain("text-overflow: ellipsis");
    // The wrap rule and the layer promotion are unconditional. Under
    // `.is-editing` they would themselves be a difference between the states.
    const unconditional = css.slice(css.indexOf(".title-strip [data-field] {"));
    expect(unconditional).toMatch(/^\.title-strip \[data-field\] \{[^}]*white-space: pre-wrap/);
    expect(unconditional).toMatch(/^\.title-strip \[data-field\] \{[^}]*will-change: transform/);
    // The affordance is an inset shadow, which paints inside the box it already
    // has, and its width is divided by the zoom so it holds at Fit sheet.
    expect(css).toMatch(/is-editing \[data-field\]:focus \{[^}]*box-shadow: inset 0 calc\(-[\d.]+px \/ var\(--desk-zoom/);
    expect(css).not.toMatch(/is-editing[^{]*\{[^}]*(margin|padding|font-size|border-width):/);
  });
});

describe("title block field helpers", () => {
  it("counts the lines that will not print and says so in one sentence", () => {
    expect(overflowLineCount({ over: 0, lineHeight: 12 })).toBe(0);
    expect(overflowLineCount({ over: 0.4, lineHeight: 12 })).toBe(0);
    expect(overflowLineCount({ over: 13, lineHeight: 12 })).toBe(2);
    expect(overflowSentence("Systems Description", 1)).toBe(
      "Systems Description is 1 line over its box and gets cut off when issued.",
    );
    expect(overflowSentence("Address", 3)).toBe("Address is 3 lines over its box and gets cut off when issued.");
  });

  it("takes a pasted paragraph into a single-line field as one line", () => {
    expect(collapseToSingleLine(" 5 Brophy Lane\r\nWoodland Park,\tNJ  07424 ")).toBe("5 Brophy Lane Woodland Park, NJ 07424");
  });

  it("knows which fields wrap and which are the drawing's own computed facts", () => {
    expect(fieldSpec("systemsDescription")?.wraps).toBe(true);
    expect(fieldSpec("drawingTitle")?.wraps).toBe(false);
    expect(fieldSpec("drawingNumber")?.kind).toBe("readonly");
    expect(fieldSpec("forRecord")?.kind).toBe("flag");
    expect(fieldSpec("nonesuch")).toBeNull();
  });
});
