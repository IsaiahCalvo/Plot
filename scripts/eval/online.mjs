// Signed in: sharing, sending to the other apps, and what a person sees when the server is slow, down or broken.
// The server is a stand-in (server.mjs), so nothing here touches a real account.
import { share, sleep } from "./kit.mjs";
import { SCHOOL, standIn } from "./server.mjs";

/** Words no person should ever read: a server's own text, code names, status numbers, empty values. */
const RAW = /internal error|pg_toast|PGRST|row-level|violates|undefined|\bnull\b|NaN|\[object|Failed to fetch|NetworkError|\b(500|502|503)\b/;
const until = async (is, tries = 60) => { for (let i = 0; i < tries; i += 1) { if (await is()) return true; await sleep(100); } return false; };

export async function online(bench, check) {
  /** A window signed in as Ann, on Home. `mode` turns the server slow, down or broken before the page loads. */
  const start = async (mode, set = {}) => {
    const w = await bench.window();
    const server = Object.assign(await standIn(w.context), set);
    await w.home();
    await server.signIn(w.page);
    if (mode === "slow") server.slow = 3000;
    else if (mode) server[mode] = true;
    await w.page.reload();
    await w.page.waitForSelector("html[data-booted]", { state: "attached" });
    await w.page.evaluate(() => { globalThis.__lost = []; addEventListener("unhandledrejection", (event) => globalThis.__lost.push(String(event.reason?.message ?? event.reason))); });
    return { ...w, server };
  };
  const theirs = { id: "eeeeeeee-0000-4000-8000-000000000001", project_id: SCHOOL, name: "Their job", file_name: "Their job.plt", sheets: 3, devices: 9, revision: "r1", saved_at: "2026-12-29T00:00:00Z", updated_at: "2026-12-29T00:00:00Z", created_at: "2026-12-01T00:00:00Z", file_key: "jobs/eeeeeeee-0000-4000-8000-000000000001/r1.plt", file_bytes: 1000 };
  const main = (page) => page.evaluate(() => (document.querySelector("main")?.innerText ?? "").replace(/\s+/g, " "));
  const go = (page, view) => page.locator(`[data-home-view=${view}]`).first().click();
  const dot = (page) => page.evaluate(() => document.querySelector("[data-save-chip]")?.dataset.tip ?? "");
  const linked = (page) => page.evaluate(() => Object.values(globalThis.__plotSiteJobs()).map((kept) => (kept.document ?? kept).project.suite?.projectName).find(Boolean) ?? null);
  const box = async (page, x) => {
    await page.evaluate(() => document.querySelector('[data-desk-tool="rectangle"]').click());
    await page.mouse.move(x, 300); await page.mouse.down(); await page.mouse.move(x + 60, 360, { steps: 4 }); await page.mouse.up();
    await page.keyboard.press("Escape"); await page.keyboard.press("Escape");
  };
  const menu = async (page, words) => {
    await page.locator('[data-head-menu="share"]').click();
    await page.locator("#head-menu-share .menu-item", { hasText: words }).first().click();
    await page.locator("[role=dialog]:visible").first().waitFor();
  };
  const toProject = async (page) => {
    await page.locator("[role=dialog]:visible").getByText("Not shared").last().click();
    await page.locator("[role=option]:visible", { hasText: "Hill School" }).first().click();
    await page.locator("[role=dialog]:visible button", { hasText: /^Save$/ }).click();
  };

  /** The same .plt shared by another company: its row is taken by a Project Ann can't see. */
  const takenRow = async () => {
    const { page, server, shut } = await start(null);
    await page.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
    await page.waitForSelector(".app.has-project");
    server.taken.add(await page.evaluate(() => Object.values(globalThis.__plotSiteJobs()).map((kept) => (kept.document ?? kept).project).find((one) => one.name === "Sample School").id));
    await check("Signed in", "Share a file another company shared first: it goes up as a job of its own", async () => {
      await menu(page, "Invite people");
      await toProject(page);
      const up = await until(() => server.jobs.length === 1 && Object.keys(server.files).length === 1, 100);
      const toasts = await page.evaluate(() => globalThis.__evalToasts.join(" "));
      return share(2, [...(up ? [] : ["not sent"]), ...(/can.t/.test(toasts) ? [`says ${toasts}`] : [])]);
    });
    await shut?.();
  };

  const desk = async () => {
    const w = await start(null);
    const { page, server } = w;
    await page.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
    await page.waitForSelector(".app.has-project");
    await sleep(1500);
    await box(page, 400);
    await sleep(800);

    await check("Signed in", "Share an open job: it goes up, and the dot says so", async () => {
      await menu(page, "Invite people");
      await toProject(page);
      const up = await until(() => server.jobs.length === 1 && Object.keys(server.files).length === 1);
      const said = await until(async () => /Synced|Up to date/.test(await dot(page)));
      const toasts = await page.evaluate(() => globalThis.__evalToasts.join(" "));
      return share(3, [...(up ? [] : ["not sent"]), ...(said ? [] : [`the dot says ${await dot(page)}`]), ...(/Outside edit/.test(toasts) ? ["called its own share an outside edit"] : [])]);
    });
    await w.calm();

    await check("Signed in", "Undo after a share leaves it shared", async () => {
      await box(page, 520);
      await sleep(600);
      const lost = [];
      for (let i = 1; i <= 4; i += 1) { await page.keyboard.press("Control+z"); await sleep(500); if (!(await linked(page))) lost.push(`undo ${i} took it out`); }
      await page.keyboard.press("Control+y");
      return share(5, lost);
    });

    await check("Signed in", "Send to Survey takes the job there and opens it", async () => {
      await menu(page, "Send to Survey");
      await page.locator("[role=dialog]:visible button", { hasText: /^Send/ }).last().click();
      const sent = await until(() => server.transfers.some((row) => row.done && row.target_app === "survey"), 200);
      const opened = await until(() => server.opened.some((url) => url.includes("survey.") && url.includes("transfer=")));
      return share(2, [...(sent ? [] : ["not sent"]), ...(opened ? [] : ["Survey did not open"])]);
    });
    await w.calm();

    await check("Signed in", "Plot reloaded in the middle of a send: the waiting tab says it stopped", async () => {
      server.holding = true;
      const was = server.held;
      await menu(page, "Send to Survey");
      const opens = page.context().waitForEvent("page");
      await page.locator("[role=dialog]:visible button", { hasText: /^Send/ }).last().click();
      const tab = await opens;
      const words = () => tab.evaluate(() => document.body.innerText);
      const going = await until(() => server.held > was, 200);
      const [first] = [await words()];
      await page.bringToFront();
      await page.reload({ waitUntil: "commit" });
      server.holding = false;
      await sleep(500);
      const last = await words();
      await tab.close();
      await page.waitForSelector(".app.has-project");
      await page.evaluate(() => { globalThis.__lost = []; addEventListener("unhandledrejection", (event) => globalThis.__lost.push(String(event.reason?.message ?? event.reason))); });
      return share(3, [...(going ? [] : ["its file never set off"]), ...(/^Sending to Survey/.test(first) ? [] : [`first it says “${first}”`]), ...(/stopped/.test(last) ? [] : [`then it says “${last}”`])]);
    });

    await check("Signed in", "A send that fails says so in its window, and works the second time", async () => {
      server.broken = true;
      const had = server.transfers.length;
      await menu(page, "Send to Walkthru");
      const window = page.locator("[role=dialog]:visible").last();
      const send = window.locator("button", { hasText: /^(Send|Try again)/ }).last();
      await send.click();
      const said = await until(async () => /couldn.t|could not|didn.t|wrong|again/i.test(await window.innerText().catch(() => "")), 150);
      const words = await window.innerText().catch(() => "");
      server.broken = false;
      await send.click().catch(() => {});
      const sent = await until(() => server.transfers.slice(had).some((row) => row.done && row.target_app === "walkthru"), 200);
      return share(3, [...(said ? [] : ["no words"]), ...(RAW.test(words) ? [`raw words: ${RAW.exec(words)[0]}`] : []), ...(sent ? [] : ["the second press did not send"])]);
    });
    await w.calm();

    // Each send opened a tab. A page behind another draws no frames, so a drag there is not a drag.
    await page.bringToFront();
    await w.calm();

    await check("Signed in", "The server goes down while he draws: the dot says so, and the work goes up when it is back", async () => {
      server.down = true;
      await box(page, 640);
      const told = await until(async () => !/Synced|Up to date/.test(await dot(page)), 100);
      const kept = JSON.stringify(await w.job()).length > 1000;
      const sent = server.jobs[0]?.revision;
      server.down = false;
      const back = await until(() => server.jobs[0]?.revision !== sent, 500);
      return share(3, [...(told ? [] : ["the dot still says it is up"]), ...(kept ? [] : ["not kept here"]), ...(back ? [] : ["never went up"])]);
    });

    await check("Signed in", "The page reloaded while the job is still going up: the next start sends it", async () => {
      await until(() => server.jobs[0]?.file_key?.includes(server.jobs[0].revision), 700);
      server.holding = true;
      const [had, was] = [server.jobs[0].revision, server.held];
      await box(page, 700);
      const drawn = await until(() => server.jobs[0].revision !== had, 100);
      // A job on screen waits a while before its file goes up: a hidden page sends it at once.
      const going = await until(() => server.held > was, 900);
      const newest = server.jobs[0].revision;
      // The old page is gone, and the new one may send within its first second.
      await page.reload({ waitUntil: "commit" });
      server.holding = false;
      const up = await until(() => server.jobs[0].file_key?.includes(newest) && server.files[server.jobs[0].file_key], 900);
      await page.evaluate(() => { globalThis.__lost = []; addEventListener("unhandledrejection", (event) => globalThis.__lost.push(String(event.reason?.message ?? event.reason))); });
      return share(3, [...(drawn ? [] : ["the list never named the new save"]), ...(going ? [] : ["its file never set off"]), ...(up ? [] : ["never went up"])]);
    });

    await check("Signed in", "Access taken away: he is told, and the job stays with him", async () => {
      server.role = null;
      await page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); });
      await box(page, 460);
      const told = await until(async () => /can.t open this job.s project/i.test(await page.evaluate(() => `${document.body.innerText} ${document.querySelector("[data-save-chip]")?.getAttribute("aria-label") ?? ""}`)), 700); // Plot reads the list again within the minute.
      const kept = JSON.stringify(await w.job()).length > 1000;
      return share(2, [...(told ? [] : ["not told"]), ...(kept ? [] : ["lost here"])]);
    });
    await check("Signed in", "No error went unseen in all that", async () => share(1, [...w.errors.slice(0, 1), ...(await page.evaluate(() => globalThis.__lost.slice(0, 1)))]));
    await w.context.close();
  };

  const slow = async () => {
    const w = await start("slow", { jobs: [theirs] });
    const { page, server } = w;
    await check("Signed in", "A slow server: Home waits in grey, with no \"0 projects\", \"yet\" or plan it can't know", async () => {
      await go(page, "projects");
      await sleep(400);
      const now = await main(page);
      const wrong = [];
      if (/\b0 (projects|files)\b/.test(now)) wrong.push("says 0");
      if (/\byet\b/i.test(now)) wrong.push("says yet");
      if (/Free/.test(await page.evaluate(() => document.querySelector(".home-profile-who")?.innerText ?? ""))) wrong.push("says Free");
      if (!(await page.locator("[data-home-project-list] .sk:visible, [data-home-project-list] .is-loading").count())) wrong.push("no grey rows");
      if (await page.evaluate(() => { const at = document.elementFromPoint(300, 60); return !document.querySelector("#app, .app")?.contains(at) && Boolean(at?.closest("[data-rail-paint], #rail-paint")); })) wrong.push("the kept drawing covers it");
      return share(5, wrong);
    });
    await check("Signed in", "Then his own projects come in, and the first one opens", async () => {
      const came = await until(async () => /1 project\b/.test(await main(page)), 150);
      return share(2, [...(came ? [] : ["no list"]), ...((await until(async () => /Their job/.test(await main(page)), 60)) ? [] : ["its files are not shown"])]);
    });
    server.slow = 0;
    await w.context.close();
  };

  const broken = async (mode) => {
    const w = await start(null, { jobs: [theirs], documents: [{ id: "cccccccc-0000-4000-8000-000000000001", name: "Hill floor 1" }] });
    const { page, server } = w;
    await until(async () => page.evaluate(() => /Pro/.test(document.querySelector(".home-profile-who")?.innerText ?? "")), 80);
    server[mode] = mode === "filtered" ? 403 : true;
    const said = { down: "no answer", broken: "errors", filtered: "a web filter's page" }[mode];
    await check("Signed in", `Every account window with ${said} from the server: plain words and a way on`, async () => {
      const wrong = [];
      const look = async (name, wait = 3500) => {
        await sleep(wait);
        const words = await page.evaluate(() => {
          const top = [...document.querySelectorAll("[role=dialog]")].filter((each) => each.getClientRects().length).at(-1);
          return `${(top ?? document.querySelector("main")).innerText} ${globalThis.__evalToasts.splice(0).join(" ")}`;
        });
        if (RAW.test(words)) wrong.push(`${name}: ${RAW.exec(words)[0]}`);
        else if (/^\s*$/.test(words)) wrong.push(`${name}: blank`);
        else if (!/again|connection|offline|couldn.t|didn.t|isn.t/i.test(words)) wrong.push(`${name}: says nothing is wrong`);
      };
      const press = (name) => page.getByRole("button", { name, exact: true }).filter({ visible: true }).first().click({ timeout: 3000 });
      await go(page, "projects");
      await page.locator("[data-home-project-list]").getByText("Hill School").first().click();
      await look("project page", 7000);
      await page.getByRole("tab", { name: "Activity" }).first().click();
      await look("Activity");
      await page.getByRole("tab", { name: "Files" }).first().click();
      await press("Manage team"); await look("Manage team"); await w.calm();
      await press("Project settings"); await look("Project settings"); await w.calm();
      await press("New project");
      await page.locator("[role=dialog]:visible input").first().fill("Alpha");
      await page.locator("[role=dialog]:visible button").last().click();
      await look("New project"); await w.calm();
      const lost = [...w.errors, ...(await page.evaluate(() => globalThis.__lost))];
      if (lost.length) wrong.push(`unseen error: ${lost[0].slice(0, 80)}`);
      return share(6, wrong);
    });
    await check("Signed in", `Home opened with ${said} from the server: the list says it didn't load, never "0" or "yet"`, async () => {
      await page.evaluate(() => { for (const key of Object.keys(localStorage)) if (key.startsWith("plot.suite.projects")) localStorage.removeItem(key); });
      await page.reload();
      await page.waitForSelector("html[data-booted]", { state: "attached" });
      await go(page, "projects");
      const told = await until(async () => /didn.t load|offline/i.test(await main(page)), 100);
      const now = await main(page);
      return share(3, [...(told ? [] : ["not told"]), ...(/\b0 projects\b|No projects yet/.test(now) ? ["says there are none"] : []), ...(/Try again/.test(now) ? [] : ["no Try again"])]);
    });
    await check("Signed in", `When the server is back after ${said}, Try again brings the list`, async () => {
      server[mode] = false;
      await page.locator("[data-suite-refresh]:visible").first().click({ timeout: 2000 }).catch(() => {});
      return until(async () => /1 project\b/.test(await main(page)), 200);
    });
    await w.context.close();
  };
  // The sign-in library holds the server's end time for a key against the computer's own clock.
  const clocks = () => check("Signed in", "A computer whose clock is 3 hours wrong: his projects load, a job goes up, and Plot doesn't keep asking for a new sign-in", async () => {
    const wrong = await Promise.all([-3, 3].map(async (hours) => {
      const w = await bench.window();
      const server = await standIn(w.context);
      const said = hours < 0 ? "slow clock" : "fast clock";
      await w.home();
      await server.signIn(w.page);
      server.finished.add(await w.page.evaluate(() => JSON.parse(localStorage.getItem("kv_sb_auth")).access_token));
      await w.context.addInitScript((off) => {
        const real = Date.now.bind(Date), Old = Date;
        globalThis.Date = class extends Old { constructor(...of) { super(...(of.length ? of : [real() + off])); } static now() { return real() + off; } };
      }, hours * 3_600_000);
      await w.page.reload();
      await w.page.waitForSelector("html[data-booted]", { state: "attached" });
      await go(w.page, "projects");
      const listed = await until(async () => /Hill School/.test(await main(w.page)), 80);
      await go(w.page, "documents").catch(() => 0);
      await w.page.locator('.landing-row-title:has-text("Sample School")').first().dblclick();
      await w.page.waitForSelector(".app.has-project"); await sleep(1500);
      await box(w.page, 400); await sleep(500);
      const shared = await menu(w.page, "Invite people").then(() => toProject(w.page)).then(() => until(() => server.jobs.length === 1 && Object.keys(server.files).length === 1)).catch(() => false);
      await sleep(6000);
      const asked = server.calls.filter((call) => call.includes("/auth/v1/token")).length;
      await w.shut();
      return [...(listed ? [] : [`${said}: no projects`]), ...(shared ? [] : [`${said}: the job didn't go up`]), ...(asked <= 2 ? [] : [`${said}: ${asked} new sign-ins`])];
    }));
    return share(6, wrong.flat());
  });

  // The sign-in library takes any 4xx to a renewal as "this key is dead", and the sign-in is one for all three apps.
  const filter = () => check("Signed in", "A company's web filter answers with its own page as the sign-in renews: he stays signed in, and his work loads once it lets go", async () => {
    const wrong = await Promise.all([403, 404, 200].map(async (status) => {
      const w = await bench.window();
      const server = await standIn(w.context);
      await w.home();
      await server.signIn(w.page);
      await w.page.evaluate(() => { const kept = JSON.parse(localStorage.getItem("kv_sb_auth")); kept.expires_at = Math.floor(Date.now() / 1000) - 60; localStorage.setItem("kv_sb_auth", JSON.stringify(kept)); });
      server.filtered = status;
      await w.page.reload();
      await w.page.waitForSelector("html[data-booted]", { state: "attached" });
      await sleep(8000);
      const kept = await w.page.evaluate(() => Boolean(localStorage.getItem("kv_sb_auth")));
      const words = await main(w.page);
      server.filtered = 0;
      await go(w.page, "projects");
      const back = await until(async () => /Hill School/.test(await main(w.page)), 400);
      await w.shut();
      return [...(kept ? [] : [`${status}: signed out`]), ...(back ? [] : [`${status}: no projects once it let go`]), ...(/DOCTYPE|JSON|web filter/.test(words) ? [`${status}: raw words`] : [])];
    }));
    return share(6, wrong.flat());
  });

  await Promise.all([clocks(), filter(), desk(), takenRow(), slow(), broken("down"), broken("broken"), broken("filtered")]);
}
