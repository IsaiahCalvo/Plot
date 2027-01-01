import { describe, expect, it } from "vitest";
import { markNew } from "../src/sheet/page-state-view.ts";

const row = (y: number, words: string) => `<text x="1" y="${y}">${words}</text><line x1="0" y1="${y + 0.1}" x2="5" y2="${y + 0.1}"/>`;

describe("Compare's red marks (control sweep 3)", () => {
  it("lights only the new row when a row added above moves the rest down", () => {
    const locked = `<svg>${row(1, "A01 Cover")}${row(2, "B01 Floor 1")}${row(3, "C01 Riser")}</svg>`;
    const live = `<svg>${row(1, "A01 Cover")}${row(2, "A04 Notes")}${row(3, "B01 Floor 1")}${row(4, "C01 Riser")}</svg>`;
    const got = markNew(live, locked);
    expect(got.svg.match(/data-cmp-new/g)?.length).toBe(2);
    expect(got.svg).toContain(`<text data-cmp-new x="1" y="2">A04 Notes</text>`);
    expect(got.gone).toBe(0);
  });

  it("still lights changed words and counts what went away", () => {
    const got = markNew(`<svg>${row(1, "A01 Cover sheet")}</svg>`, `<svg>${row(1, "A01 Cover")}${row(2, "B01 Floor 1")}</svg>`);
    expect(got.svg).toContain(`<text data-cmp-new x="1" y="1">A01 Cover sheet</text>`);
    expect(got.added).toBe(1);
    expect(got.gone).toBe(3);
  });
});
