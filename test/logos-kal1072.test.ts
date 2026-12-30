import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { exportMenuHtml } from "../src/shell/head-menus.ts";
import { homeImportBodyHtml } from "../src/shell/home-import.ts";
import { icon, renderIconSpriteHtml } from "../src/shell/icons.ts";
import { accountRowsHtml } from "../src/suite/connected-services.ts";
import { SUITE_LOGOS } from "../src/shell/suite-icons.ts";

/** The logo each row of a menu draws, by the row's words. */
const logosByRow = (html: string): Record<string, string | undefined> =>
  Object.fromEntries([...html.matchAll(/data-export-format="[^"]+"[^>]*>(.*?)<span>([^<]+)<\/span>/g)].map((row) => [row[2]!, /data-logo="(\w+)"/.exec(row[1]!)?.[1]]));

describe("KAL-1072: an app, a maker and a kind of file each wear their own logo", () => {
  it("in Export…", () => {
    expect(logosByRow(exportMenuHtml(true))).toMatchObject({
      "Send to Survey": "surveyApp",
      "Send to Walkthru": "walkthruApp",
      "Export PDF…": "filePdf",
      "Export PowerPoint (.pptx)": "powerPoint",
      "Export Excel (.xlsx)": "excel",
      "Export Visio (.vsdx)": "visio",
      "Export CAD (.dxf)": "fileCad",
      "Save to Google Drive…": "googleDrive",
      "Sync Excel workbook": "excel",
      "Print…": undefined,
    });
  });

  it("in New / Import", () => {
    const html = homeImportBodyHtml({ storageOnly: false, google: true, googleConnected: true, microsoftConnected: true, apps: ["survey", "walkthru"] });
    for (const [attr, logo] of [["data-home-microsoft", "oneDrive"], ["data-home-google", "googleDrive"], ['data-home-app="survey"', "surveyApp"], ['data-home-app="walkthru"', "walkthruApp"]] as const) {
      const row = html.slice(html.indexOf(attr));
      expect(/data-logo="(\w+)"/.exec(row)?.[1], attr).toBe(logo);
    }
  });

  it("in Connected services", () => {
    const row = { status: "Not linked", action: null, blocked: false };
    const html = accountRowsHtml([{ id: "microsoft", name: "Microsoft", ...row }, { id: "google", name: "Google", ...row }] as never);
    expect([...html.matchAll(/data-logo="(\w+)"/g)].map((m) => m[1])).toEqual(["microsoft", "google"]);
  });

  it("draws another maker's logo as a picture, and our own marks in the theme's ink", () => {
    const sprite = renderIconSpriteHtml();
    for (const [name, logo] of Object.entries(SUITE_LOGOS)) {
      const html = icon(name as never, 14);
      if ("src" in logo) expect(html, name).toMatch(/^<img [^>]*src="data:image\/(svg\+xml|png)/);
      else {
        expect(html, name).toContain(`href="#ic-${name}"`);
        expect(sprite, name).toContain(`id="ic-${name}"`);
      }
      expect(html, name).toContain("width:16px;height:16px");
    }
  });

  it("no file in src types a maker's logo by hand", () => {
    const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((file) => file.endsWith(".ts") && !file.includes("vendor"));
    for (const file of files) expect(readFileSync(`src/${file}`, "utf8"), file).not.toMatch(/#f25022|#4285f4|#fbbc05/i);
  });
});
