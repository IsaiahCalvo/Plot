import { describe, expect, it } from "vitest";
import { keepRightToLeft, linePieces } from "../src/document/line-breaks.ts";
import { wrapShapeText } from "../src/document/print-text.ts";

const cut = (words: string): string => linePieces(words).join("|");

describe("where a line may end", () => {
  // Every row as Chrome breaks it (a box one pixel wide, Arial).
  it.each([
    ["wall-mounted", "wall-|mounted"], ["C-1-01", "C-|1-|01"], ["8'-0\" AFF", "8'-0\" |AFF"], ["a -5", "a |-5"], ["1-1/2\"", "1-|1/2\""],
    ["9:30–10:00", "9:30–|10:00"], ["a—b", "a|—|b"], ["REX (N.O.)", "REX |(N.O.)"], ["and/or", "and/or"], ["foo(bar)", "foo(bar)"],
    ["(8)CAT6", "(8)CAT6"], ["why?so", "why?|so"], ["wait…then", "wait…|then"], ["a‑b", "a‑b"], ["file_name-v2.pdf", "file_name-|v2.pdf"],
    ["高さ2.4m", "高|さ|2.4m"], ["カメラ、壁。付け", "カ|メ|ラ、|壁。|付|け"], ["「壁」付", "「壁」|付"], ["한국어 텍스트", "한|국|어 |텍|스|트"],
    ["👍🏽x", "👍🏽|x"], ["👨‍👩‍👧", "👨‍👩‍👧"], ["🇯🇵🇺🇸", "🇯🇵|🇺🇸"], ["50°F-70°F", "50°F-|70°F"],
  ])("%s", (words, pieces) => {
    expect(cut(words)).toBe(pieces);
  });

  it("puts a hyphened word on the line the desk shows it on", () => {
    expect(wrapShapeText("New wall-mounted camera", 0.7, 9.75, true)).toEqual(["New wall-", "mounted", "camera"]);
  });

  it("keeps every letter, in order", () => {
    const words = " a  b\t高さ2.4m – x-y (z) — ก่อนหน้า ";
    expect(linePieces(words).join("")).toBe(words);
  });
});

describe("a line cut from Hebrew or Arabic", () => {
  it("says which way the words run on before and after it", () => {
    expect(keepRightToLeft(["מצלמה,", "2.4 מ'"], "מצלמה, 2.4 מ'")).toEqual(["מצלמה,\u200f", "\u200f2.4 מ'"]);
  });
  it("leaves a line of its own, Latin beside it and every other script alone", () => {
    expect(keepRightToLeft(["מצלמה,", "Camera"], "מצלמה,\nCamera")).toEqual(["מצלמה,", "Camera"]);
    expect(keepRightToLeft(["wall-", "mount"], "wall-mount")).toEqual(["wall-", "mount"]);
  });
});
