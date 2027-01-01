import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { openingWords } from "../src/shell/job-opening.ts";

// KAL-999: the rails and tabs stand in the first frame, drawn from how they last
// looked, until the real ones are up. The script is Survey's, byte for byte (its
// tests/railPaint.test.mjs covers what it does): change it in Survey first, copy
// it here, then update the sum.
const read = (path: string): string => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

function pageFor(search: string, session: string | null): string | undefined {
  const marks: Record<string, string> = {};
  const location = { search, pathname: "/", hash: "" };
  const sessionStorage = { getItem: () => session };
  runInNewContext(read("public/boot-page.js"), {
    URLSearchParams,
    location,
    sessionStorage,
    window: { location, sessionStorage },
    document: { addEventListener: () => {}, documentElement: { setAttribute: (name: string, value: string) => { marks[name] = value; } } },
  });
  return marks["data-boot-page"];
}

describe("the rails on the first frame", () => {
  it("carries Survey's script unchanged", () => {
    expect(createHash("sha256").update(read("public/rail-paint.js")).digest("hex")).toBe("4ef1875a33432241a69988e5b7983b3a593d4b9a089bbb0e52848148118f1c09");
  });

  it("loads it in the head, after the gate and the script that names the screen", () => {
    const html = read("site.html");
    const tag = html.indexOf('src="/rail-paint.js"');
    expect(html.indexOf("/boot-page.js")).toBeGreaterThan(html.indexOf("/phone-gate.js"));
    expect(tag).toBeGreaterThan(html.indexOf("/boot-page.js"));
    expect(tag).toBeLessThan(html.indexOf("</head>"));
    const regions = JSON.parse(/data-regions='([^']+)'/.exec(html.slice(tag))![1]!) as Array<{ page: string; only?: boolean }>;
    expect(regions.filter((each) => each.only).map((each) => each.page)).toEqual(["home", "doc"]);
  });

  it("draws a job's rails when a job reopens, and Home's when none does", () => {
    expect(pageFor("", null)).toBe("home");
    expect(pageFor("", "not json")).toBeUndefined();
    expect(pageFor("", JSON.stringify({ openPath: "Campus/North.plt" }))).toBe("doc");
    expect(pageFor("?plot=Campus/North.plt", null)).toBe("doc");
  });

  it("names the job while it opens", () => {
    expect(openingWords("Campus/North Hall.plt")).toBe("Opening North Hall…");
    expect(openingWords("")).toBe("Opening…");
  });
});
