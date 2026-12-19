import { describe, expect, it } from "vitest";
import { orderAbbreviations } from "../src/document/abbreviations.ts";
import { applyFrontEdit, defaultFrontMatter, parseFrontMatter } from "../src/document/front-matter.ts";

const list = [
  { code: "IDF", meaning: "Intermediate Distribution Frame" },
  { code: "ACP", meaning: "Access Control Panel" },
  { code: "REX", meaning: "Request to Exit" },
  { code: "CR", meaning: "Card Reader" },
];
const codes = (order: Parameters<typeof orderAbbreviations>[1]): string => orderAbbreviations(list, order).map((item) => item.code).join(" ");

describe("Abbreviations order (Isaiah, 2026-10-21)", () => {
  it("lists A to Z, Z to A, or his own order", () => {
    expect(codes(undefined)).toBe("ACP CR IDF REX");
    expect(codes("za")).toBe("REX IDF CR ACP");
    expect(codes(["REX", "acp"])).toBe("REX ACP CR IDF");
  });

  it("saves the order, and A to Z clears it", () => {
    const front = applyFrontEdit(defaultFrontMatter(), { field: "abbreviationOrder", order: ["REX", "ACP", "rex", " "] });
    expect(front.abbreviationOrder).toEqual(["REX", "ACP"]);
    expect(parseFrontMatter(JSON.parse(JSON.stringify(front)))?.abbreviationOrder).toEqual(["REX", "ACP"]);
    expect(applyFrontEdit(front, { field: "abbreviationOrder", order: "za" }).abbreviationOrder).toBe("za");
    expect("abbreviationOrder" in applyFrontEdit(front, { field: "abbreviationOrder", order: "az" })).toBe(false);
    expect(parseFrontMatter({ abbreviationOrder: "nope" })?.abbreviationOrder).toBeUndefined();
  });
});
