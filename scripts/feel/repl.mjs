// A Playwright page held open behind a tiny HTTP server: POST a JS function
// body (args: page, ctx) and get its JSON result back. Far faster for a
// hands-on look than one script per step.
//   node scripts/feel/repl.mjs <url> [port]
import http from "node:http";
import { chromium } from "playwright";

const [url, port = "5198"] = process.argv.slice(2);
const browser = await chromium.launch({ executablePath: process.env.PLOT_CHROMIUM ?? "/opt/pw-browsers/chromium" });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const ctx = { errors: [] };
page.on("pageerror", (e) => ctx.errors.push(e.message));
await page.goto(url, { timeout: 180000 });
http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      try {
        const fn = new Function("page", "ctx", `return (async () => { ${body} })()`);
        const out = await fn(page, ctx);
        res.end(JSON.stringify(out ?? null, null, 1));
      } catch (error) {
        res.end(`ERROR ${error?.stack ?? error}`);
      }
    });
  })
  .listen(Number(port), "127.0.0.1", () => console.log("repl on", port));
