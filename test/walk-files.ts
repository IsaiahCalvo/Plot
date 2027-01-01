import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

/**
 * The test files that drive a real browser (a Vite dev server and Chromium each). They run in their
 * own group after the rest, two at a time: four at once beside the plain tests overloaded GitHub's
 * four-core runner, and checks timed out at random (PR 912). A file is a walk when it, or a local
 * helper it imports, starts Chromium or uses Playwright.
 */
const BROWSER = /launchChromium\(|chromium\.launch\(|from "playwright"/;

export function walkFiles(root: string): string[] {
  const dir = path.join(root, "test");
  const read = (file: string): string => {
    try {
      return readFileSync(path.join(dir, file), "utf8");
    } catch {
      return "";
    }
  };
  return readdirSync(dir)
    .filter((file) => file.endsWith(".test.ts"))
    .filter((file) => {
      const text = read(file);
      if (BROWSER.test(text)) return true;
      const helpers = [...text.matchAll(/from "\.\/([\w-]+\.ts)"/g)].map((match) => match[1]!);
      return helpers.some((helper) => BROWSER.test(read(helper)));
    })
    .map((file) => `test/${file}`)
    .sort();
}
