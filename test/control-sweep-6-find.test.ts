import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PlotDocument } from "../src/document/model.ts";
import { findItemCommands } from "../src/shell/find-commands.ts";
import { closetsOf } from "../src/document/links/types.ts";

/**
 * Control sweep 6: Search lists a closet as "IDF 1 (110)", but typing those
 * words found nothing; only the bare name did. The row's own words, and the
 * room number, find it now.
 */
let school: PlotDocument;
beforeAll(async () => {
  const { sampleSchool } = await import("../scripts/demo/make-site-jobs.ts");
  school = sampleSchool(readFileSync("scripts/demo/demo-floor-plan.pdf"), readFileSync("scripts/demo/demo-aerial.png"));
}, 120000);

describe("Search finds a closet by the words its row shows", () => {
  const moves = { showDevice: () => undefined, showCloset: () => undefined };
  const closets = (query: string) => findItemCommands(school, query, moves).filter((hit) => hit.command.id.startsWith("find:closet:"));

  it("lists IDF 1 (110) when its row's words are typed whole", () => {
    const idf = closetsOf(school).find((closet) => closet.name === "IDF 1")!;
    const label = `${idf.name}${idf.room ? ` (${idf.room})` : ""}`;
    const hits = closets(label);
    expect(hits[0]!.command.label).toBe(label);
    expect(hits[0]!.score).toBe(95);
  });

  it("lists a closet by its room number", () => {
    const mdf = closetsOf(school).find((closet) => closet.name === "MDF")!;
    expect(mdf.room).toBeTruthy();
    expect(closets(mdf.room!).map((hit) => hit.command.id)).toContain(`find:closet:${mdf.id}`);
  });

  it("still finds the MDF by its bare name, first", () => {
    expect(closets("mdf")[0]!.score).toBe(95);
  });
});
