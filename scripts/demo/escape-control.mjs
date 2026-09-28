// The artifact host refuses text files that carry raw control bytes. pdf.js's
// worker has one ESC inside a string literal; writing it as \x1b is the same string.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const dir = process.argv[2] ?? "dist-demo/assets";
for (const name of readdirSync(dir).filter((f) => /\.(m?js|css)$/.test(f))) {
  const file = path.join(dir, name);
  const text = readFileSync(file, "utf8");
  const fixed = text.replace(/\x1b/g, "\\x1b");
  if (fixed !== text) {
    writeFileSync(file, fixed);
    console.log("escaped control bytes in", name);
  }
}
