// Plot used the way people really use it: Back, a press in the middle of typing, no room left, a part that won't load,
// Undo in a hurry, the same job opened again and again. Each line is a fault found once by hand (KAL-1016).
import { listed, runAction } from "./actions.mjs";
import { share, sleep } from "./kit.mjs";

/** An 8 by 6 photo with a GPS place in it, turned, as a phone makes them. */
const placed = async () => {
  const { default: sharp } = await import("sharp");
  const plain = sharp({ create: { width: 640, height: 480, channels: 3, background: "#ddd" } });
  return plain.withExif({ IFD0: { Make: "TestCam" }, IFD3: { GPSLatitudeRef: "N", GPSLatitude: "37/1 46/1 2949/100", GPSLongitudeRef: "W", GPSLongitude: "122/1 25/1 98/10" } }).jpeg().toBuffer();
};

export async function odd(bench, check) {
  const w = await bench.window();
  const { page } = w;
  await w.open();
  const arm = (tool) => page.evaluate((name) => document.querySelector(`[data-desk-tool="${name}"]`)?.click(), tool);
  const words = async () => JSON.stringify(await w.job());
  const until = async (is, tries = 40) => { for (let i = 0; i < tries; i += 1) { if (await is()) return true; await sleep(100); } return false; };
  const drawn = async () => (await w.job()).sections.flatMap((section) => section.sheets.flatMap((sheet) => sheet.shapes ?? []));
  const shapes = async () => (await drawn()).length;
  const box = async (x, y, fast = false) => {
    await arm("rectangle");
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y + 40, { steps: fast ? 1 : 4 }); await page.mouse.up();
  };
  const reopen = async () => { await page.reload(); await page.waitForSelector(".app.has-project", { timeout: 30_000 }); await sleep(1500); };

  await check("Odd use", "The browser's Back shuts the open window and keeps the job", async () => {
    await page.keyboard.press("Control+/");
    if (!(await until(() => page.locator("[role=dialog]:visible").count()))) return { score: 0, note: "the window did not open" };
    await page.goBack().catch(() => {});
    await sleep(600);
    return share(2, [...((await page.locator("[role=dialog]:visible").count()) ? ["still open"] : []), ...((await page.locator(".app.has-project").count()) ? [] : ["left the job"])]);
  });

  await check("Odd use", "A press on the plan keeps what a side field holds", async () => {
    await arm("select");
    const spot = await page.evaluate(() => {
      const all = [...document.querySelectorAll("[data-desk] .device-mark[data-device-id]")].map((e) => e.getBoundingClientRect());
      const one = all.find((r) => r.width && r.x > 80 && r.right < 1050 && r.y > 100 && r.bottom < 780);
      return one ? [one.x + one.width / 2, one.y + one.height / 2] : null;
    });
    if (!spot) return { score: 0, note: "no device in view" };
    await page.mouse.click(...spot);
    await sleep(400);
    const field = page.locator('[data-props] input[type="text"]:visible, .props-panel input[type="text"]:visible, .selection-panel input:not([type]):visible, .selection-panel input[type="text"]:visible');
    if (!(await field.count())) return { score: 0, note: "no field in the side panel" };
    const at = field.nth(Math.min(1, (await field.count()) - 1));
    await at.click();
    await at.fill("Kept 42");
    await page.mouse.click(300, 760);
    const kept = await until(async () => (await words()).includes("Kept 42"));
    const free = await page.evaluate(() => !document.activeElement?.matches("input"));
    await page.keyboard.press("Control+z");
    return share(2, [...(kept ? [] : ["words lost"]), ...(free ? [] : ["still typing"])]);
  });
  await w.calm();

  await check("Odd use", "A press beside a fresh Text box keeps its words", async () => {
    await arm("text");
    await page.mouse.move(320, 700); await page.mouse.down(); await page.mouse.move(460, 740, { steps: 4 }); await page.mouse.up();
    await sleep(200);
    await page.keyboard.type("Beside me");
    await page.mouse.click(620, 770);
    return until(async () => (await words()).includes("Beside me"));
  });
  await w.calm();

  await check("Odd use", "A quick stroke ends where the hand lifts", async () => {
    await arm("line");
    const before = new Set((await drawn()).map((s) => s.id));
    const cdp = await w.context.newCDPSession(page);
    const mouse = (type, x, y) => cdp.send("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons: type === "mouseReleased" ? 0 : 1, clickCount: 1 });
    await page.mouse.move(700, 640);
    await mouse("mousePressed", 700, 640); await mouse("mouseMoved", 740, 640); await mouse("mouseReleased", 860, 640);
    await sleep(500);
    const drew = await page.evaluate((had) => [...document.querySelectorAll("[data-desk] [data-shape-id]")].filter((e) => !had.includes(e.getAttribute("data-shape-id"))).map((e) => e.getBoundingClientRect()).map((r) => [r.x, r.right]), [...before]);
    const end = Math.max(...drew.flat());
    return { score: drew.length && Math.abs(end - 860) < 14 ? 1 : 0, note: drew.length ? `ends at ${Math.round(end)}, lifted at 860` : "nothing drawn" };
  });
  await w.calm();

  await check("Odd use", "Undo right after a stroke is still undone after a reload", async () => {
    const wrong = [];
    for (let i = 0; i < 3; i += 1) {
      const had = await shapes();
      await box(300 + i * 90, 560, true);
      if (!(await until(async () => (await shapes()) === had + 1, 10)) && i) wrong.push("nothing drawn");
      await sleep(i * 250);
      await page.keyboard.press("Control+z");
      await sleep(400);
      await reopen();
      const now = await shapes();
      if (now !== had) wrong.push(`after ${i * 250} ms: ${now} marks, not ${had}`);
    }
    return share(3, wrong);
  });

  await check("Odd use", "With no room on the computer it says so, and saves once there is room", async () => {
    await page.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      globalThis.__roomBack = () => { IDBObjectStore.prototype.put = put; };
      IDBObjectStore.prototype.put = function (...given) {
        const asked = put.apply(this, given), on = this.transaction;
        Object.defineProperty(on, "error", { configurable: true, get: () => new DOMException("Encountered full disk", "QuotaExceededError") });
        try { on.abort(); } catch { /* it ended already */ }
        return asked;
      };
    });
    const had = await shapes();
    await box(320, 600);
    const said = await until(() => page.evaluate(() => /room|space|full/i.test([...globalThis.__evalToasts, ...[...document.querySelectorAll("[role=alert],[role=status],[role=dialog],[class*=banner]")].map((e) => e.innerText)].join(" "))), 80);
    await page.evaluate(() => globalThis.__roomBack());
    await box(420, 600);
    await sleep(6000);
    await reopen();
    const now = await shapes();
    return share(2, [...(said ? [] : ["no word about room"]), ...(now === had + 2 ? [] : [`${now - had} of 2 marks kept`])]);
  });

  await check("Odd use", "A plan brought in with no room on the computer: it says so, the window keeps the name, and Create works once there is room", async () => {
    const other = await bench.window();
    const { page: p } = other;
    const wrong = [];
    await other.home();
    const files = () => p.locator(".landing-row-title").count();
    const had = await files();
    await p.evaluate(() => {
      const put = IDBObjectStore.prototype.put;
      globalThis.__roomBack = () => { IDBObjectStore.prototype.put = put; };
      IDBObjectStore.prototype.put = () => { throw new DOMException("full disk", "QuotaExceededError"); };
    });
    await p.getByRole("button", { name: "New / Import" }).first().click();
    const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByText("Choose a file").click()]);
    await chooser.setFiles(new URL("../demo/demo-floor-plan.pdf", import.meta.url).pathname);
    const create = p.locator("[role=dialog]").last().getByRole("button", { name: "Create" });
    await create.click(); await sleep(2500);
    if (!(await p.evaluate(() => globalThis.__evalToasts.some((words) => /no room left/.test(words))))) wrong.push("no word about room");
    if (!(await create.isVisible()) || (await p.locator("[role=dialog] input").first().inputValue()) !== "demo-floor-plan") wrong.push("the window did not stay as it was");
    if ((await files()) !== had) wrong.push("a half made file is on Home");
    await p.evaluate(() => globalThis.__roomBack());
    await create.click().catch(() => {});
    await p.getByRole("button", { name: "Fit the page" }).click({ timeout: 15_000 }).catch(() => {});
    if (!(await p.waitForSelector(".app.has-project .underlay-graphic", { state: "attached", timeout: 15_000 }).then(() => true, () => false))) wrong.push("Create doesn't work once there is room");
    await other.shut();
    return share(4, wrong);
  });

  await check("Odd use", "A job made from a floor plan keeps it, however often he presses Undo", async () => {
    const w = await bench.window(), p = w.page;
    await w.home(); const { opened, said } = await w.bring(new URL("../../test/fixtures/titled-plan.jpg", import.meta.url).pathname);
    if (!opened) return share(2, [said, said]);
    const wrong = [], stands = () => p.locator(".underlay-graphic").count();
    if (!(await stands())) wrong.push("no plan on the Page");
    for (let i = 0; i < 6; i += 1) { await p.keyboard.press("Control+z"); await sleep(150); }
    await sleep(800); if (!(await stands())) wrong.push("Undo takes the plan off");
    await w.shut();
    return share(2, wrong);
  });

  await check("Odd use", "A part that won't load is named in plain words, and works the next time", async () => {
    const wrong = [], kinds = ["Export PDF", "PowerPoint", "Visio"];
    await Promise.all(kinds.map(async (kind) => {
      const fresh = await bench.window();
      let cut = false;
      await fresh.context.route(/\/assets\/.*\.js/i, (route) => (cut ? route.abort() : route.continue()));
      await fresh.open();
      cut = true;
      const word = async () => { for (let i = 0; i < 150; i += 1) { const all = await fresh.page.evaluate(() => [...globalThis.__evalToasts, ...[...document.querySelectorAll("[role=alert],[role=status],[role=dialog],[class*=toast]")].filter((e) => e.getClientRects().length).map((e) => e.innerText)].join(" ")); if (/didn't load|offline/i.test(all)) return all; await sleep(100); } return ""; };
      const first = await Promise.race([fresh.save(kind).then(() => "a file went out without it", () => ""), word()]);
      if (!/didn't load|offline/i.test(first)) wrong.push(`${kind}: ${first || "no word"}`);
      cut = false;
      await fresh.calm();
      if (!(await Promise.race([fresh.save(kind).then(() => true, () => false), sleep(75_000).then(() => false)]))) wrong.push(`${kind}: no file the second time`);
      await fresh.shut();
    }));
    return share(kinds.length * 2, wrong);
  });

  await check("Odd use", "A photo leaves its place behind", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const file = join(mkdtempSync(join(tmpdir(), "plot-eval-")), "photo.jpg");
    writeFileSync(file, await placed());
    const other = await bench.window();
    const got = await other.bring(file);
    const left = await other.page.evaluate(() => {
      const text = JSON.stringify(globalThis.__plotSiteJobs());
      const pictures = (text.match(/\/9j\/[A-Za-z0-9+/=]{200,}/g) ?? []).map(atob);
      // The camera's name shows this is the photo itself; 2949/100 is the last number of its place.
      return { n: pictures.filter((raw) => raw.includes("TestCam")).length, gps: pictures.filter((raw) => raw.includes("\x85\x0b\0\0d\0\0\0")).length };
    });
    await other.shut();
    return { score: got.opened && left.n && !left.gps ? 1 : 0, note: `${left.n} pictures, ${left.gps} with a place` };
  });

  await check("Odd use", "A plan scanned on gray paper, an aerial and a black drawing read the same as they came in and after a reload", async () => {
    const { mkdtempSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { PDFDocument, rgb } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    const plan = (paper, ink) => {
      const sheet = pdf.addPage([1296, 864]);
      if (paper < 1) sheet.drawRectangle({ x: 60, y: 60, width: 1100, height: 700, color: rgb(paper, paper, paper) });
      for (let i = 0; i < 12; i += 1) {
        sheet.drawLine({ start: { x: 100 + i * 90, y: 100 }, end: { x: 100 + i * 90, y: 700 }, thickness: 3, color: rgb(ink, ink, ink) });
        sheet.drawLine({ start: { x: 100, y: 100 + i * 50 }, end: { x: 1090, y: 100 + i * 50 }, thickness: 3, color: rgb(ink, ink, ink) });
      }
    };
    plan(0.866, 0.73);
    plan(1, 0);
    const roofs = pdf.addPage([1296, 864]);
    for (let i = 0; i < 24; i += 1) for (let j = 0; j < 16; j += 1) { const t = 0.12 + ((i * 7 + j * 11) % 17) / 26; roofs.drawRectangle({ x: i * 54, y: j * 54, width: 55, height: 55, color: rgb(t, t, t * 0.9) }); }
    const file = join(mkdtempSync(join(tmpdir(), "plot-eval-")), "scan.pdf");
    writeFileSync(file, await pdf.save());
    const other = await bench.window();
    const wrong = [];
    const { opened } = await other.bring(file);
    await other.page.getByRole("button", { name: /^Import all/ }).last().click(); await sleep(3500);
    const looks = () => other.page.evaluate(() => {
      const all = globalThis.__plotSiteJobs();
      const one = all[Object.keys(all).find((key) => !key.includes("Sample"))];
      return JSON.parse(JSON.stringify(one?.document ?? one ?? { sections: [] }));
    }).then((job) => job.sections.flatMap((section) => section.sheets).filter((sheet) => sheet.viewport?.underlay).map((sheet) => sheet.viewport.underlay.display));
    const came = await looks();
    if (!opened || came.length !== 3) wrong.push(`${came.length} plans came in`);
    // Paper at 0.866 stays lighter than its ink by a clear step, and well off the flat gray.
    if (!(came[0]?.tone === "faded" && came[0].levels > 0.2 && came[0].levels < 0.7)) wrong.push(`gray paper: ${JSON.stringify(came[0])}`);
    if (!(came[1]?.tone === "faded" && !came[1].levels)) wrong.push(`black drawing: ${JSON.stringify(came[1])}`);
    if (came[2]?.tone !== "photo") wrong.push(`aerial: ${JSON.stringify(came[2])}`);
    await other.page.reload(); await other.page.waitForSelector(".app.has-project", { timeout: 30_000 }); await sleep(1500);
    if (JSON.stringify(await looks()) !== JSON.stringify(came)) wrong.push("they look different after a reload");
    await other.shut();
    return share(5, wrong);
  });

  await check("Odd use", "A JPEG 2000 scan, words typed in a form and a mark on a layer that is off show on the page as in any viewer", async () => {
    const { mkdtempSync, readFileSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { PDFDocument, PDFName, PDFRawStream, PDFString } = await import("pdf-lib");
    const pdf = await PDFDocument.create();
    const page1 = pdf.addPage([1200, 800]);
    // The left half of the page is a black scan; the right half is white.
    const scan = PDFRawStream.of(pdf.context.obj({ Type: "XObject", Subtype: "Image", Width: 48, Height: 48, Filter: "JPXDecode" }), readFileSync(new URL("../../test/fixtures/jpeg2000-half.jp2", import.meta.url)));
    page1.node.setXObject(PDFName.of("Scan"), pdf.context.register(scan));
    page1.node.set(PDFName.of("Contents"), pdf.context.register(pdf.context.stream("q 1200 0 0 800 0 0 cm /Scan Do Q")));
    const group = pdf.context.register(pdf.context.obj({ Type: "OCG", Name: PDFString.of("Off") }));
    pdf.catalog.set(PDFName.of("OCProperties"), pdf.context.obj({ OCGs: [group], D: { OFF: [group] } }));
    const field = pdf.getForm().createTextField("room");
    field.addToPage(page1, { x: 700, y: 550, width: 300, height: 100 });
    field.setText("MMMMMM");
    const bare = await PDFDocument.load(await pdf.save());
    const annots = bare.getPage(0).node.Annots();
    for (let i = 0; i < annots.size(); i += 1) annots.lookup(i).delete(PDFName.of("AP"));
    const off = bare.catalog.lookup(PDFName.of("OCProperties")).lookup(PDFName.of("OCGs")).get(0);
    annots.push(bare.context.register(bare.context.obj({ Type: "Annot", Subtype: "Square", Rect: [700, 100, 1000, 300], IC: [1, 0, 0], C: [1, 0, 0], F: 4, OC: off })));
    const file = join(mkdtempSync(join(tmpdir(), "plot-eval-")), "form.pdf");
    writeFileSync(file, await bare.save({ updateFieldAppearances: false }));
    const other = await bench.window();
    const wrong = [];
    const { opened } = await other.bring(file);
    if (!opened) wrong.push("the plan did not come in");
    await sleep(3500);
    const shot = await other.page.locator(".underlay-graphic").first().screenshot();
    // How dark and how red three parts of the plan are: the scan, the words, the hidden mark.
    const [scanned, words, hidden] = await other.page.evaluate(async (b64) => {
      const image = new Image(); image.src = `data:image/png;base64,${b64}`; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = image.width; canvas.height = image.height;
      const context = canvas.getContext("2d"); context.drawImage(image, 0, 0);
      return [[0.1, 0.4, 0.2, 0.2], [0.59, 0.2, 0.24, 0.1], [0.62, 0.66, 0.15, 0.18]].map(([x, y, wide, high]) => {
        const { data } = context.getImageData(x * image.width, y * image.height, wide * image.width, high * image.height);
        let dark = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i + 1] < 235) dark += 1;
        return dark / (data.length / 4);
      });
    }, shot.toString("base64"));
    if (!(scanned > 0.95)) wrong.push(`the scan covers ${Math.round(scanned * 100)}% of its half`);
    if (!(words > 0.03)) wrong.push("no words in the form field");
    if (hidden > 0.01) wrong.push("a mark on a hidden layer shows");
    await other.shut();
    return share(4, wrong);
  });

  await check("Odd use", "Opening and closing a job leaves nothing behind", async () => {
    const cdp = await w.context.newCDPSession(page);
    await cdp.send("Performance.enable");
    const nodes = async () => {
      for (let i = 0; i < 3; i += 1) { await cdp.send("HeapProfiler.collectGarbage"); await sleep(150); }
      const { metrics } = await cdp.send("Performance.getMetrics");
      return metrics.find((m) => m.name === "Nodes").value;
    };
    // Everything is asked by plain script: a test tool that holds an element holds its whole closed page.
    const is = (test) => until(() => page.evaluate(test), 200);
    const turn = async () => {
      await page.evaluate(() => { [...document.querySelectorAll('button[aria-label="Home"]')].find((e) => e.getClientRects().length).click(); });
      await is(() => [...document.querySelectorAll(".landing-row-title")].some((e) => e.textContent.includes("Sample School") && e.getClientRects().length));
      await sleep(300);
      await page.evaluate(() => { [...document.querySelectorAll(".landing-row-title")].find((e) => e.textContent.includes("Sample School")).dispatchEvent(new MouseEvent("dblclick", { bubbles: true })); });
      await is(() => Boolean(document.querySelector(".app.has-project") && document.querySelector("[data-desk] [data-device-id]")));
      await sleep(800);
    };
    await reopen();
    for (let i = 0; i < 3; i += 1) await turn();
    const first = await nodes();
    for (let i = 0; i < 4; i += 1) await turn();
    const grew = (await nodes()) - first;
    return { score: grew < first * 0.1 ? 1 : Math.max(0, 1 - grew / first), note: `${first} parts, ${grew > 0 ? "+" : ""}${grew} after four more` };
  });

  // Survey and Plot both came back at Fit, so he had to find his spot on the plan again.
  await check("Odd use", "A reload brings back the page, the zoom and the spot he was at, with no jump", async () => {
    const place = () => page.evaluate(() => {
      const desk = document.querySelector("[data-desk]"), at = desk?.querySelector(".paper")?.getBoundingClientRect();
      return at ? { sheet: desk.dataset.sheetId, box: [at.x, at.y, at.width] } : null;
    });
    const off = (a, b) => (a?.sheet === b?.sheet ? Math.max(...a.box.map((n, i) => Math.abs(n - b.box[i]))) : Infinity);
    await page.addInitScript(() => {
      globalThis.__firstPaper = null;
      const look = () => {
        const desk = document.querySelector("[data-desk]"), at = desk?.querySelector(".paper")?.getBoundingClientRect();
        if (at?.width) globalThis.__firstPaper = { sheet: desk.dataset.sheetId, box: [at.x, at.y, at.width] };
        else requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.keyboard.press("PageDown"); await sleep(900);
    await page.mouse.move(600, 450); await page.keyboard.down("Control");
    for (let i = 0; i < 3; i += 1) { await page.mouse.wheel(0, -200); await sleep(80); }
    await page.keyboard.up("Control"); await sleep(900);
    const was = await place();
    await reopen();
    const first = await page.evaluate(() => globalThis.__firstPaper), now = await place();
    const zoomed = was && was.box[2] > 1200;
    return { score: !zoomed ? 0 : (off(was, now) < 2 ? 0.6 : 0) + (off(was, first) < 2 ? 0.4 : 0), note: `${off(was, now).toFixed(1)} px off once open, ${off(was, first).toFixed(1)} in the first frame` };
  });

  await check("Odd use", "A file that is late after a release: the start goes on by itself once it is there", async () => {
    // The page's script, its styles, a part it loads next, and one it loads after the start.
    const late = 5000, files = [/^site-(?!load-boot).*\.js$/, /^site-.*\.css$/, /^frame-hold/, /^art-bundle/];
    const waits = await Promise.all(files.map(async (file) => {
      const fresh = await bench.window(), since = Date.now();
      await fresh.context.route((url) => file.test(url.pathname.split("/").pop()), (route) =>
        (Date.now() - since < late ? route.fulfill({ status: 404, contentType: "text/html", body: "not here yet" }) : route.continue()));
      await fresh.page.goto(bench.start).catch(() => {});
      let up = null;
      while (up === null && Date.now() - since < late + 12000) {
        await sleep(100);
        const fine = await fresh.page.evaluate(() => Boolean(document.querySelector("#app .app")) && !document.querySelector("[data-load-failure]")
          && document.documentElement.hasAttribute("data-booted") && getComputedStyle(document.body).margin === "0px").catch(() => false);
        if (fine && Date.now() - since > late) up = Date.now() - since - late;
      }
      await fresh.shut();
      return up;
    }));
    const wrong = waits.map((ms, i) => (ms === null ? `${files[i].source}: never` : ms > 5000 ? `${files[i].source}: ${ms} ms` : "")).filter(Boolean);
    return share(files.length, wrong);
  });

  // Survey had both of these, and so did Plot (KAL-1053, KAL-1016).
  await check("Odd use", "A half drawn Polyline stays when he picks another tool, goes Home or reloads", async () => {
    const ways = {
      "another tool": (p) => p.locator('[data-desk-tool="select"]:visible').first().click(),
      Home: (p) => p.locator("[data-app-tab-home]").click(),
      reload: async (p) => { await p.reload(); await p.waitForSelector("html[data-booted]", { state: "attached" }); },
    };
    const lost = await Promise.all(Object.entries(ways).map(async ([name, leave]) => {
      const one = await bench.window(), p = one.page;
      await one.open();
      const runs = () => p.evaluate(() => JSON.stringify(Object.entries(globalThis.__plotSiteJobs()).find(([path]) => path.includes("Sample School"))?.[1] ?? "").split('"kind":"polyline"').length);
      await p.locator(".sheet-tab", { hasText: "A02" }).first().click(); await sleep(900);
      const was = await runs();
      await p.evaluate(() => document.querySelector('[data-desk-tool="polyline"]')?.click()); await sleep(300);
      for (const [x, y] of [[500, 400], [620, 420], [640, 520]]) { await p.mouse.move(x, y); await p.mouse.click(x, y); await sleep(120); }
      await leave(p); await sleep(3000);
      const kept = (await runs()) === was + 1;
      await one.shut();
      return kept ? "" : name;
    }));
    return share(3, lost.filter(Boolean));
  });

  await check("Odd use", "A list of the tool settings row, open while the row is drawn again: Escape and a second press still know its button", async () => {
    const one = await bench.window(), p = one.page;
    await one.open();
    await p.locator(".sheet-tab", { hasText: "A02" }).first().click(); await sleep(900);
    await p.evaluate(() => document.querySelector('[data-desk-tool="callout"]')?.click()); await sleep(400);
    const pill = p.locator('.set-pill[data-line-open="head"]:visible'), list = p.locator(".line-card.is-head:visible");
    // The row is made anew, as entering a Viewport or a save's answer does it.
    const anew = () => p.evaluate(() => { const old = document.querySelector('.set-pill[data-line-open="head"]'); old.replaceWith(old.cloneNode(true)); });
    const wrong = [];
    await pill.click(); await list.waitFor(); await anew(); await p.keyboard.press("Escape"); await sleep(300);
    if (!(await p.evaluate(() => document.activeElement?.matches('.set-pill[data-line-open="head"]')))) wrong.push("the keys are on nothing");
    await pill.click(); await list.waitFor(); await anew(); await pill.click(); await sleep(400);
    if (await list.count()) wrong.push("a second press opened it again");
    await one.shut();
    return share(2, wrong);
  });

  await check("Odd use", "Every list button of the tool settings row and the bottom bar shuts its list on the second press", async () => {
    const one = await bench.window(), p = one.page;
    await one.open();
    await p.locator(".sheet-tab", { hasText: "A02" }).first().click(); await sleep(900);
    const arm = () => p.evaluate(() => { const b = document.querySelector('[data-desk-tool="callout"]'); if (b.getAttribute("aria-pressed") !== "true") b.click(); });
    await arm(); await sleep(400);
    const buttons = p.locator("[data-command-stack] [aria-haspopup]:visible, .dock [aria-haspopup]:visible");
    const up = () => p.evaluate(() => [...document.querySelectorAll("[role=dialog],[role=menu],[role=listbox],.popover,.flyout,.list-card")].filter((e) => e.checkVisibility()).length);
    const wrong = [], all = await buttons.count();
    for (let i = 0; i < all; i += 1) {
      const name = await buttons.nth(i).getAttribute("aria-label"), before = await up();
      await buttons.nth(i).click(); await sleep(250);
      const open = await up();
      await buttons.nth(i).click(); await sleep(300);
      if (open <= before) wrong.push(`${name} did not open`);
      else if ((await up()) > before) wrong.push(`${name} stays open`);
      await p.keyboard.press("Escape"); await arm(); await sleep(120);
    }
    await one.shut();
    return share(all, wrong);
  });

  await check("Odd use", "Enter presses the button he reached with Tab, whatever tool is in hand; after the mouse it ends the line", async () => {
    const one = await bench.window(), p = one.page;
    await one.open();
    await p.locator(".sheet-tab", { hasText: "G02" }).first().click(); await sleep(900);
    const plus = p.locator('button[aria-label="Add Page"]').first(), card = p.locator("[data-add-sheet-card]");
    const wrong = [], tools = ["pen", "polyline", "rectangle", "text", "wall", "measure", "move", "offset", "ttr"];
    for (const tool of tools) {
      await p.evaluate((t) => document.querySelector(`[data-desk-tool="${t}"]`).click(), tool); await sleep(150);
      await plus.focus(); await p.keyboard.press("Shift+Tab"); await p.keyboard.press("Tab");
      await p.keyboard.press("Enter"); await sleep(150);
      if (await card.count()) await p.keyboard.press("Escape"); else wrong.push(tool);
      await sleep(80);
    }
    const lines = () => p.locator('[data-desk] [data-shape-id]').count(), had = await lines();
    await p.evaluate(() => document.querySelector('[data-desk-tool="polyline"]').click()); await sleep(150);
    await plus.focus();
    for (const [x, y] of [[560, 300], [660, 330], [700, 420]]) { await p.mouse.click(x, y); await sleep(350); }
    await p.keyboard.press("Enter"); await sleep(500);
    if (await card.count()) wrong.push("Enter opened Add Page in the middle of a Polyline");
    if ((await lines()) <= had) wrong.push("Enter did not end the Polyline");
    await one.shut();
    return share(tools.length + 2, wrong);
  });

  await check("Odd use", "Escape in a list of the bar over a mark shuts that list alone, with a tool still in hand", async () => {
    const one = await bench.window(), p = one.page;
    await one.open();
    await p.locator(".sheet-tab", { hasText: "G02" }).first().click(); await sleep(900);
    await p.evaluate(() => document.querySelector('[data-desk-tool="callout"]').click()); await sleep(200);
    await p.mouse.move(630, 384); await p.mouse.down(); await p.mouse.move(470, 310, { steps: 5 }); await p.mouse.up(); await sleep(300);
    await p.keyboard.type("Door 4"); await p.keyboard.press("Escape"); await sleep(500);
    await p.mouse.click(550, 347); await sleep(600);
    const wrong = [], kinds = ["line", "head"];
    for (const kind of kinds) {
      const button = p.locator(`[data-sel-style="${kind}"]:visible`);
      if (!(await button.count())) { wrong.push(`no ${kind} button on the bar`); continue; }
      await button.click(); await p.locator("[data-sel-style-card]:visible").waitFor();
      await p.keyboard.press("Escape"); await sleep(350);
      const now = await p.evaluate((k) => [document.querySelectorAll("[data-sel-style-card]").length, Boolean(document.activeElement?.matches(`[data-sel-style="${k}"]`))], kind);
      if (now[0]) wrong.push(`${kind}: the list stays`); else if (!now[1]) wrong.push(`${kind}: the bar left with its keys`);
    }
    await one.shut();
    return share(kinds.length, wrong);
  });

  await check("Odd use", "The window closed with no question keeps the last mark and the words still being typed", async () => {
    // A phone, or a browser that closes a tab itself, asks nothing: the page hears `pagehide` and no more. In Safari the
    // write to IndexedDB asked for there is lost, so only the copy in localStorage counts: the reopened page reads that.
    const ways = {
      "a mark": async (p) => {
        await p.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]')?.click()); await sleep(300);
        await p.mouse.move(520, 380); await p.mouse.down(); await p.mouse.move(600, 440, { steps: 5 }); await p.mouse.up();
        return '"kind":"rectangle"';
      },
      "a page's name": async (p) => {
        await p.getByLabel("Page name").click({ clickCount: 3 }); await p.keyboard.type("Closing time");
        return "Closing time";
      },
    };
    const lost = await Promise.all(Object.entries(ways).map(async ([name, make]) => {
      const one = await bench.window(), p = one.page;
      await one.open();
      await p.locator(".sheet-tab", { hasText: "A02" }).first().click(); await sleep(900);
      const count = (page, words) => page.evaluate((w) => JSON.stringify(Object.entries(globalThis.__plotSiteJobs()).find(([path]) => path.includes("Sample School"))?.[1] ?? "").split(w).length, words);
      // Safari's loss, played: a page that goes writes nothing more to IndexedDB.
      await p.evaluate(() => addEventListener("pagehide", () => { IDBObjectStore.prototype.put = () => { throw new Error("gone"); }; }, true));
      const before = await count(p, name === "a mark" ? '"kind":"rectangle"' : "Closing time");
      const words = await make(p);
      const context = p.context();
      const next = await context.newPage();
      await p.close();
      await next.goto(bench.start); await next.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(1500);
      const kept = (await count(next, words)) > before;
      await one.shut();
      return kept ? "" : name;
    }));
    return share(2, lost.filter(Boolean));
  });

  await check("Odd use", "A press on Home's side list while the app still loads opens that list", async () => {
    const lost = await Promise.all(["Projects", "Templates", "Archive"].map(async (name) => {
      const one = await bench.window(), p = one.page;
      await one.home(); await sleep(2500);
      const slow = await p.context().newCDPSession(p);
      await slow.send("Emulation.setCPUThrottlingRate", { rate: 6 });
      await p.reload({ waitUntil: "commit" });
      let at = null;
      for (let i = 0; i < 300 && !at; i += 1) {
        at = await p.evaluate((word) => {
          const box = [...document.querySelectorAll("[data-rail-paint] span")].find((el) => el.textContent.trim() === word)?.getBoundingClientRect();
          return box?.width ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null;
        }, name).catch(() => null);
        if (!at) await sleep(10);
      }
      if (at) await p.mouse.click(at.x, at.y);
      await slow.send("Emulation.setCPUThrottlingRate", { rate: 1 }); await sleep(3000);
      const open = await p.evaluate(() => document.querySelector('.home-side .home-nav-row[aria-current="page"]')?.textContent.trim() ?? "");
      await one.shut();
      return open.startsWith(name) ? "" : `${name}: ${open || "nothing"}`;
    }));
    return share(3, lost.filter(Boolean));
  });

  await check("Odd use", "One job in two tabs: a new name, an archive and each mark reach the other tab", async () => {
    const NAME = "Sample School";
    const boxes = (p) => p.evaluate(() => JSON.stringify(Object.values(globalThis.__plotSiteJobs())).split('"kind":"rectangle"').length);
    const shown = (p) => p.evaluate(() => document.querySelectorAll("[data-desk] [data-shape-id]").length);
    const second = async (one) => {
      const p = await one.context.newPage();
      await p.goto(bench.start); await p.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(800);
      if (await p.locator(".app.has-project").count()) { await p.locator('[aria-label="Home"]').first().click(); await p.locator(".landing-row-title").first().waitFor(); }
      return p;
    };
    const row = async (p, item) => {
      await p.bringToFront();
      await p.locator(".landing-row-title", { hasText: NAME }).first().click({ button: "right" });
      await p.getByRole("menuitem", { name: item }).first().click(); await sleep(400);
    };
    const draw = async (p) => {
      await p.bringToFront(); await p.keyboard.press("Escape"); await p.keyboard.press("r"); await sleep(200);
      await p.mouse.move(560, 400); await p.mouse.down(); await p.mouse.move(640, 460, { steps: 5 }); await p.mouse.up(); await sleep(1500);
    };
    const wrong = await Promise.all([
      ["a new name", async (one) => {
        const home = await second(one);
        await row(home, /^Rename/);
        await home.keyboard.press("Control+A"); await home.keyboard.type("Oak Hall"); await home.keyboard.press("Enter"); await sleep(1800);
        const had = await boxes(one.page);
        await draw(one.page); await sleep(700);
        const words = await one.page.evaluate(() => document.body.innerText);
        const files = await home.evaluate(() => Object.keys(globalThis.__plotSiteJobs()).join());
        return words.includes("Oak Hall") && !words.includes("no longer in the job folder") && files.includes("Oak Hall.plt") && !files.includes("Sample School.plt") && (await boxes(home)) > had;
      }],
      ["Archive", async (one) => {
        const home = await second(one);
        await row(home, /^(Archive|Delete)/); await sleep(900);
        return one.page.evaluate(() => document.body.innerText.includes("You moved this document to Archive"));
      }],
      ["a mark", async (one) => {
        const look = await second(one);
        await look.locator(".landing-row-title", { hasText: NAME }).first().dblclick();
        await look.waitForSelector(".save-banner:not([hidden])");
        const had = await shown(look);
        await draw(one.page);
        await look.bringToFront(); await sleep(1500);
        return (await shown(look)) > had;
      }],
    ].map(async ([name, go]) => {
      const one = await bench.window();
      await one.open(); await sleep(500);
      const good = await go(one).catch((e) => (console.log(name, String(e).slice(0, 160)), false));
      await one.shut();
      return good && !one.errors.length ? "" : name;
    }));
    return share(3, wrong.filter(Boolean));
  });

  await check("Odd use", "A notice that stays up, and Home's last word, lie on no button of the open job", async () => {
    const under = (p) => p.evaluate(() => [...document.querySelectorAll("#app :is(button, [role=tab])")].filter((e) => {
      const r = e.getBoundingClientRect();
      const top = r.width && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      // The message lets the mouse through, so it is measured, not asked for.
      const words = document.querySelector(".home-toast")?.getBoundingClientRect();
      const [x, y] = [r.x + r.width / 2, r.y + r.height / 2];
      return top && (top.closest(".save-banner") || (words && e.contains(top) && x > words.left && x < words.right && y > words.top && y < words.bottom));
    }).map((e) => (e.getAttribute("aria-label") || e.innerText).trim().slice(0, 16)));
    const said = await Promise.all([async (one) => {
      await one.open(); await sleep(500);
      const next = await one.page.context().newPage();
      await next.goto(bench.start); await next.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(800);
      if (!(await next.locator(".app.has-project").count())) await next.locator(".landing-row-title", { hasText: "Sample School" }).first().dblclick();
      await next.waitForSelector(".save-banner:not([hidden])"); await sleep(1200);
      return ["a second tab", next];
    }, async (one) => {
      const { page } = one;
      await one.home();
      await page.locator(".landing-row-title", { hasText: "Sample School" }).first().click({ button: "right" });
      await page.getByRole("menuitem", { name: /^Lock/ }).first().click();
      await page.locator(".home-dialog").getByRole("button", { name: /^Lock/ }).click();
      await page.locator(".home-toast").waitFor();
      await page.locator(".landing-row-title", { hasText: "Sample School" }).first().dblclick();
      await page.waitForSelector(".app.has-project"); await page.waitForSelector(".save-banner:not([hidden])"); await sleep(900);
      return ["a locked job", page];
    }].map(async (go) => {
      const one = await bench.window();
      const [name, page] = await go(one);
      const hidden = await under(page);
      await one.shut();
      return hidden.length ? `${name}: ${hidden.length} under it, ${hidden.slice(0, 4).join(", ")}` : "";
    }));
    return share(2, said.filter(Boolean));
  });

  await check("Odd use", "Every dimmed tool of a read-only tab says why it is off", async () => {
    const one = await bench.window();
    await one.open(); await sleep(500);
    const next = await one.page.context().newPage();
    await next.goto(bench.start); await next.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(800);
    if (!(await next.locator(".app.has-project").count())) await next.locator(".landing-row-title", { hasText: "Sample School" }).first().dblclick();
    await next.waitForSelector(".save-banner:not([hidden])"); await sleep(800);
    // A title beside a tip never shows, so the tip itself must say it.
    const tools = await next.evaluate(() => [...document.querySelectorAll(".dock button[data-ro]")].filter((e) => e.checkVisibility()).map((e) => [e.getAttribute("aria-label") || e.innerText.trim(), e.dataset.tip || e.title]));
    await one.shut();
    return share(Math.max(tools.length, 20), [...tools.filter(([, tip]) => !/read-only/i.test(tip)).map(([name]) => name), ...Array(Math.max(0, 20 - tools.length)).fill("no tool")]);
  });

  await check("Odd use", "In a read-only tab no action says it did what it was refused, and none asks for a file or opens a window for it", async () => {
    const one = await bench.window();
    await one.open(); await sleep(500);
    const next = await one.page.context().newPage();
    const wrong = [];
    let now = "";
    next.on("filechooser", () => wrong.push(`${now} asks for a file`));
    await next.goto(bench.start); await next.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(800);
    if (!(await next.locator(".app.has-project").count())) await next.locator(".landing-row-title", { hasText: "Sample School" }).first().dblclick();
    await next.waitForSelector(".save-banner:not([hidden])"); await sleep(800);
    const found = new Map(await listed(next, "tdwhspi"));
    let ran = 0;
    for (const [id, label] of found) {
      if (!/^(Trim margins|Words to front|Hatches to back|Show all Layers|Duplicate this Page|Place floor plan|Import SVG|Delete duplicates|Image)$/.test(label)) continue;
      now = label; ran += 1;
      await next.keyboard.press("Escape"); await next.evaluate(() => { globalThis.__evalToasts = []; });
      await runAction(next, id, label); await sleep(700);
      const said = await next.evaluate(() => [...new Set([...globalThis.__evalToasts, ...[...document.querySelectorAll(".toast, [aria-modal=true]")].filter((e) => e.checkVisibility()).map((e) => e.innerText.trim().slice(0, 40))])].filter(Boolean).join(" / "));
      if (said) wrong.push(`${label}: ${said}`);
    }
    await one.shut();
    const each = [...new Map(wrong.map((words) => [words.split(/:| asks/)[0], words])).values()];
    return share(9, [...each, ...Array(Math.max(0, 9 - ran)).fill("not found")]);
  });

  // A second tab of the same job may only read it.
  const readOnly = async () => {
    const one = await bench.window();
    await one.open(); await sleep(500);
    const next = await one.page.context().newPage();
    await next.goto(bench.start); await next.waitForSelector("html[data-booted]", { state: "attached" }); await sleep(800);
    if (!(await next.locator(".app.has-project").count())) await next.locator(".landing-row-title", { hasText: "Sample School" }).first().dblclick();
    await next.waitForSelector(".save-banner:not([hidden])"); await sleep(800);
    await next.locator(".sheet-tab", { hasText: "B01" }).first().evaluate((e) => e.click()); await sleep(700);
    return [one, next];
  };
  const rail = async (page, name) => { await page.locator(`.rail-btn[data-left-panel="${name}"]`).first().click({ timeout: 4000 }); await sleep(600); };
  // The rows of the open menu, with (off) after a dimmed one.
  const menuRows = (page) => page.evaluate(() => [...document.querySelectorAll(".canvas-menu .menu-item")].filter((e) => e.checkVisibility()).map((e) => (e.ariaLabel || e.innerText).trim().replace(/\s+/g, " ") + (e.disabled || e.ariaDisabled === "true" ? " (off)" : "")));

  await check("Odd use", "In a read-only tab a Device can be picked and read, nothing drags, and the menus and panels keep what only looks", async () => {
    const [one, p] = await readOnly();
    const wrong = [];
    const want = (good, words) => { if (!good) wrong.push(words); };
    const device = p.locator(".desk [data-device-id]").first();
    const box = await device.boundingBox();
    const at = [box.x + box.width / 2, box.y + box.height / 2];
    await p.mouse.click(...at); await sleep(500);
    want(/1 block selected/i.test(await p.locator(".props-panel").innerText()), "a press picks nothing");
    want(await p.evaluate(() => [...document.querySelectorAll(".desk *")].filter((e) => e.checkVisibility() && /^(move|grab|.*-resize)$/.test(getComputedStyle(e).cursor) && getComputedStyle(e).pointerEvents !== "none").length) === 0, "something still looks as if it drags");
    await p.mouse.move(...at); await p.mouse.down(); await p.mouse.move(at[0] + 60, at[1] + 40, { steps: 6 }); await p.mouse.up(); await sleep(400);
    const after = await device.boundingBox();
    want(Math.hypot(after.x - box.x, after.y - box.y) < 1, "a drag moves the Device");
    await p.mouse.click(...at, { button: "right" }); await sleep(400);
    const rows = await menuRows(p);
    want(rows.some((row) => /^Delete.*\(off\)$/.test(row)), "Delete is on in the Device's menu");
    want(rows.some((row) => /^Copy(?!.*\(off\))/.test(row)), "Copy is off in the Device's menu");
    await p.keyboard.press("Escape");
    await rail(p, "layers").catch(() => 0);
    want(await p.locator("[data-left-panel-host] [data-layer-add]").first().isDisabled().catch(() => false), "a Layer can be added");
    want(await p.locator("[data-left-close]:visible").first().isEnabled().catch(() => false), "the panel's own Close button is off");
    await one.shut();
    return share(7, wrong);
  });

  await check("Odd use", "In a read-only tab he can zoom and pan inside a floor plan, the bar says that is only a look, and Done puts it back", async () => {
    const [one, p] = await readOnly();
    const wrong = [];
    const want = (good, words) => { if (!good) wrong.push(words); };
    const plan = () => p.evaluate(() => { const r = document.querySelector(".desk [data-device-id]").getBoundingClientRect(); return [r.x, r.y].map(Math.round).join(); });
    const start = await plan();
    await p.mouse.dblclick(520, 620); await sleep(700);
    want(/look around/.test(await p.locator(".mode-line").innerText().catch(() => "")), "the bar does not say it is only a look");
    want(await p.locator(".mode-strip [data-view-lock]").isDisabled().catch(() => false) && await p.locator(".strip-btn[data-view-lock]").isDisabled().catch(() => false), "Lock view is on");
    await p.mouse.move(520, 500); await p.mouse.wheel(0, -200); await sleep(500);
    const near = await plan();
    want(near !== start, "the wheel does not zoom the plan");
    await p.keyboard.down("Space"); await p.mouse.down(); await p.mouse.move(600, 560, { steps: 5 }); await p.mouse.up(); await p.keyboard.up("Space"); await sleep(500);
    want(await plan() !== near, "Space and a drag do not pan the plan");
    await p.locator("[data-edit-done]").click(); await sleep(900);
    want(await plan() === start, "Done leaves the plan moved");
    await one.shut();
    return share(5, wrong);
  });

  await check("Odd use", "In a read-only tab the title block can be read and made big, takes no letters, and takes them once he takes over", async () => {
    const [one, p] = await readOnly();
    const wrong = [];
    const want = (good, words) => { if (!good) wrong.push(words); };
    const number = () => p.locator(".title-strip:not(.tb-float-strip) [data-field=jobNumber]").first().innerText();
    await p.mouse.dblclick(1050, 600); await sleep(900);
    const line = () => p.locator(".mode-line").innerText().catch(() => "");
    want(/read the title block/.test(await line()), `the bar says "${await line()}"`);
    await p.keyboard.type("ZZ"); await sleep(400);
    want(await number() === "SAMPLE-01", "letters land on the Page");
    await p.locator("[data-tb-expand]").click(); await sleep(900);
    want(!/type/i.test(await line()), "the big copy says to type");
    await p.locator(".tb-float-strip [data-field=jobNumber]").click(); await p.keyboard.type("ZZ"); await sleep(400);
    want(!/ZZ/.test(await p.locator(".tb-float-strip [data-field=jobNumber]").innerText()), "the big copy takes letters");
    await p.locator("[data-tb-expand]").click(); await sleep(900);
    await p.locator(".save-banner button", { hasText: "Take over editing" }).click(); await sleep(1500);
    if (!(await p.locator(".title-strip.is-editing").count())) { await p.mouse.dblclick(1050, 600); await sleep(900); }
    want(/^Type in/.test(await line()), `after taking over the bar says "${await line()}"`);
    await p.locator(".title-strip.is-editing [data-field=jobNumber]").first().click(); await p.keyboard.press("End"); await p.keyboard.type("Z"); await sleep(500);
    want(await number() === "SAMPLE-01Z", `after taking over a letter gives "${await number()}"`);
    await one.shut();
    return share(6, wrong);
  });

  await check("Odd use", "In a read-only tab a Schedule opens to look at, takes no typing, and Take over editing can be pressed over it", async () => {
    const [one, p] = await readOnly();
    const wrong = [];
    const want = (good, words) => { if (!good) wrong.push(words); };
    // A printed row on its Page opened a cell to type in, and Enter lost the words.
    await p.locator(".sheet-tab", { hasText: "G07" }).first().evaluate((e) => e.click()); await sleep(900);
    for (const at of [3, 9, 15]) {
      const spot = await p.locator(".desk [data-open-row]").nth(at).boundingBox().catch(() => null);
      if (!spot) continue;
      for (const across of [0.3, 0.5, 0.7]) { await p.mouse.dblclick(spot.x + spot.width * across, spot.y + spot.height / 2); await sleep(300); if (await p.locator(".sc-inline").count()) { want(false, "a printed row takes typing"); break; } await p.keyboard.press("Escape"); }
    }
    await p.locator("[data-close-schedule]:visible").first().click({ timeout: 1500 }).catch(() => 0); await sleep(400);
    await rail(p, "schedules").catch(() => 0);
    await p.locator("[data-open-schedule='door']:visible").first().click({ timeout: 4000 }).catch(() => 0); await sleep(1500);
    const cell = p.locator(".sc-wrap tbody td[data-x='3']").nth(1);
    if (!(await cell.count())) { await one.shut(); return share(7, Array(7).fill("the Schedule doesn't open")); }
    const was = await cell.innerText();
    want(/card reader/i.test(await p.locator(".sc-wrap tbody td[data-x='1']").nth(1).innerText()), "a Type shows its code, not its name");
    await cell.click(); await p.keyboard.type("ZZ"); await p.keyboard.press("Enter"); await sleep(500);
    want(await cell.innerText() === was, "a cell takes typing");
    await cell.click({ button: "right" }); await sleep(400);
    const rows = await menuRows(p);
    want(rows.some((row) => /^Sort A to Z(?!.*\(off\))/.test(row)) && rows.some((row) => /^Paste.*\(off\)$/.test(row)), "the cell's menu");
    await p.keyboard.press("Escape"); await sleep(200);
    await p.locator(".save-banner button").first().click({ timeout: 3000 }).catch(() => wrong.push("the table covers Take over editing")); await sleep(1800);
    want(await cell.count() > 0, "taking over shuts the Schedule");
    if (await cell.count()) { await cell.click(); await p.keyboard.type("ZZ"); await p.keyboard.press("Enter"); await sleep(700); }
    want(await cell.count() > 0 && await cell.innerText() === "ZZ", "no typing after taking over");
    await one.shut();
    return share(7, wrong);
  });

  await check("Odd use", "In a small window a notice that stays up stands beside an open left panel, not under it", async () => {
    const [one, p] = await readOnly();
    const wrong = [];
    for (const [width, height] of [[1100, 720], [1024, 768], [768, 1024]]) {
      await p.setViewportSize({ width, height }); await sleep(500);
      if (!(await p.locator('.rail-btn[data-left-panel="layers"][aria-pressed="true"]').count())) await rail(p, "layers");
      const hidden = await p.evaluate(() => {
        const r = document.querySelector(".save-banner").getBoundingClientRect();
        return [r.left + 6, r.right - 6].filter((x) => !document.elementFromPoint(x, r.top + r.height / 2)?.closest(".save-banner")).length;
      });
      if (hidden) wrong.push(`${width} wide`);
    }
    await one.shut();
    return share(3, wrong);
  });

  await check("Odd use", "A Schedule that fills the canvas keeps the picked row's bar by its head, and a rail button shows its panel", async () => {
    const one = await bench.window();
    const p = one.page;
    await one.open(); await sleep(500);
    const wrong = [];
    await rail(p, "schedules");
    await p.locator("[data-open-schedule='door']:visible").first().click(); await sleep(1200);
    await p.locator(".sc-wrap tbody td[data-x='3']").nth(1).click(); await sleep(400);
    const fill = async () => { await p.locator("[data-schedule-wide]").click(); await sleep(800); };
    await fill();
    const off = await p.evaluate(() => {
      const bar = document.querySelector("[data-selection-bar]");
      const head = document.querySelector(".sc-head")?.getBoundingClientRect();
      if (!bar || bar.hidden || !head) return "no bar";
      const r = bar.getBoundingClientRect();
      return r.top >= head.top - 4 && r.bottom <= head.bottom + 4 ? "" : `the bar is ${Math.round(r.top - head.bottom)} px under the head`;
    });
    if (off) wrong.push(off);
    const seen = (query) => p.evaluate((q) => { const e = [...document.querySelectorAll(q)].find((one) => one.checkVisibility()); const r = e?.getBoundingClientRect(); return !!r && e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + 20)); }, query);
    await rail(p, "layers");
    if (!(await seen("[data-left-panel-host]"))) wrong.push("Layers opens under the table");
    if (await p.evaluate(() => !document.documentElement.classList.contains("is-schedule-full"))) await fill();
    await p.locator("[data-props-toggle]").first().click(); await sleep(700);
    if (!(await seen(".props-panel"))) wrong.push("Properties opens under the table");
    await one.shut();
    return share(3, wrong);
  });

  await check("Odd use", "With the browser's translation on, no translated word gets into the title block or a Layer's name", async () => {
    const one = await bench.window({ translate: "§" });
    const p = one.page;
    await one.open(); await sleep(800);
    const wrong = [];
    const inJob = async () => [...JSON.stringify(await one.job()).matchAll(/.{0,24}§/g)].map((m) => m[0]);
    if (!(await p.evaluate(() => document.querySelector(".icon-rail, .dock, body")?.textContent.includes("§")))) return { score: 0, note: "the translation did not run" };
    await p.mouse.dblclick(1050, 600); await sleep(1000);
    const names = await p.evaluate(() => [...new Set([...document.querySelectorAll("[data-field][contenteditable]")].map((e) => e.dataset.field))].slice(0, 3));
    if (names.length < 3) wrong.push("the title block did not open");
    for (const name of names) {
      await p.locator(`[data-field="${name}"][contenteditable]`).last().click();
      await p.keyboard.press("End"); await p.keyboard.type("X"); await p.keyboard.press("Tab"); await sleep(300);
    }
    await p.keyboard.press("Escape"); await sleep(400);
    wrong.push(...(await inJob()).slice(0, 2));
    await rail(p, "layers");
    const before = wrong.length;
    await p.locator(".layer-name").first().dblclick(); await sleep(300);
    await p.keyboard.press("End"); await p.keyboard.type("X"); await p.keyboard.press("Enter"); await sleep(500);
    if (before === 0) wrong.push(...(await inJob()).slice(0, 1));
    if (!JSON.stringify((await one.job()).layers ?? await one.job()).includes("X")) wrong.push("the Layer kept its name");
    await one.shut();
    return share(4, wrong);
  });

  await check("Odd use", "A browser that lets the site save nothing: Plot starts, says so, draws, never says Up to date, and asks before it closes", async () => {
    const one = await bench.window({ keeps: false });
    const p = one.page;
    p.setDefaultTimeout(12_000);
    const wrong = [];
    try {
      await one.home();
      const home = await p.innerText("#app");
      if (!/doesn't let Plot save/.test(home)) wrong.push("Home doesn't say it");
      if (/Sign in to keep them safe/.test(home)) wrong.push("Home says signing in keeps the files");
      await p.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
      await p.waitForSelector(".app.has-project"); await sleep(1200);
      const marks = async () => (await one.job()).sections.flatMap((s) => s.sheets.flatMap((sheet) => sheet.shapes ?? [])).length;
      const had = await marks();
      await p.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]').click());
      await p.mouse.move(500, 300); await p.mouse.down(); await p.mouse.move(580, 360, { steps: 4 }); await p.mouse.up(); await sleep(900);
      if ((await marks()) !== had + 1) wrong.push("the mark is not in the job");
      if (!/^Not saved/.test(await p.locator("[data-save-chip]").first().getAttribute("aria-label"))) wrong.push("the dot doesn't say Not saved");
      await p.evaluate(() => document.querySelector("[data-return-home]").click()); await sleep(900);
      await p.locator('.landing-row-title:has-text("Sample School")').first().dblclick(); await sleep(1500);
      if ((await marks()) !== had + 1) wrong.push("the mark was gone after Home");
      let asked = false;
      p.on("dialog", (dialog) => { asked ||= dialog.type() === "beforeunload"; });
      await p.goto("about:blank");
      if (!asked) wrong.push("it closes with no question");
      wrong.push(...one.errors.slice(0, 1));
    } catch (error) {
      wrong.push(...Array(7).fill(0).map(() => String(error.message).split("\n")[0]));
    }
    await one.shut();
    return share(7, wrong);
  });

  await check("Odd use", "No error in the console", () => share(1, w.errors.filter((e) => !/QuotaExceeded|full disk/.test(e))));
  await w.shut();
}
