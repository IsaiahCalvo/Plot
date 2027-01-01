// The desk drew no part spots (KAL-709, from the app walk of Black Horse Pike): the roof plan printed eight donor
// antennas while the desk showed a bare aerial and said "Blocks: None yet". It now draws them as Issue does.
import { describe, expect, it } from "vitest";
import { openJob } from "../src/agent/session.ts";
import { pageSources } from "../src/document/page-sources.ts";
import { renderPartSpotLayerHtml } from "../src/sheet/desk-part-spots.ts";
import { boosterJob } from "./rebuild-gaps-169-job.ts";

describe("part spots on the desk", () => {
  it("draws each placed part with its dot, beam, tag and aim, and the page card counts it", async () => {
    await boosterJob(async (ok, root) => {
      await ok("device", "add", "B", "--block", "BDA", "--sheet", "B01", "--at", "4,4");
      await ok("sheet", "add", "B", "--section", "B", "--name", "Roof Plan", "--floor", "R");
      await ok("device", "part", "B", "WP-1-01", "DON", "--sheet", "B02", "--at", "13,10", "--aim", "east");
      const doc = openJob(root, "B").document;
      const sheets = doc.sections.flatMap((section) => section.sheets);
      const roof = sheets.find((sheet) => sheet.id === "B2")!;
      const html = renderPartSpotLayerHtml({ document: doc, sheet: roof, pxPerIn: 96 });
      expect(html).toContain("data-part-spot=");
      expect(html).toContain(">EXT-1</text>");
      expect(html).toContain(">E</text>");
      expect(html).toContain("<polygon");
      // The B01 plan holds the Block, not a part spot.
      expect(renderPartSpotLayerHtml({ document: doc, sheet: sheets.find((sheet) => sheet.id === "B1")!, pxPerIn: 96 })).toBe("");
      expect(pageSources(doc, roof).from).toContainEqual({ label: "Parts", words: "1 part of Blocks on other Pages" });
    });
  });
});
